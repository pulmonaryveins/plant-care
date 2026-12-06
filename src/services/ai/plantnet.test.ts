import { careSpeciesFor, mapResults, type OnlineResult } from './plantnet';

const r = (scientificName: string, genus: string, family: string, score = 0.5): OnlineResult => ({
  scientificName, genus, family, score, commonNames: [],
});

test('maps current and old scientific names onto the care book', () => {
  expect(careSpeciesFor(r('Dracaena trifasciata', 'Dracaena', 'Asparagaceae'))?.key).toBe('snake-plant');
  expect(careSpeciesFor(r('Sansevieria trifasciata', 'Sansevieria', 'Asparagaceae'))?.key).toBe('snake-plant');
  expect(careSpeciesFor(r('Phalaenopsis amabilis', 'Phalaenopsis', 'Orchidaceae'))?.key).toBe('orchid');
  expect(careSpeciesFor(r('Streptocarpus ionanthus', 'Streptocarpus', 'Gesneriaceae'))?.key).toBe('african-violet');
  expect(careSpeciesFor(r('Monstera adansonii', 'Monstera', 'Araceae'))?.key).toBe('monstera');
});

test('genus aliases do not swallow look-alikes: a different Dracaena is not a snake plant', () => {
  expect(careSpeciesFor(r('Dracaena marginata', 'Dracaena', 'Asparagaceae'))).toBeNull();
  expect(careSpeciesFor(r('Ficus benjamina', 'Ficus', 'Moraceae'))).toBeNull();
});

test('specific beats family: Christmas cactus is not the generic cactus', () => {
  expect(careSpeciesFor(r('Schlumbergera truncata', 'Schlumbergera', 'Cactaceae'))?.key).toBe('christmas-cactus');
  expect(careSpeciesFor(r('Mammillaria elongata', 'Mammillaria', 'Cactaceae'))?.key).toBe('cactus');
});

test('scores for the same care species add up; unknown plants keep the top answer', () => {
  const m = mapResults([
    r('Sansevieria trifasciata', 'Sansevieria', 'Asparagaceae', 0.6),
    r('Dracaena trifasciata', 'Dracaena', 'Asparagaceae', 0.2),
    r('Aloe vera', 'Aloe', 'Asphodelaceae', 0.1),
  ]);
  expect(m.matches.map((x) => x.speciesKey)).toEqual(['snake-plant', 'aloe-vera']);
  expect(m.matches[0].confidence).toBeCloseTo(0.8);

  const unknown = mapResults([r('Hoya carnosa', 'Hoya', 'Apocynaceae', 0.9)]);
  expect(unknown.matches).toEqual([]);
  expect(unknown.top?.scientificName).toBe('Hoya carnosa');
  expect(mapResults([]).top).toBeNull();
});
