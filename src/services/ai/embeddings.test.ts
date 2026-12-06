import book from '@/data/careBook.json';
import embeddings from '../../../public/plant-id/embeddings.json';

test('every care book species has a recognition embedding (run `npm run plant-embeddings` if not)', () => {
  const have = new Set(embeddings.species.map((s) => s.key));
  expect(book.species.map((s) => s.key).filter((k) => !have.has(k))).toEqual([]);
  expect(book.species.every((s) => typeof (s as { looksLike?: string }).looksLike === 'string')).toBe(true);
  expect(embeddings.species.every((s) => s.e.length === 512)).toBe(true);
  expect(embeddings.gate.plant.length).toBeGreaterThan(0);
  expect(embeddings.gate.notPlant.length).toBeGreaterThan(0);
  expect(Object.keys(embeddings.health).sort()).toEqual(['healthy', 'leaf_spots', 'mildew', 'pests']);
});
