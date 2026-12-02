import { html } from 'https://lsong.org/scripts/react/index.js';
import { hexCode, keyLabel, shiftLegend } from './keycodes.mjs?v=4';

export async function loadLayout(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error('Layout load failed: ' + response.status);
  const layout = await response.json();
  const seen = new Set();
  if (layout.matrix?.rows !== 4 || layout.matrix?.cols !== 12 || !Array.isArray(layout.keys)) throw Error('Invalid matrix');
  for (const key of layout.keys) {
    const [r, c] = key.matrix;
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= 4 || c < 0 || c >= 12 ||
        ![key.x, key.y, key.w, key.h].every(Number.isFinite) || key.x < 0 || key.y < 0 || key.w <= 0 || key.h <= 0 ||
        seen.has(r * 12 + c)) throw Error('Invalid key geometry');
    seen.add(r * 12 + c);
  }
  return layout;
}

export function Keycap({ keyInfo, index, mode, selected, code, color, zone, target, testKey, testState, onSelect }) {
  const style = {
    left: keyInfo.x * 100 + '%', top: keyInfo.y * 100 + '%',
    width: keyInfo.w * 100 + '%', height: keyInfo.h * 100 + '%',
  };
  const rgb = mode === 'rgb' && target === 'backlight';
  const codeLabel = hexCode(code);
  const shifted = mode === 'keymap' ? shiftLegend(code) : '';
  const legend = keyInfo.physicalLegend || '';
  const value = mode === 'tester' ? (testKey ? keyLabel(testKey.usage) : keyInfo.label) : mode === 'keymap' ? keyLabel(code) : rgb ? 'Zone ' + (zone + 1) : '—';
  const shortLabels = { Backspace: '⌫', Transparent: 'Trns', '背光下一模式': '背光 >', '背光上一模式': '背光 <', '底灯下一模式': '底灯 >', '底灯上一模式': '底灯 <', '背光亮度+': '背光 +', '背光亮度−': '背光 −', '底灯亮度+': '底灯 +', '底灯亮度−': '底灯 −', 'Caps Lock': 'Caps', 'Scroll Lock': 'ScrLk', 'Print Scr': 'PrtSc' };
  const display = mode !== 'rgb' ? shortLabels[value] || value : value;
  const tooltip = [legend, keyInfo.label, mode === 'tester' ? (testKey?.code || 'No system key mapping') : mode === 'keymap' ? (code == null ? 'Not loaded' : value.startsWith('0x') ? 'Unknown TU keycode: ' + value : value + ' (0x' + codeLabel + ')') : value].filter(Boolean).join(' · ');
  return html`<button type="button" class=${'keycap' + (mode === 'tester' ? ' test-' + testState : selected ? ' selected' : '')}
      style=${style} tabindex=${mode === 'tester' ? -1 : 0} aria-pressed=${mode === 'tester' ? testState === 'held' : selected} title=${tooltip} aria-label=${tooltip} onClick=${() => onSelect(index)}>
    <span class="cap" style=${rgb ? {backgroundColor: color, color: '#fff', textShadow: '0 1px 3px #000'} : {}}>
      ${shifted && html`<small>${shifted}</small>`}
      <strong>${display}</strong>
    </span>
  </button>`;
}

export function Keyboard({ layout, mode, selected, codes, colors, zones, target, testReference, testPressed, testSeen, onSelect }) {
  const width = Math.max(...layout.keys.map(k => k.x + k.w));
  const height = Math.max(...layout.keys.map(k => k.y + k.h));
  return html`<div class="keyboard" style=${{width: width * 64 + 'px', maxWidth: '100%', minWidth: width * 42 + 'px', aspectRatio: width + ' / ' + height}}>
    ${layout.keys.map(k => {
      const index = k.matrix[0] * layout.matrix.cols + k.matrix[1];
      const testKey = testReference?.get(index);
      const testState = !testKey?.code ? 'unavailable' : testPressed?.has(testKey.code) ? 'held' : testSeen?.has(testKey.code) ? 'seen' : 'untested';
      return html`<${Keycap} key=${index} keyInfo=${{...k, x:k.x/width, y:k.y/height,w:k.w/width,h:k.h/height}} index=${index}
        mode=${mode} selected=${selected === index} code=${codes?.[index]} color=${colors[index]} zone=${zones[index]} target=${target} testKey=${testKey} testState=${testState} onSelect=${onSelect}/>`;
    })}
  </div>`;
}
