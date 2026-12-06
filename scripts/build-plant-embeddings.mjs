// Precomputes CLIP text embeddings for every care book species.
// Run after changing species or descriptions: npm run plant-embeddings
// The phone then only runs the image half of CLIP and compares against these.
import { AutoTokenizer, CLIPTextModelWithProjection, env } from '@huggingface/transformers';
import fs from 'node:fs';

const MODEL = 'Xenova/clip-vit-base-patch32';
const OUT = 'public/plant-id/embeddings.json';
env.cacheDir = 'node_modules/.cache/hf';

const book = JSON.parse(fs.readFileSync('src/data/careBook.json', 'utf8'));
const tokenizer = await AutoTokenizer.from_pretrained(MODEL);
const model = await CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: 'q8' });

const unit = (v) => {
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
};

const species = [];
for (const s of book.species) {
  const name = s.commonName.toLowerCase();
  const prompts = [
    `a photo of a ${name}, a type of houseplant.`,
    `a photo of a ${name} plant.`,
    `a photo of ${s.scientificName}.`,
    `a photo of a ${name}, a houseplant with ${s.looksLike}.`,
  ];
  const { text_embeds } = await model(tokenizer(prompts, { padding: 'max_length', truncation: true }));
  const [n, d] = text_embeds.dims;
  const rows = Array.from({ length: n }, (_, i) => unit(Array.from(text_embeds.data.slice(i * d, (i + 1) * d))));
  const mean = unit(rows[0].map((_, j) => rows.reduce((sum, r) => sum + r[j], 0) / n));
  species.push({ key: s.key, e: mean.map((x) => Math.round(x * 1e5) / 1e5) });
}

fs.writeFileSync(OUT, JSON.stringify({ model: MODEL, species }));
console.log(`wrote ${species.length} species to ${OUT}`);
