export const TABLE_THEMES = [
  { id: 'sky', name: 'Bavarian Blue', felt: 0x0c4a6e, rail: 0x1e1410, trim: 0x38bdf8 },
  { id: 'emerald', name: 'Classic Tavern', felt: 0x064e3b, rail: 0x2a1810, trim: 0xfbbf24 },
  { id: 'crimson', name: 'Royal Crimson', felt: 0x6b1422, rail: 0x1c1012, trim: 0xfde047 },
  { id: 'obsidian', name: 'Obsidian Club', felt: 0x1e222e, rail: 0x0b0c12, trim: 0x0ea5e9 },
];
export const CARD_BACKS = [
  { id: 'sky', name: 'Bavarian Blue', primary: '#0c4a6e', accent: '#7dd3fc' },
  { id: 'emerald', name: 'Emerald Gold', primary: '#064e3b', accent: '#fbbf24' },
  { id: 'crimson', name: 'Crimson Ivory', primary: '#7f1d1d', accent: '#fde047' },
  { id: 'obsidian', name: 'Obsidian Silver', primary: '#18181b', accent: '#e2e8f0' },
];
const KEY = 'skat3d.themePrefs.v1';
export const getTableTheme = (id) => TABLE_THEMES.find((t) => t.id === id) || TABLE_THEMES[0];
export const getCardBack = (id) => CARD_BACKS.find((b) => b.id === id) || CARD_BACKS[0];
export function loadThemePrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { tableId: getTableTheme(p.tableId).id, backId: getCardBack(p.backId).id };
  } catch { return { tableId: TABLE_THEMES[0].id, backId: CARD_BACKS[0].id }; }
}
export function saveThemePrefs(prefs) {
  try { localStorage.setItem(KEY, JSON.stringify({ tableId: getTableTheme(prefs.tableId).id, backId: getCardBack(prefs.backId).id })); } catch {}
}
