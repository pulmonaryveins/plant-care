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

// "Is this a plant at all?" gate: the photo is compared with both lists; plant share below the
// worker's threshold means "not a plant". Tuned on 14 plant vs 20 everyday photos (plants 64–97%, others 0–10%).
const PLANT_PROMPTS = [
  'a photo of a potted houseplant.', 'a photo of a plant with green leaves.', 'a photo of a flowering plant.',
  'a photo of a succulent or cactus.', 'a close-up photo of leaves.', 'a photo of a herb plant.',
];
const NOT_PLANT_PROMPTS = [
  'a photo of a person.', 'a selfie.', 'a photo of a face.', 'a photo of a hand.', 'a photo of a cat.', 'a photo of a dog.',
  'a photo of an animal.', 'a photo of food.', 'a photo of a drink.', 'a photo of a room interior.', 'a photo of furniture.',
  'a photo of a kitchen.', 'a photo of a car.', 'a photo of a street.', 'a photo of a building.',
  'a photo of a computer or phone screen.', 'a screenshot.', 'a photo of text or a document.', 'a photo of an electronic device.',
  'a photo of clothing or shoes.', 'a photo of a toy.', 'a photo of a musical instrument.', 'a photo of a vehicle.',
  'a blurry photo.', 'a dark photo.', 'a photo of an empty floor or wall.', 'a photo of the sky.',
  'a photo of artificial flowers or a plastic plant.',
];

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

const embedEach = async (texts) => {
  const { text_embeds } = await model(tokenizer(texts, { padding: 'max_length', truncation: true }));
  const d = text_embeds.dims[1];
  return texts.map((_, i) => unit(Array.from(text_embeds.data.slice(i * d, (i + 1) * d))).map((x) => Math.round(x * 1e5) / 1e5));
};
const gate = { plant: await embedEach(PLANT_PROMPTS), notPlant: await embedEach(NOT_PLANT_PROMPTS) };

fs.writeFileSync(OUT, JSON.stringify({ model: MODEL, species, gate }));
console.log(`wrote ${species.length} species to ${OUT}`);
