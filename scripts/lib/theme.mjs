// Paleta musgo + neutro: verde só nos dados (nome, streak, stats, linguagens, barra);
// foto, fundos e textos em cinza e creme.
export const THEMES = {
  light: {
    name: 'light',
    card: '#F7F5EE',
    border: '#E2DED0',
    text: '#1D1E16',
    sub: '#6E6B5C',
    // vazio -> cheio
    sq: ['#E8E6DA', '#C9D3A5', '#99B05A', '#5A7520', '#34460F'],
    accent: '#5A7520',
    hot: '#1D1E16',
    tile: '#EFECE2',
    photo: ['#ECE9DE', '#D3CFBF', '#A9A493', '#6F6B5C', '#2E2D26'],
    bg: ['#ECE9DE', '#E5E1D5', '#DDD9CB'],
    lang: ['#5A7520', '#99B05A', '#8C8A7C', '#BDB8A6', '#D8D4C4'],
  },
  dark: {
    name: 'dark',
    card: '#131411',
    border: '#2A2B25',
    text: '#F1EFE6',
    sub: '#A19E90',
    sq: ['#22231E', '#3A4A1E', '#566E24', '#7A9A30', '#B3CF62'],
    accent: '#9DB85A',
    hot: '#E8E2CC',
    tile: '#1A1B17',
    photo: ['#1C1D19', '#34352F', '#5A5A50', '#8C8A7C', '#D8D4C4'],
    bg: ['#1C1D19', '#23241F', '#2C2D27'],
    lang: ['#7A9A30', '#B3CF62', '#8C8A7C', '#5A5A50', '#3E3F37'],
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
