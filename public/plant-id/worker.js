// Plant recognition, run entirely in the browser (module Web Worker).
// Compares the photo's CLIP image embedding with precomputed embeddings of every care book species.
// Photos never leave the device; only the model files are downloaded (once, then cached by the browser).
import { AutoProcessor, CLIPVisionModelWithProjection, env, RawImage } from './vendor/transformers.min.js';

const LOGIT_SCALE = 100; // CLIP's learned temperature
// Share of the "plant" prompts in the plant-vs-everyday comparison. Houseplants scored 65–96%,
// 78 everyday photos 0–20% (see scripts/build-plant-embeddings.mjs).
const PLANT_THRESHOLD = 0.45;
// A visible problem is reported only when it beats "healthy" this clearly (one-to-one comparison).
const SYMPTOM_THRESHOLD = 0.95;
// embeddings.health key → app symptom tag
const SYMPTOMS = { pests: 'pests', leaf_spots: 'leaf_spots', mildew: 'leaf_spots' };

env.allowLocalModels = false;
env.backends.onnx.wasm.wasmPaths = {
  mjs: new URL('./vendor/ort-wasm-simd-threaded.mjs', import.meta.url).href,
  wasm: new URL('./vendor/ort-wasm-simd-threaded.wasm', import.meta.url).href,
};
env.backends.onnx.wasm.numThreads = Math.min(4, self.navigator.hardwareConcurrency || 1);

let loading = null;

function softmax(logits) {
  const max = Math.max(...logits);
  const exp = logits.map((l) => Math.exp(l - max));
  const total = exp.reduce((a, b) => a + b, 0);
  return exp.map((e) => e / total);
}

function load() {
  loading ??= (async () => {
    // embeddings.json (scripts/build-plant-embeddings.mjs) names the model it was built with.
    const embeddings = await fetch(new URL('./embeddings.json', import.meta.url)).then((r) => r.json());
    const [processor, model] = await Promise.all([
      AutoProcessor.from_pretrained(embeddings.model),
      CLIPVisionModelWithProjection.from_pretrained(embeddings.model, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (p) => {
          if (p.status === 'progress' && p.file?.endsWith('.onnx')) {
            self.postMessage({ type: 'progress', loaded: p.loaded, total: p.total });
          }
        },
      }),
    ]);
    return { processor, model, species: embeddings.species, gate: embeddings.gate, health: embeddings.health };
  })();
  loading.catch(() => {
    loading = null; // allow a retry, e.g. after a network error
  });
  return loading;
}

self.onmessage = async ({ data }) => {
  const { id, type, blob } = data;
  try {
    const { processor, model, species, gate, health } = await load();
    if (type === 'warmup') {
      self.postMessage({ id, type: 'result', result: null });
      return;
    }
    const image = await RawImage.fromBlob(blob);
    const { image_embeds } = await model(await processor(image));
    const v = Array.from(image_embeds.data);
    const norm = Math.hypot(...v);
    const probs = (vectors) => softmax(vectors.map((e) => (LOGIT_SCALE * e.reduce((sum, x, i) => sum + x * v[i], 0)) / norm));

    const g = probs([...gate.plant, ...gate.notPlant]);
    const plantScore = g.slice(0, gate.plant.length).reduce((a, b) => a + b, 0);

    const p = probs(species.map((s) => s.e));
    const matches = species.map((s, i) => ({ speciesKey: s.key, confidence: p[i] })).sort((a, b) => b.confidence - a.confidence);

    const symptoms = new Map();
    for (const [key, tag] of Object.entries(SYMPTOMS)) {
      const [, sick] = probs([health.healthy, health[key]]);
      if (sick < SYMPTOM_THRESHOLD) continue;
      // Map 0.95–1.0 onto 0.55–0.9: at the low end the app asks a follow-up question instead of trusting it.
      const confidence = Math.min(0.9, 0.55 + (sick - SYMPTOM_THRESHOLD) * 7);
      if (confidence > (symptoms.get(tag) ?? 0)) symptoms.set(tag, confidence);
    }

    self.postMessage({
      id,
      type: 'result',
      result: {
        isPlant: plantScore >= PLANT_THRESHOLD,
        plantScore,
        matches,
        symptoms: [...symptoms].map(([tag, confidence]) => ({ tag, confidence })),
      },
    });
  } catch (e) {
    self.postMessage({ id, type: 'error', message: String(e?.message ?? e) });
  }
};
