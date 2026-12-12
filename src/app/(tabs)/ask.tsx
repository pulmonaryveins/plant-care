import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from '@/components/Backdrop';
import { confirmAsync } from '@/components/dialogs';
import { goBack } from '@/components/navigation';
import { Bouncy, PopIn, useFocusEntrance } from '@/components/motion';
import { AppText, Card, Chip, IconBubble, IconButton, PrimaryButton } from '@/components/ui';
import {
  addChatMessage,
  clearChat,
  lastWateredDays,
  listChatMessages,
  listCheckIns,
  listPlants,
  listTasksForDay,
} from '@/db/repo';
import type { ChatMessage, CheckIn } from '@/db/types';
import { useDbQuery } from '@/db/useDbQuery';
import { reply, suggestions, type AssistantAction, type AssistantContext, type AssistantReply } from '@/services/assistant/rulesAssistant';
import {
  askSmart,
  buildFacts,
  isPetQuestion,
  SMART_CHAT_ERROR_TEXT,
  smartChatAvailable,
  type SmartChatError,
} from '@/services/assistant/smartChat';
import { useKeyboardOpen } from '@/services/keyboard';
import { toDayKey, toLocalStamp } from '@/services/scheduling/dates';
import { saveSetting, useAppStore } from '@/store/app';
import { glass, hexAlpha, inputText, radius, space, useColors } from '@/theme';

const GREETING =
  'Hi! I know your plants and their care. Ask about watering, light, pets, or problems like yellow leaves or bugs. Pick a plant above to talk about just that one.';

/** What is stored in chat_messages.action: the button, who answered, and a note if the AI was unavailable. */
interface MessageMeta {
  button?: AssistantReply['action'];
  source?: 'rules' | 'gemini';
  note?: string | null;
}

function parseMeta(json: string | null): MessageMeta {
  if (!json) return {};
  const v = JSON.parse(json);
  return v && 'label' in v ? { button: v } : v; // older messages stored only the button
}

function runAction(a: AssistantAction) {
  switch (a.type) {
    case 'openToday':
      return router.navigate('/');
    case 'openSettings':
      return router.navigate('/settings');
    case 'addPlant':
      return router.push('/add-plant');
    case 'checkIn':
      return router.push({ pathname: '/check-in/[plantId]', params: { plantId: String(a.plantId) } });
    case 'openPlant':
      return router.push(`/plant/${a.plantId}`);
  }
}

