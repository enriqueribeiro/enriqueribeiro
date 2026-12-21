import * as si from 'simple-icons';
import { contrast } from './theme.mjs';

// Ícones de linha simples (viewBox 24x24) para logos que o simple-icons não tem.
const LINE = {
  play: '<path d="M7 4.5v15l12-7.5z" stroke-linejoin="round"/><circle cx="12" cy="12" r="10.5"/>',
  linkedin:
    '<rect x="2.5" y="2.5" width="19" height="19" rx="4"/><path d="M7.5 10.5v6M7.5 7.3v.2M11.5 16.5v-6M11.5 13.2c0-1.7 1.1-2.7 2.5-2.7s2.5 1 2.5 2.7v3.3"/>',
  mail: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5" stroke-linejoin="round"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c-3 3-4.5 6.2-4.5 9.5s1.5 6.5 4.5 9.5M12 2.5c3 3 4.5 6.2 4.5 9.5s-1.5 6.5-4.5 9.5"/>',
  box: '<rect x="4" y="4" width="16" height="16" rx="3"/>',
};

const key = (slug) => 'si' + slug[0].toUpperCase() + slug.slice(1);

// Desenha o ícone em (x, y) com tamanho size. Usa a cor da marca quando ela
// tem contraste com o fundo; se não, usa a cor do texto do tema.
export function icon(name, x, y, size, theme, bg = theme.tile) {
  const s = size / 24;
  if (!name.startsWith('line:')) {
    const ic = si[key(name)];
    if (ic) {
      const brand = '#' + ic.hex;
      const fill = contrast(brand, bg) >= 2.2 ? brand : theme.text;
      return `<g transform="translate(${x} ${y}) scale(${s})"><path d="${ic.path}" fill="${fill}"/></g>`;
    }
  }
  const body = LINE[name.replace('line:', '')] || LINE.box;
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${theme.text}" stroke-width="1.6" stroke-linecap="round">${body}</g>`;
}
