// Common USB HID keyboard usages matched by the TU40M profile samples.
// TU-specific usages are deliberately not interpreted without its own table.
const names = new Map([
  [0, 'None'], [40, 'Enter'], [41, 'Esc'], [42, 'Backspace'], [43, 'Tab'],
  [44, 'Space'], [45, '-'], [46, '='], [47, '['], [48, ']'], [49, '\\'],
  [51, ';'], [52, "'"], [53, '`'], [54, ','], [55, '.'], [56, '/'],
  [57, 'Caps Lock'], [70, 'Print Scr'], [71, 'Scroll Lock'], [72, 'Pause'],
  [73, 'Insert'], [74, 'Home'], [75, 'PgUp'], [76, 'Delete'], [77, 'End'],
  [78, 'PgDn'], [79, '→'], [80, '←'], [81, '↓'], [82, '↑'],
  [224, 'L Ctrl'], [225, 'L Shift'], [226, 'L Alt'], [227, 'L GUI'],
  [228, 'R Ctrl'], [229, 'R Shift'], [230, 'R Alt'], [231, 'R GUI'],
]);
const shifted = new Map([[45, '_'], [46, '+'], [47, '{'], [48, '}'], [49, '|'],
  [51, ':'], [52, '"'], [53, '~'], [54, '<'], [55, '>'], [56, '?']]);
for (let i = 0; i < 26; i++) names.set(i + 4, String.fromCharCode(65 + i));
for (let i = 0; i < 10; i++) {
  names.set(i + 30, '1234567890'[i]);
  shifted.set(i + 30, '!@#$%^&*()'[i]);
}
for (let i = 0; i < 12; i++) names.set(i + 58, 'F' + (i + 1));
export const hexCode = code => code == null ? '—' : code.toString(16).toUpperCase().padStart(4, '0');
export function keyLabel(code) {
  return code == null ? '—' : names.get(code) ?? '0x' + hexCode(code);
}
export function shiftLegend(code) { return shifted.get(code) ?? ''; }