export default function AskScreen() {
  const db = useSQLiteContext();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const entrance = useFocusEntrance();
  const param = Number(useLocalSearchParams<{ plantId?: string }>().plantId) || null;
  const plants = useDbQuery('ask-plants', listPlants) ?? [];
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // The chosen plant chip; opening Ask from a plant's page (a new ?plantId) resets it to that plant.
  const [chosen, setChosen] = useState<{ forParam: number | null; id: number | null }>({ forParam: param, id: param });
  const focus = chosen.forParam === param ? chosen.id : param;
  const setFocus = (id: number | null) => setChosen({ forParam: param, id });
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const still = useReducedMotion();
  const scroll = useRef<ScrollViewInstance>(null);
  const smartOn = useAppStore((st) => st.settings.smartChat) && smartChatAvailable;

  useEffect(() => {
    listChatMessages(db).then(setMessages);
  }, [db]);

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || typing) return;
    setInput('');
    const now = new Date();
    const userMsg = { date: toLocalStamp(now), role: 'user' as const, text, plantContext: focus, action: null };
    const userId = await addChatMessage(db, userMsg);
    setMessages((m) => [...m, { ...userMsg, id: userId }]);
    setTyping(true);

    const today = toDayKey(now);
    const [allPlants, tasks, checkIns, lastWatered] = await Promise.all([
      listPlants(db),
      listTasksForDay(db, today),
      listCheckIns(db),
      lastWateredDays(db),
    ]);
    const latestCheckIn = new Map<number, CheckIn>();
    for (const ci of checkIns) if (!latestCheckIn.has(ci.plantId)) latestCheckIn.set(ci.plantId, ci);
    const ctx: AssistantContext = { plants: allPlants, tasks, latestCheckIn, lastWatered, focusPlantId: focus, today };
    // The built-in answer always runs: it supplies the action button and is the fallback.
    const rules: AssistantReply = reply(text, ctx);

    const meta: MessageMeta = { button: rules.action, source: 'rules' };
    let answerText = rules.text;
    if (smartOn && !isPetQuestion(text)) {
      // Pet safety stays on the ASPCA-checked care guide; everything else can use the AI with the user's facts.
      try {
        const history = messages.slice(-8).map((m) => ({ role: m.role, text: m.text }));
        answerText = await askSmart(text, history, buildFacts(text, ctx));
        meta.source = 'gemini';
      } catch (e) {
        meta.note = SMART_CHAT_ERROR_TEXT[(typeof e === 'string' ? e : 'failed') as SmartChatError] ?? SMART_CHAT_ERROR_TEXT.failed;
      }
    } else {
      await new Promise((r) => setTimeout(r, 450)); // a short pause reads more naturally than an instant wall of text
    }
    const botMsg = {
      date: toLocalStamp(new Date()),
      role: 'assistant' as const,
      text: answerText,
      plantContext: focus,
      action: JSON.stringify(meta),
    };
    const botId = await addChatMessage(db, botMsg);
    setMessages((m) => [...m, { ...botMsg, id: botId }]);
    setTyping(false);
  };

  const clear = async () => {
    if (!(await confirmAsync('Clear the chat?', 'This deletes the conversation from this phone.', 'Clear'))) return;
    await clearChat(db);
    setMessages([]);
  };

  const keyboardOpen = useKeyboardOpen();
  const [focused, setFocused] = useState(false);
  const canSend = !!input.trim() && !typing;
  const focusPlant = plants.find((p) => p.id === focus) ?? null;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}>
      <Backdrop />
      <Animated.View style={[{ flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' }, entrance]}>
        {/* Header + plant context chips */}
        <View style={{ paddingTop: insets.top + space.lg, paddingHorizontal: space.lg, gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 }}>
            <IconButton icon="arrow-back" label="Back" onPress={goBack} />
            <View style={{ flex: 1, gap: 4 }}>
              <AppText variant="largeTitle" accessibilityRole="header" aria-level={1}>
                Ask
              </AppText>
              <AppText color="textSecondary">{smartOn ? 'Google Gemini + care guide' : 'Built-in plant helper'}</AppText>
            </View>
            {messages.length ? <IconButton icon="trash-outline" label="Clear chat" onPress={clear} /> : null}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -space.lg }}
            contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
            <Chip kind="radio" label="All plants" icon="leaf-outline" selected={focus === null} onPress={() => setFocus(null)} />
            {plants.map((p) => (
              <Chip kind="radio" key={p.id} label={p.nickname} selected={focus === p.id} onPress={() => setFocus(p.id)} />
            ))}
          </ScrollView>
        </View>

        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: space.lg, paddingTop: space.md, gap: space.md }}
          onContentSizeChange={() => {
            if (messages.length || typing) scroll.current?.scrollToEnd({ animated: !still });
          }}
          // The visible area shrinks when the keyboard opens: keep the latest message in view.
          onLayout={() => {
            if (messages.length) scroll.current?.scrollToEnd({ animated: false });
          }}
          keyboardShouldPersistTaps="handled">
          <Bubble role="assistant" text={GREETING} />
          {smartChatAvailable && !smartOn ? (
            <Card tone="ai">
              <AppText variant="headline" color="aiText">
                Smarter answers (free)
              </AppText>
              <AppText color="aiText">
                Let Google Gemini answer open questions, using your plants and the care guide. Your questions and plant info are
                sent to Google, which may use them to improve its products. Pet-safety answers always come from the checked care
                guide.
              </AppText>
              <View style={{ flexDirection: 'row' }}>
                <PrimaryButton label="Turn on" variant="ai" onPress={() => saveSetting(db, 'smartChat', true)} />
              </View>
            </Card>
          ) : null}
          {/* Live region: screen readers hear "typing" and each new reply as it is added, without hunting for it. */}
          <View aria-live="polite" style={{ gap: space.md }}>
            {messages.map((m) => {
              const meta = parseMeta(m.action);
              return <Bubble key={m.id} role={m.role} text={m.text} action={meta.button} source={meta.source} note={meta.note} />;
            })}
            {typing ? <Bubble role="assistant" text="• • •" label="Assistant is typing" /> : null}
          </View>

          {!typing ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginHorizontal: -space.lg }}
              contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm }}>
              {suggestions(plants, focusPlant).map((s) => (
                <Chip key={s} label={s} onPress={() => send(s)} />
              ))}
            </ScrollView>
          ) : null}
          <AppText variant="caption" color="textSecondary" style={{ textAlign: 'center', paddingTop: space.sm }}>
            General plant-care guidance from common sources, not an expert diagnosis. If a plant keeps getting worse, ask a garden centre. If a pet ate a plant, call your vet.
          </AppText>
        </ScrollView>

        {/* Input: floats just above the glass tab bar so it is never hidden by it. */}
        <View
          style={[
            glass(c, true),
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.sm,
              marginHorizontal: space.lg,
              // No tab bar on Ask: the field sits on the home indicator, or right on the keyboard while typing.
              marginBottom: keyboardOpen ? space.sm : insets.bottom + space.sm,
              padding: 6,
              paddingLeft: space.sm,
              borderRadius: radius.card,
            },
            focused ? { borderColor: c.brand } : null,
          ]}>
          <TextInput
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            value={input}
            onChangeText={setInput}
            placeholder={focusPlant ? `Ask about ${focusPlant.nickname}…` : 'Ask about your plants…'}
            placeholderTextColor={c.textSecondary}
            accessibilityLabel="Message"
            multiline
            numberOfLines={1}
            onSubmitEditing={() => send(input)}
            submitBehavior="submit"
            returnKeyType="send"
            style={[
              inputText,
              {
                flex: 1,
                color: c.text,
                maxHeight: 120,
                minHeight: 44,
                paddingHorizontal: space.sm,
                paddingVertical: 11,
                textAlignVertical: 'center',
              },
            ]}
          />
          <Bouncy
            onPress={() => send(input)}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send"
            scaleTo={0.9}
            style={[
              canSend ? { backgroundColor: c.brand } : glass(c),
              { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
            ]}>
            <Ionicons name="arrow-up" size={22} color={canSend ? c.onBrand : c.textSecondary} />
          </Bouncy>
        </View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

function Bubble({
  role,
  text,
  action,
  label,
  source,
  note,
}: {
  role: 'user' | 'assistant';
  text: string;
  action?: AssistantReply['action'];
  label?: string;
  source?: MessageMeta['source'];
  note?: string | null;
}) {
  const c = useColors();
  const mine = role === 'user';
  return (
    <PopIn style={{ alignItems: mine ? 'flex-end' : 'flex-start', gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, maxWidth: '92%' }}>
        {mine ? null : <IconBubble icon="leaf" size={30} />}
        <View
          accessible
          accessibilityLabel={label ?? `${mine ? 'You' : 'Assistant'}: ${text}`}
          style={[
            mine ? { backgroundColor: c.brand } : glass(c),
            {
              flexShrink: 1,
              paddingHorizontal: space.md,
              paddingVertical: space.sm + 2,
              borderRadius: radius.card,
              borderBottomRightRadius: mine ? 6 : 22,
              borderBottomLeftRadius: mine ? 22 : 6,
            },
          ]}>
          <AppText style={{ color: mine ? c.onBrand : c.text }}>{text}</AppText>
        </View>
      </View>
      {source === 'gemini' || note ? (
        <AppText variant="caption" color="textSecondary" style={{ maxWidth: '85%' }}>
          {source === 'gemini' ? 'Answered by Google Gemini using your plant info. Double-check before acting.' : note}
        </AppText>
      ) : null}
      {action ? (
        <Bouncy
          onPress={() => runAction(action.action)}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          scaleTo={0.93}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            minHeight: 44,
            marginLeft: 38,
            paddingHorizontal: space.lg,
            borderRadius: radius.pill,
            backgroundColor: hexAlpha(c.aiSoft, 0.9),
            borderWidth: 1,
            borderColor: hexAlpha(c.aiText, 0.2),
          }}>
          <Ionicons name="sparkles" size={14} color={c.aiText} />
          <AppText variant="caption" color="aiText" style={{ fontWeight: '600' }}>
            {action.label}
          </AppText>
          <Ionicons name="chevron-forward" size={14} color={c.aiText} />
        </Bouncy>
      ) : null}
    </PopIn>
  );
}
