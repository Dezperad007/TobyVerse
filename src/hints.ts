// Keyboard hints read wrong on a phone. On touch devices the same words say "tap" instead of naming a key.
export const isTouchUI = () => document.body.classList.contains('touch');
const RULES: [RegExp, string][] = [
  [/Press F \(or 🌀\)/g, 'Tap 🌀'],
  [/R \/ RIDE/g, 'the RIDE button'],
  [/R key or the RIDE button/g, 'the RIDE button'],
  [/L opens the Journal/g, 'LOG opens the Journal'],
  [/ \((?:F|K|R|P|O|C|L|G|M)\)/g, ''],
];
/** rewrite key names for touch; a no-op on desktop */
export function touchify(s: string): string {
  if (!s || !isTouchUI()) return s;
  let o = s; for (const [re, to] of RULES) o = o.replace(re, to); return o;
}
