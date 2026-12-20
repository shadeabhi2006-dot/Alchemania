import type { Alignment, Category, ElementDef } from '../data/types';
import { GLYPHS } from './glyphs';

export const CATEGORY_COLORS: Record<Category, string> = {
  primal: '#e9bf72',
  nature: '#93c48c',
  materials: '#cbbd9f',
  celestial: '#aebcf3',
  arcane: '#b996f2',
  entities: '#d7d0f0',
  artifacts: '#dcae62',
  phenomena: '#86d8d1',
};

export const ALIGNMENT_COLORS: Record<Alignment, string> = {
  benevolent: '#f6e6b4',
  neutral: '#a9cbc8',
  malevolent: '#e0475f',
};

/** A few elements get their own hue so the primal set reads at a glance. */
const ELEMENT_COLORS: Record<string, string> = {
  fire: '#f39253',
  water: '#6cbcef',
  earth: '#c49a66',
  air: '#d4e8ee',
  light: '#f7e9ad',
  darkness: '#a08bd0',
  energy: '#f5d468',
  life: '#93d68d',
  blood: '#d9536a',
  gold: '#f0c463',
  silver: '#d7dde6',
  sun: '#f6c560',
  moon: '#dfe4f3',
  void: '#9c8ce0',
};

export function elementColor(el: ElementDef): string {
  if (el.alignment) return ALIGNMENT_COLORS[el.alignment];
  return ELEMENT_COLORS[el.id] ?? CATEGORY_COLORS[el.category];
}

const RIM: Record<Category, string> = {
  primal: '#8a6a34',
  nature: '#4f6f49',
  materials: '#6e6654',
  celestial: '#55608f',
  arcane: '#6a4b9b',
  entities: '#6d6790',
  artifacts: '#8a6a34',
  phenomena: '#3f7f7a',
};

function ticks(n: number, r1: number, r2: number, color: string, width = 1.2, offset = 0) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = offset + (i / n) * Math.PI * 2;
    d += `M${(50 + Math.cos(a) * r1).toFixed(2)} ${(50 + Math.sin(a) * r1).toFixed(2)}L${(50 + Math.cos(a) * r2).toFixed(2)} ${(50 + Math.sin(a) * r2).toFixed(2)}`;
  }
  return `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" fill="none"/>`;
}

function thornRing(r: number, spikes: number, len: number, color: string) {
  let d = '';
  for (let i = 0; i < spikes * 2; i++) {
    const rr = i % 2 === 0 ? r + len : r;
    const a = (i / (spikes * 2)) * Math.PI * 2;
    d += `${i === 0 ? 'M' : 'L'}${(50 + Math.cos(a) * rr).toFixed(2)} ${(50 + Math.sin(a) * rr).toFixed(2)}`;
  }
  return `<path d="${d}z" fill="${color}" opacity="0.55"/>`;
}

/** Frame drawn around the glyph: category sigil, or alignment aura for entities. */
function frame(el: ElementDef, hidden: boolean): string {
  const color = hidden ? '#3a3350' : elementColor(el);
  const rim = hidden ? '#2c2640' : RIM[el.category];
  const base = `
    <radialGradient id="bg" cx="50%" cy="42%" r="60%">
      <stop offset="0" stop-color="${hidden ? '#15121d' : '#231c33'}"/>
      <stop offset="1" stop-color="#0b0910"/>
    </radialGradient>`;

  if (el.alignment && !hidden) {
    const a = el.alignment;
    if (a === 'benevolent') {
      return `<defs>${base}<radialGradient id="aura" r="50%"><stop offset="0.55" stop-color="#fff1c4" stop-opacity="0.55"/><stop offset="1" stop-color="#fff1c4" stop-opacity="0"/></radialGradient></defs>
        <circle cx="50" cy="50" r="50" fill="url(#aura)"/>
        ${ticks(24, 41, 47, '#fbeec2', 1.3)}
        <circle cx="50" cy="50" r="38" fill="url(#bg)" stroke="#f3dfa0" stroke-width="2"/>
        <circle cx="50" cy="50" r="34.5" fill="none" stroke="#9fd8ff" stroke-opacity="0.45" stroke-width="0.8"/>`;
    }
    if (a === 'malevolent') {
      return `<defs>${base}</defs>
        ${thornRing(39, 14, 8, '#5b1426')}
        <circle cx="50" cy="50" r="38" fill="url(#bg)" stroke="#a3213d" stroke-width="2"/>
        <circle cx="50" cy="50" r="34.5" fill="none" stroke="#6b2fa0" stroke-opacity="0.7" stroke-width="0.9" stroke-dasharray="5 3"/>`;
    }
    return `<defs>${base}</defs>
      <circle cx="50" cy="50" r="44" fill="none" stroke="#8f86c9" stroke-opacity="0.45" stroke-width="1.2" stroke-dasharray="2 5"/>
      <circle cx="50" cy="50" r="38" fill="url(#bg)" stroke="#86aaa7" stroke-width="2"/>
      <circle cx="50" cy="50" r="34.5" fill="none" stroke="#a9cbc8" stroke-opacity="0.35" stroke-width="0.8" stroke-dasharray="8 4"/>`;
  }

  return `<defs>${base}</defs>
    <circle cx="50" cy="50" r="40" fill="url(#bg)" stroke="${rim}" stroke-width="1.6"/>
    <circle cx="50" cy="50" r="36.5" fill="none" stroke="${color}" stroke-opacity="${hidden ? 0.25 : 0.35}" stroke-width="0.8"/>
    ${ticks(4, 40, 44, rim, 1.6, Math.PI / 4)}`;
}

export interface IconOptions {
  /** Render as an unknown silhouette (undiscovered). */
  hidden?: boolean;
  /** Pixel size of the rasterised SVG. */
  size?: number;
  /** Omit the frame (glyph only). */
  bare?: boolean;
}

export function iconSvg(el: ElementDef, opts: IconOptions = {}): string {
  const size = opts.size ?? 100;
  const color = opts.hidden ? '#463d5e' : elementColor(el);
  const glyph = GLYPHS[el.id] ?? '';
  const inner = `<g transform="translate(18 18) scale(1)" color="${color}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>`;
  const body = opts.bare
    ? `<g transform="translate(-14 -14) scale(1.28)">${inner}</g>`
    : frame(el, !!opts.hidden) + inner;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${body}</svg>`;
}

const cache = new Map<string, string>();

/** Data URL for an element icon, memoised. Safe to use in <img> and Phaser loaders. */
export function iconDataUrl(el: ElementDef, opts: IconOptions = {}): string {
  const key = `${el.id}|${opts.hidden ? 1 : 0}|${opts.bare ? 1 : 0}|${opts.size ?? 100}`;
  let url = cache.get(key);
  if (!url) {
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvg(el, opts))}`;
    cache.set(key, url);
  }
  return url;
}

export function hasGlyph(id: string): boolean {
  return id in GLYPHS;
}

/** Base64 data URL, required by Phaser's SVG loader. */
export function iconBase64Url(el: ElementDef, opts: IconOptions = {}): string {
  const svg = iconSvg(el, opts);
  const bytes = new TextEncoder().encode(svg);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return `data:image/svg+xml;base64,${btoa(bin)}`;
}
