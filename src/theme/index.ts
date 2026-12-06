import { useColorScheme } from 'react-native';

const light = {
  background: '#F6F7F2',
  surface: '#FFFFFF',
  border: '#E4E7DD',
  text: '#1C2A1E',
  textSecondary: '#5E6858',
  brand: '#2F7D4A',
  brandSoft: '#E3F1E6',
  brandText: '#24603A',
  onBrand: '#FFFFFF',
  ai: '#5145B8',
  aiSoft: '#ECEAFB',
  aiText: '#4B3FB0',
  watchText: '#7D5209',
  watchSoft: '#FBF0DC',
  attentionText: '#9E3522',
  attentionSoft: '#FBE6E1',
};

export type Colors = typeof light;

const dark: Colors = {
  background: '#111612',
  surface: '#1B221C',
  border: '#2C352D',
  text: '#E8EDE6',
  textSecondary: '#A3AD9F',
  brand: '#4FA56C',
  brandSoft: '#1F3526',
  brandText: '#8FD3A5',
  onBrand: '#FFFFFF',
  ai: '#8D83EA',
  aiSoft: '#25223F',
  aiText: '#B9B2F5',
  watchText: '#F0C77A',
  watchSoft: '#3A2D14',
  attentionText: '#F2A493',
  attentionSoft: '#3D1F19',
};

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const type = {
  largeTitle: { fontSize: 30, fontWeight: '700' },
  title: { fontSize: 22, fontWeight: '600' },
  headline: { fontSize: 16, fontWeight: '600' },
  body: { fontSize: 15, fontWeight: '400' },
  caption: { fontSize: 13, fontWeight: '400' },
} as const;

export type TypeVariant = keyof typeof type;

/** Text inputs: iPhone Safari zooms the page in on focus when input text is smaller than 16px. */
export const inputText = { fontSize: 16, fontWeight: '400' } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { card: 16, small: 10, pill: 999 } as const;
export const minTouch = 44;
