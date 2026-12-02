// Common USB HID keyboard usages matched by the TU40M profile samples.
// TU-specific codes below are confirmed by the keyboard owner; other codes stay hexadecimal.
const names = new Map([
  [0, 'None'], [3, 'Transparent'], [40, 'Enter'], [41, 'Esc'], [42, 'Backspace'], [43, 'Tab'],
  [44, 'Space'], [45, '-'], [46, '='], [47, '['], [48, ']'], [49, '\\'],
  [51, ';'], [52, "'"], [53, '`'], [54, ','], [55, '.'], [56, '/'],
  [57, 'Caps Lock'], [70, 'Print Scr'], [71, 'Scroll Lock'], [72, 'Pause'],
  [73, 'Insert'], [74, 'Home'], [75, 'PgUp'], [76, 'Delete'], [77, 'End'],
  [78, 'PgDn'], [79, '→'], [80, '←'], [81, '↓'], [82, '↑'],
  [0x87, '背光开关'], [0x88, '背光下一模式'], [0x89, '背光上一模式'],
  [0x8a, '背光亮度+'], [0x8b, '背光亮度−'],
  [0xaf, 'L2 Hold'], [0xb0, 'L3 Hold'],
  [0xba, 'BT 1'], [0xbb, 'BT 2'], [0xbc, 'BT 3'],
  [0xbd, 'Wired 1'], [0xbe, 'Wired 2'], [0xbf, 'Wired 3'],
  [0xc1, '底灯开关'], [0xc2, '底灯下一模式'], [0xc3, '底灯上一模式'],
  [0xc4, '底灯亮度+'], [0xc5, '底灯亮度−'],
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

const range = (a, b) => Array.from({length: b - a + 1}, (_, i) => a + i);
const macroCodes = [...range(0x68,0x73), ...range(0xcc,0xdf)];
macroCodes.forEach((code,i) => names.set(code, 'M'+(i+1)));
export const keyGroups = [
  {name: '基础按键', codes: [0, ...range(4, 49), ...range(51, 57)]},
  {name: '修饰键', codes: range(224, 231)},
  {name: '功能与导航', codes: range(58, 82)},
  {name: '层操作', codes: [3, 0xaf, 0xb0]},
  {name: '连接通道', codes: range(0xba, 0xbf)},
  {name: 'RGB 背光', codes: [0x8b, 0x89, 0x87, 0x88, 0x8a]},
  {name: 'RGB 底灯', codes: [0xc5, 0xc3, 0xc1, 0xc2, 0xc4]},
  {name: '宏', codes: macroCodes},
];
