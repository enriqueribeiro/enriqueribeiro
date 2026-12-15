// Cores (light / dark) da especificação do Notion.
export const THEMES = {
  light: {
    name: 'light',
    card: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    sub: '#7A5E5A',
    // vazio -> cheio
    sq: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    accent: '#E1141A',
    tile: '#F6E9E2',
  },
  dark: {
    name: 'dark',
    card: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    sub: '#A98F8B',
    sq: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    accent: '#E1141A',
    tile: '#1D0F10',
  },
};

const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

// n tons interpolados ao longo da escala de quadrados (vazio -> cheio).
export function shades(theme, n) {
  const stops = theme.sq.map(hex2rgb);
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * (stops.length - 1);
    const a = Math.floor(t);
    const b = Math.min(stops.length - 1, a + 1);
    const f = t - a;
    out.push(rgb2hex(stops[a].map((v, k) => v + (stops[b][k] - v) * f)));
  }
  return out;
}

function luminance(hex) {
  const [r, g, b] = hex2rgb(hex).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
