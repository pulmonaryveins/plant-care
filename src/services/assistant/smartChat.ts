import { Platform } from 'react-native';

import { getCareProfile, type CareProfile } from '@/services/care/careBook';
import { daysBetween, formatDay, relativeDayLabel } from '@/services/scheduling/dates';
import { mentionedPlants, mentionedSpecies, normalize, PET_WORDS, type AssistantContext } from './rulesAssistant';

/**
 * "Smart" chat: open questions go to Google Gemini through our Vercel function (api/chat.js),
 * together with FACTS from the care guide and the user's own plants, so answers fit their plants.
 * Pet-safety questions never go to the AI: they are answered from the ASPCA-checked care guide.
 */

export const smartChatAvailable = Platform.OS === 'web';

export type SmartChatError = 'not_configured' | 'quota' | 'offline' | 'failed';

export const SMART_CHAT_ERROR_TEXT: Record<SmartChatError, string> = {
  not_configured: 'Smart answers are not set up on this site yet, so this is the built-in answer.',
  quota: 'Smart answers reached today’s free limit, so this is the built-in answer.',
  offline: 'No internet connection, so this is the built-in answer.',
  failed: 'Smart answers did not respond, so this is the built-in answer.',
};

/** Pet questions stay on the checked care guide, never the AI. */
export const isPetQuestion = (message: string) => PET_WORDS.test(normalize(message));

const STATUS = { healthy: 'healthy', watch: 'keep an eye on it', attention: 'needs attention' } as const;

function careGuide(sp: CareProfile): string {
  return [
    `Care guide for ${sp.commonName}${sp.scientificName ? ` (${sp.scientificName})` : ''}:`,
    `  Water: ${sp.waterText}`,
    `  Light: ${sp.lightText}`,
    `  Pets: ${sp.petText}`,
    sp.notes ? `  Tip: ${sp.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Plain-text facts for the AI: today's date, the user's plants, and the care guide for the plants in question. */
export function buildFacts(question: string, ctx: AssistantContext): string {
  const text = normalize(question);
  const focus = ctx.plants.find((p) => p.id === ctx.focusPlantId) ?? null;
  const mentioned = mentionedPlants(text, ctx.plants);
  const targets = mentioned.length ? mentioned : focus ? [focus] : [];
  const lines: string[] = [`Today: ${formatDay(ctx.today)} (${ctx.today}).`];

  if (!ctx.plants.length) lines.push('The user has no plants in the app yet.');
  else {
    lines.push(`The user's plants (${ctx.plants.length}):`);
    for (const p of ctx.plants.slice(0, 15)) {
      const sp = getCareProfile(p.speciesKey);
      const due = daysBetween(ctx.today, p.nextWaterDate);
      const watered = ctx.lastWatered.get(p.id);
      const ci = ctx.latestCheckIn.get(p.id);
      lines.push(
        `- ${p.nickname}: ${sp.commonName}. Status: ${STATUS[p.status]}.` +
          `${p.location ? ` Location: ${p.location}.` : ''}` +
          ` Next watering check: ${due <= 0 ? 'due now' : relativeDayLabel(p.nextWaterDate, ctx.today).toLowerCase()}.` +
          `${watered ? ` Last watered: ${relativeDayLabel(watered, ctx.today).toLowerCase()}.` : ' Last watered: unknown.'}` +
          `${ci ? ` Latest photo check-in ${relativeDayLabel(ci.date.slice(0, 10), ctx.today).toLowerCase()}: "${ci.title}".` : ''}`,
      );
    }
  }

  const open = ctx.tasks.filter((t) => t.doneAt === null);
  if (open.length) lines.push(`Open tasks today: ${open.map((t) => t.title).join('; ')}.`);

  lines.push(
    targets.length
      ? `The question is about: ${targets.map((p) => p.nickname).join(', ')}.`
      : 'The question is about the plants in general (or a plant they do not own yet).',
  );

  // Care guide for the plants in question; for a general question, every species the user owns (up to 6).
  const species = new Map<string, CareProfile>();
  const extra = mentionedSpecies(text);
  if (extra) species.set(extra.key, extra);
  const pool = targets.length ? targets : ctx.plants.slice(0, 6);
  for (const p of pool) species.set(p.speciesKey, getCareProfile(p.speciesKey));
  for (const sp of species.values()) lines.push(careGuide(sp));

  return lines.join('\n');
}

export async function askSmart(
  question: string,
  history: { role: 'user' | 'assistant'; text: string }[],
  facts: string,
): Promise<string> {
  let res: Response;
  try {
    res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, history, facts }),
    });
  } catch {
    throw 'offline' satisfies SmartChatError;
  }
  if (res.status === 503) throw 'not_configured' satisfies SmartChatError;
  if (res.status === 429) throw 'quota' satisfies SmartChatError;
  if (!res.ok) throw 'failed' satisfies SmartChatError;
  const data = (await res.json().catch(() => null)) as { text?: string } | null;
  if (!data?.text) throw 'failed' satisfies SmartChatError;
  return data.text;
}
