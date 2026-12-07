// Look of the school workspace, chosen in Settings > Appearance.
//   minimal: black, white and soft pastels (the reference design)
//   classic: the earlier colourful Orison look
//   custom:  the minimal layout painted with the school's own accent colour and banner gradient
// Saved in this browser only for now; a school-wide setting needs a server field later.
import { useSyncExternalStore } from 'react';

const KEY = 'orison_ui_style';
const CUSTOM_KEY = 'orison_ui_custom';
const EVENT = 'orison-ui-style';

export const UI_STYLES = [
  { key: 'minimal', label: 'Minimal', note: 'Black, white and soft pastel tiles. Calm and easy to read.' },
  { key: 'classic', label: 'Classic', note: 'The earlier colourful Orison look with indigo banners.' },
  { key: 'custom', label: 'Custom', note: 'Pick your school colour and banner gradient.' },
];

export const ACCENTS = [
  { name: 'Ink', value: '#15151A' }, { name: 'Indigo', value: '#4F46E5' }, { name: 'Royal blue', value: '#2563EB' },
  { name: 'Teal', value: '#0F766E' }, { name: 'Green', value: '#15803D' }, { name: 'Maroon', value: '#9F1239' },
  { name: 'Orison red', value: '#C4141B' }, { name: 'Orange', value: '#C2410C' }, { name: 'Purple', value: '#7E22CE' },
  { name: 'Navy', value: '#1E3A8A' },
];

export const GRADIENTS = [
  { name: 'Soft lavender', value: 'linear-gradient(135deg,#ECEAFD 0%,#E0EFFB 100%)', light: true },
  { name: 'Peach', value: 'linear-gradient(135deg,#FDF0DC 0%,#FBE4E3 100%)', light: true },
  { name: 'Mint', value: 'linear-gradient(135deg,#E1F5E8 0%,#E0EFFB 100%)', light: true },
  { name: 'Midnight', value: 'linear-gradient(120deg,#0F172A 0%,#312E81 60%,#5B4FE9 100%)' },
  { name: 'Ocean', value: 'linear-gradient(120deg,#0C4A6E 0%,#0369A1 55%,#06B6D4 100%)' },
  { name: 'Forest', value: 'linear-gradient(120deg,#052E16 0%,#166534 55%,#22C55E 100%)' },
  { name: 'Sunset', value: 'linear-gradient(120deg,#7C2D12 0%,#C2410C 50%,#F59E0B 100%)' },
  { name: 'Berry', value: 'linear-gradient(120deg,#4C0519 0%,#9F1239 55%,#DB2777 100%)' },
  { name: 'Accent', value: 'accent' },
];

export const DEFAULT_CUSTOM = { accent: '#4F46E5', gradient: GRADIENTS[3].value, tiles: 'pastel' };

const read = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
export const getUiStyle = () => { const v = read(KEY, 'minimal'); return UI_STYLES.some((s) => s.key === v) ? v : 'minimal'; };
export const getCustom = () => { try { return { ...DEFAULT_CUSTOM, ...JSON.parse(read(CUSTOM_KEY, '{}')) }; } catch { return { ...DEFAULT_CUSTOM }; } };

const hexToRgb = (hex) => { const h = (hex || '').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (rgb) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
const luminance = (rgb) => { const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const mix = (rgb, to, amount) => rgb.map((v, i) => v + (to[i] - v) * amount);
// Darken a too-light colour until white text on it is readable (contrast 4.5 or more).
export const readableAccent = (hex) => { let rgb = hexToRgb(hex); for (let i = 0; i < 20 && (1.05 / (luminance(rgb) + 0.05)) < 4.5; i += 1) rgb = mix(rgb, [0, 0, 0], 0.12); return toHex(rgb); };
const isLightGradient = (value) => GRADIENTS.find((g) => g.value === value)?.light ?? false;

const VARS = ['--ui-accent', '--ui-accent-hover', '--ui-accent-soft', '--ui-active-bg', '--ui-active-text', '--ui-banner', '--ui-banner-text', '--ui-banner-muted', '--ui-banner-chip', '--ui-banner-line', '--ui-banner-border'];

export const applyUiStyle = () => {
  const root = document.documentElement;
  const style = getUiStyle();
  UI_STYLES.forEach((s) => root.classList.toggle(`ui-${s.key}`, s.key === style));
  VARS.forEach((v) => root.style.removeProperty(v));
  const custom = getCustom();
  root.classList.toggle('ui-tiles-accent', style === 'custom' && custom.tiles === 'accent');
  if (style !== 'custom') return;
  const accent = readableAccent(custom.accent);
  const rgb = hexToRgb(accent);
  const set = (k, v) => root.style.setProperty(k, v);
  set('--ui-accent', accent);
  set('--ui-accent-hover', toHex(mix(rgb, [0, 0, 0], 0.18)));
  set('--ui-accent-soft', toHex(mix(rgb, [255, 255, 255], 0.88)));
  set('--ui-active-bg', accent);
  set('--ui-active-text', '#FFFFFF');
  const gradient = custom.gradient === 'accent' ? `linear-gradient(120deg, ${toHex(mix(rgb, [0, 0, 0], 0.35))} 0%, ${accent} 100%)` : custom.gradient;
  set('--ui-banner', gradient);
  if (custom.gradient !== 'accent' && isLightGradient(custom.gradient)) return; // light gradients keep dark text (defaults)
  set('--ui-banner-text', '#FFFFFF');
  set('--ui-banner-muted', 'rgba(255,255,255,0.8)');
  set('--ui-banner-chip', 'rgba(255,255,255,0.16)');
  set('--ui-banner-line', 'rgba(255,255,255,0.22)');
  set('--ui-banner-border', 'transparent');
};

const notify = () => { applyUiStyle(); window.dispatchEvent(new Event(EVENT)); };
export const setUiStyle = (style) => { try { localStorage.setItem(KEY, style); } catch { /* ignore */ } notify(); };
export const setCustom = (patch) => { try { localStorage.setItem(CUSTOM_KEY, JSON.stringify({ ...getCustom(), ...patch })); } catch { /* ignore */ } notify(); };
export const resetCustom = () => { try { localStorage.removeItem(CUSTOM_KEY); } catch { /* ignore */ } notify(); };

// One shared snapshot so many components (every badge, button, card) can follow the look cheaply.
let snapshot = null;
const getSnapshot = () => {
  const style = getUiStyle();
  const raw = read(CUSTOM_KEY, '');
  if (!snapshot || snapshot.style !== style || snapshot.raw !== raw) snapshot = { style, raw, custom: getCustom() };
  return snapshot;
};
const subscribe = (callback) => {
  const onStorage = (e) => { if (e.key === KEY || e.key === CUSTOM_KEY) { applyUiStyle(); callback(); } };
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(EVENT, callback); window.removeEventListener('storage', onStorage); };
};

// Re-renders when the look changes (here or in another tab).
export const useUiStyle = () => useSyncExternalStore(subscribe, getSnapshot);
