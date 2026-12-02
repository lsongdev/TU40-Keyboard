import { setupFirmware } from './dfu.mjs';
import { setupMacros } from './macro-ui.mjs?v=2';
import { labels, words, readCommands, writeCommands, send, read } from './protocol.mjs';

import { backlight, underglow, rgbCommands, updateIndicator } from './rgb.mjs';

import { html, render as mount } from 'https://lsong.org/scripts/react/index.js';
import { Keyboard, loadLayout } from './keyboard.mjs?v=11';
import { createTester, referenceKeys } from './tester.mjs?v=7';
import { settings, deviceDetails, decodeSetting, encodeSetting } from './settings.mjs';
import { hexCode, keyLabel, keyGroups } from './keycodes.mjs?v=5';

const byId = id => document.getElementById(id);
const [matrixGeometry, general42Geometry] = await Promise.all([
  loadLayout('./layouts/matrix.json'),
  loadLayout('./layouts/general42.json'),
]);
let geometry = general42Geometry;
let selectedKey = 0, mode = 'keymap';
const tester = createTester();
function choices(id, names) {
  const host = byId(id + '-buttons');
  let value = '0', disabled = false;
  const buttons = names.map((name, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button choice-button';
    button.textContent = name;
    button.onclick = () => {
      if (disabled || value === String(i)) return;
      control.value = String(i);
      control.onchange?.();
    };
    host.append(button);
    return button;
  });
  function sync() {
    buttons.forEach((button, i) => {
      button.disabled = disabled;
      button.setAttribute('aria-pressed', String(value === String(i)));
    });
  }
  const control = {
    get value() { return value; },
    set value(next) { value = String(next); sync(); },
    get disabled() { return disabled; },
    set disabled(next) { disabled = Boolean(next); sync(); },
    onchange: null,
  };
  sync();
  return control;
}
const layoutPicker = choices('physical-layout', labels);
const slot = choices('slot', ['1', '2', '3', '4']);
const layer = choices('layer', ['1', '2', '3', '4']);
const keyInput = byId('selected-code');
const keyZone = byId('selected-zone');
for (let i = 0; i < 5; i++) keyZone.add(new Option(`分区 ${i + 1}`, i));
const { connect, backup, restore, file, save, status, matrix, rotary } =
  Object.fromEntries(['connect', 'backup', 'restore', 'file', 'save', 'status', 'matrix', 'rotary'].map(id => [id, byId(id)]));
let device, layout, draft, indicatorBytes, busy = false;
let firmwareUI;
const bank = () => Number(slot.value);
const page = () => Number(layer.value);
const report = message => { status.textContent = message; };
const ready = () => Boolean(device?.opened);
const valid = () => !document.querySelector('.key:invalid');

let activeGroup = 0;
const groupHost = byId('key-groups'), optionHost = byId('key-options');
function paletteButton(label, title, click) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'button';
  b.textContent = label;
  b.title = title;
  b.onclick = click;
  return b;
}
const groupButtons = keyGroups.map((group, i) => {
  const button = paletteButton(group.name, group.name, () => {
    activeGroup = i;
    renderPalette();
  });
  button.className = 'tab';
  groupHost.append(button);
  return button;
});
function renderPalette() {
  groupButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === activeGroup)));
  const current = draft?.[page() * 48 + selectedKey];
  optionHost.replaceChildren(...keyGroups[activeGroup].codes.map(code => {
    const label = keyLabel(code);
    const button = paletteButton(label, label + ' · 0x' + hexCode(code), () => {
      if (busy || !draft || mode !== 'keymap') return;
      draft[page() * 48 + selectedKey] = code;
      keyInput.value = hexCode(code);
      redrawKeyboard();
      controls();
    });
    button.disabled = busy || !draft;
    button.setAttribute('aria-pressed', String(current === code));
    return button;
  }));
}
function controls() {
  renderDeviceInfo();
  renderSettings();
  firmwareUI?.render();
  macros.render();
  connect.disabled = busy;
  byId('rgb-save').disabled = busy || !ready();
  byId('rgb-copy-preset').disabled = busy || Number(preset.value) === presets.length;
  byId('rgb-reset-preset').disabled = busy;
  byId('indicator-read').disabled = busy || !ready();
  for (const id of ['slot', 'on', 'position', 'color', 'level', 'save']) {
    byId('indicator-' + id).disabled = busy || !ready() || !indicatorBytes;
  }
  for (const element of [slot, restore]) element.disabled = busy || !ready();
  layoutPicker.disabled = busy || ready();
  keyZone.disabled = busy || target.value !== 'backlight';
  layer.disabled = busy || !draft || !valid();
  for (const input of document.querySelectorAll('.key')) input.disabled = busy || !draft;
  backup.disabled = save.disabled = busy || !ready() || !draft || !valid();
  renderPalette();
}

function render() {
  redrawKeyboard();
  keyInput.value = draft ? hexCode(draft[page() * 48 + selectedKey]) : '';
  rotary.replaceChildren();
  function add(parent, title, index) {
    const label = document.createElement('label');
    label.textContent = title;
    const input = document.createElement('input');
    input.className = 'key';
    input.pattern = '[0-9a-fA-F]{1,4}';
    input.maxLength = 4;
    input.required = true;
    input.value = draft ? draft[index].toString(16).toUpperCase().padStart(4, '0') : '';
    input.oninput = () => {
      if (input.validity.valid) draft[index] = parseInt(input.value, 16);
      controls();
    };
    label.append(input);
    parent.append(label);
  }
  for (let i = 0; i < 6; i++) add(rotary, `旋钮 ${Math.floor(i / 3) + 1} · ${['左旋', '按压', '右旋'][i % 3]}`, 192 + page() * 6 + i);
  controls();
}

function renderTester(reference) {
  const mapped = [...reference.values()].filter(key => key.code);
  const matching = mapped.filter(key => tester.seen.has(key.code)).length;
  byId('tester-reference').textContent = reference.size
    ? '按 General42 样本第一层的键码高亮参考位置；重映射、切层后的事件仍显示在记录中。'
    : '此布局没有经过确认的系统键码参考映射，仅显示事件记录。';
  byId('tester-seen').textContent = tester.seen.size;
  byId('tester-matched').textContent = mapped.length ? matching + ' / ' + mapped.length : '—';
  byId('tester-held').textContent = tester.pressed.size;
  byId('tester-pressed').textContent = [...tester.pressed].join(' · ') || '—';
  byId('tester-events').replaceChildren(...tester.events.map(event => {
    const tr = document.createElement('tr');
    for (const value of [event.type === 'down' ? 'Down' : 'Up', event.code, event.key, event.location]) {
      const td = document.createElement('td');
      td.textContent = String(value);
      tr.append(td);
    }
    return tr;
  }));
}
function redrawKeyboard() {
  const preset = activePreset();
  const reference = mode === 'tester' ? referenceKeys(labels[Number(layoutPicker.value)]) : undefined;
  if (reference) renderTester(reference);
  mount(html`<${Keyboard} layout=${geometry} mode=${mode === 'macro' ? 'keymap' : mode} selected=${selectedKey}
    codes=${draft?.slice(page() * 48, page() * 48 + 48)}
    testReference=${reference} testPressed=${tester.pressed} testSeen=${tester.seen}
    colors=${preset.assignment.map(zone => preset.zones[zone].color)}
    zones=${preset.assignment} target=${target.value}
    onSelect=${index => {
      if (mode === 'macro') return;
      if (mode === 'tester') { byId('tester-capture').focus(); return; }
      if (busy || (mode === 'keymap' && !valid())) return;
      selectedKey = index;
      keyInput.value = draft ? hexCode(draft[page() * 48 + index]) : '';
      keyZone.value = String(activePreset().assignment[index]);
      if (mode === 'rgb' && target.value === 'backlight') {
        zonePick.value = keyZone.value;
        loadZone();
      }
      redrawKeyboard();
      controls();
    }}/>`, matrix);
  byId('selected-key').textContent = `R${Math.floor(selectedKey / 12)} C${selectedKey % 12}`;
  byId('selected-rgb-key').textContent = byId('selected-key').textContent;
  byId('selected-key-name').textContent = keyLabel(draft?.[page() * 48 + selectedKey]);
  keyZone.value = String(preset.assignment[selectedKey]);
}

function renderDeviceInfo() {
  const connected = ready();
  byId('connection-card').hidden = mode === 'settings';
  const hex = value => Number.isInteger(value) ? value.toString(16).toUpperCase().padStart(4,'0') : '—';
  byId('device-connection').textContent = connected ? '已连接 · USB' : '未连接';
  byId('device-name').textContent = connected ? device.productName || '—' : '—';
  byId('device-usb').textContent = connected ? hex(device.vendorId) + ':' + hex(device.productId) : '—';
  byId('device-layout').textContent = connected ? labels[layout] || '—' : '—';
}
const settingsStatus = byId('settings-status');
const settingsRefresh = byId('settings-refresh');
const storedSettings = new Map();
const settingInput = id => byId('setting-' + id);

function renderSettings() {
  settingsRefresh.disabled = busy || !ready();
  for (const { id, max } of settings) {
    const input = settingInput(id);
    const enabled = ready() && storedSettings.has(id);
    const value = Number(input.value);
    input.disabled = busy || !enabled;
    byId('apply-' + id).disabled = input.disabled || input.value === '' ||
      !Number.isInteger(value) || value < 0 || value > max || value === storedSettings.get(id);
  }
}
function resetSettings() {
  storedSettings.clear();
  for (const { id } of settings) settingInput(id).value = '';
  for (const { id } of deviceDetails) byId('device-' + id).textContent = '—';
  settingsStatus.textContent = '连接键盘后可读取设备设置。';
}
async function refreshSettings() {
  const selected = device;
  const failures = [];
  settingsStatus.textContent = '正在读取设备设置与信息…';
  for (const item of [...settings, ...deviceDetails]) {
    if (device !== selected) return;
    try {
      const bytes = await read(selected, item.get);
      if (device !== selected) return;
      if (item.decode) byId('device-' + item.id).textContent = item.decode(bytes);
      else {
        const value = decodeSetting(item, bytes);
        storedSettings.set(item.id, value);
        settingInput(item.id).value = value;
      }
    } catch {
      if (device !== selected) return;
      failures.push(item.name);
      if (item.decode) byId('device-' + item.id).textContent = '—';
      else {
        storedSettings.delete(item.id);
        settingInput(item.id).value = '';
      }
    }
  }
  settingsStatus.textContent = failures.length ? `读取失败：${failures.join('、')}` : '已读取设备设置与信息。';
}
settingsRefresh.onclick = () => operation(refreshSettings);
for (const setting of settings) {
  const { id, name } = setting;
  settingInput(id).oninput = renderSettings;
  byId('apply-' + id).onclick = () => operation(async () => {
    const selected = device;
    const requested = Number(settingInput(id).value);
    settingsStatus.textContent = `正在写入${name}…`;
    try {
      await send(selected, setting.set, encodeSetting(setting, requested));
      let actual;
      for (const delay of [200, 500]) {
        await new Promise(resolve => setTimeout(resolve, delay));
        if (device !== selected) return;
        actual = decodeSetting(setting, await read(selected, setting.get));
        if (device !== selected) return;
        if (actual === requested) break;
      }
      storedSettings.set(id, actual);
      settingInput(id).value = actual;
      settingsStatus.textContent = actual === requested ? `${name}已写入，回读一致。`
        : `${name}回读与请求值不同，已显示设备当前值。`;
    } catch (error) {
      if (device !== selected) return;
      storedSettings.delete(id);
      settingInput(id).value = '';
      settingsStatus.textContent = `${name}写入或回读失败，请刷新后核对。${error.message}`;
    }
  });
}

const modes = ['keymap', 'rgb', 'macro', 'tester', 'settings'];

function switchMode(next) {
  if (next === mode) return true;
  if (busy || !valid()) return false;
  tester.release();
  macros.stop();
  mode = next;
  renderDeviceInfo();
  byId('settings-panel').hidden = next !== 'settings';
  byId('keyboard-card').hidden = next === 'settings';
  byId('global-layout').hidden = next === 'settings';
  byId('macro-panel').hidden = next !== 'macro';
  byId('tester-panel').hidden = next !== 'tester';
  byId('keymap-panel').hidden = next !== 'keymap';
  byId('rgb-panel').hidden = next !== 'rgb';
  for (const name of modes) {
    const tab = byId('tab-' + name);
    tab.classList.toggle('active', next === name);
    if (next === name) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  redrawKeyboard();
  if (next === 'tester') byId('tester-capture').focus();
  if (next === 'macro') macros.activate();
  if (next === 'settings' && ready() && !storedSettings.size) operation(refreshSettings);
  return true;
}

function renderRoute() {
  const requested = location.hash.slice(2);
  const next = location.hash.startsWith('#/') && modes.includes(requested) ? requested : 'keymap';
  if (!switchMode(next) || location.hash !== '#/' + next) {
    history.replaceState(history.state, '', '#/' + mode);
  }
}

window.addEventListener('hashchange', renderRoute);
const capture = byId('tester-capture');
capture.onclick = () => capture.focus();
byId('tester-clear').onclick = () => { tester.clear(); redrawKeyboard(); capture.focus(); };
window.addEventListener('keydown', event => {
  if (mode !== 'tester' || document.activeElement !== capture) return;
  // Leave Tab navigation intact so users can exit the capture area by keyboard.
  if (event.code !== 'Tab') event.preventDefault();
  if (tester.record('down', event)) redrawKeyboard();
}, true);
window.addEventListener('keyup', event => {
  if (mode === 'tester' && tester.record('up', event)) redrawKeyboard();
}, true);
function releaseTester() {
  if (mode !== 'tester' || !tester.pressed.size) return;
  tester.release();
  redrawKeyboard();
}
window.addEventListener('blur', releaseTester);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseTester(); });
keyInput.oninput = () => {
  if (draft && keyInput.validity.valid) {
    draft[page() * 48 + selectedKey] = parseInt(keyInput.value, 16);
    redrawKeyboard();
  }
  controls();
};
keyZone.onchange = () => {
  activePreset().assignment[selectedKey] = Number(keyZone.value);
  zonePick.value = keyZone.value;
  loadZone();
  redrawKeyboard();
};
layoutPicker.onchange = () => {
  tester.clear();
  const name = labels[Number(layoutPicker.value)];
  geometry = name === 'General42' ? general42Geometry : matrixGeometry;
  const indices = geometry.keys.map(key => key.matrix[0] * geometry.matrix.cols + key.matrix[1]);
  if (!indices.includes(selectedKey)) selectedKey = indices[0];
  matrix.title = name === 'General42'
    ? 'General42：42 键 · 12U × 4U（照片推算，物理映射及灯珠待真机核实）。'
    : name + '：物理布局待核实，当前使用 48 格电气矩阵视图。';
  render();
};

async function operation(action) {
  const errorMessage = byId('operation-error');
  errorMessage.hidden = true;
  busy = true;
  controls();
  try { await action(); } catch (error) {
    report('');
    errorMessage.textContent = error.message;
    errorMessage.hidden = false;
  }
  finally { busy = false; controls(); }
}

async function readBank(index) {
  const bytes = await read(device, readCommands[index], [64 + index]);
  if (bytes.length !== words * 2) throw Error(`配列长度异常（${bytes.length} 字节）`);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return Array.from({ length: words }, (_, i) => view.getUint16(i * 2, true));
}
async function loadBank() {
  draft = undefined;
  render();
  const selected = device;
  report('正在读取配列…');
  const result = await readBank(bank());
  if (device !== selected) return;
  draft = result;
  render();
  report('');
}

connect.onclick = () => operation(async () => {
  if (ready()) {
    await device.close();
    device = undefined;
    resetSettings();
    macros.reset();
    draft = indicatorBytes = undefined;
    connect.textContent = '连接键盘';
    render();
    report('');
    return;
  }
  if (!navigator.hid) throw Error('请通过 localhost 或 HTTPS 在桌面 Chrome / Edge 打开。');
  const [selected] = await navigator.hid.requestDevice({ filters: [{ vendorId: 0x5455, productId: 0x4267, usagePage: 0xff00, usage: 0 }] });
  if (!selected) return;
  await selected.open();
  try {
    const reply = await read(selected, 39);
    if (reply.length < 1 || !labels[reply[0]]) throw Error('未知配列类型');
    layout = reply[0];
    layoutPicker.value = String(layout);
    layoutPicker.onchange();
    device = selected;
  } catch (error) {
    await selected.close();
    throw error;
  }
  connect.textContent = '断开键盘';
  await loadBank();
  if (mode === 'macro') { macros.reset(); await macros.loadSelected(); }
  if (mode === 'settings' && device === selected) await refreshSettings();
});

navigator.hid?.addEventListener('disconnect', event => {
  if (event.device !== device) return;
  device = draft = indicatorBytes = undefined;
  resetSettings();
  macros.reset();
  connect.textContent = '连接键盘';
  render();
  report('');
});
slot.onchange = () => operation(loadBank);
layer.onchange = render;
save.onclick = () => {
  if (!confirm(`将覆盖键盘上的配列 ${bank() + 1} 的四层键位。继续？`)) return;
  const pending = draft.slice();
  operation(async () => {
    const bytes = new Uint8Array(words * 2);
    const view = new DataView(bytes.buffer);
    pending.forEach((value, index) => view.setUint16(index * 2, value, true));
    report('正在写入并回读…');
    await send(device, writeCommands[bank()], bytes);
    await new Promise(resolve => setTimeout(resolve, 200));
    const actual = await readBank(bank());
    if (actual.some((value, index) => value !== pending[index])) throw Error('回读与写入内容不一致');
    report('已写入，回读一致');
  });
};
backup.onclick = () => {
  const blob = new Blob([JSON.stringify({ model: 'TU40M', layout: labels[layout], codes: draft }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `TU40M-bank${bank() + 1}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
restore.onclick = () => file.click();
file.onchange = () => operation(async () => {
  const [selected] = file.files;
  file.value = '';
  if (!selected) return;
  const data = JSON.parse(await selected.text());
  if (data.model !== 'TU40M' || data.layout !== labels[layout] || !Array.isArray(data.codes) ||
      data.codes.length !== words || data.codes.some(value => !Number.isInteger(value) || value < 0 || value > 65535)) {
    throw Error('备份与当前型号、配列类型或键码格式不匹配');
  }
  if (!ready()) throw Error('键盘已断开');
  draft = data.codes;
  render();
  report('已载入草稿。点击写入键盘后生效。');
});
const macros = setupMacros({getDevice:()=>device,operate:operation,isBusy:()=>busy});
const target = byId('rgb-target'), effect = byId('rgb-effect'), preset = byId('rgb-preset');
const zonePick = byId('rgb-zone');
const speed = byId('rgb-speed'), direction = byId('rgb-dir'), brightness = byId('rgb-brightness');
const color = byId('rgb-color'), second = byId('rgb-color2'), rgbStatus = byId('rgb-status');
for (let i = 1; i <= 16; i++) preset.add(new Option(String(i), i));

const random = byId('rgb-random'), duration = byId('rgb-duration'), extra = byId('rgb-extra');
let bottomDraft = {effect:0,speed:1,color:'#26c897',color2:'#4569eb',extra:'',brightness:70};
function palette(a){const result=[a.color,a.color2,...a.extra.trim().split(/\s+/).filter(Boolean)];if(result.length>16||result.some(c=>!/^#[0-9a-f]{6}$/i.test(c)))throw Error('颜色列表格式无效，最多 16 色');return result;}
function createBacklightPreset() {
  return {
    assignment: Array(48).fill(0),
    zones: Array.from({ length: 5 }, () => ({
      effect: 0, speed: 1, direction: 0, color: '#26c897', color2: '#4569eb',
      extra: '', random: false, duration: 1, brightness: 70,
    })),
  };
}
const presets = Array.from({ length: 16 }, createBacklightPreset);
const activePreset = () => presets[Number(preset.value) - 1];
const activeZone = () => activePreset().zones[Number(zonePick.value)];
for (let i = 0; i < 5; i++) zonePick.add(new Option(String(i + 1), i));
function loadZone() {
  const zone = activeZone();
  effect.value = zone.effect;
  speed.value = zone.speed;
  direction.value = zone.direction;
  color.value = zone.color;
  second.value = zone.color2;
  extra.value = zone.extra;
  random.checked = zone.random;
  duration.value = zone.duration;
  brightness.value = zone.brightness;
  rgbFields();
}
preset.onchange = () => {
  loadZone();
  redrawKeyboard();
  controls();
};
byId('rgb-copy-preset').onclick = () => {
  const current = Number(preset.value);
  if (busy || current >= presets.length) return;
  if (!confirm(`将预设 ${current} 的灯效和分区复制到预设 ${current + 1}，覆盖该槽的草稿？`)) return;
  presets[current] = structuredClone(activePreset());
  preset.value = String(current + 1);
  preset.onchange();
  rgbStatus.textContent = `已复制到预设 ${current + 1} 的草稿。`;
};
byId('rgb-reset-preset').onclick = () => {
  const current = Number(preset.value);
  if (busy || !confirm(`将预设 ${current} 的草稿重置为页面默认值？`)) return;
  presets[current - 1] = createBacklightPreset();
  zonePick.value = '0';
  preset.onchange();
  rgbStatus.textContent = `预设 ${current} 草稿已重置。`;
};
zonePick.onchange = loadZone;
for (const [field, key] of [[effect, 'effect'], [speed, 'speed'], [direction, 'direction'],
  [color, 'color'], [second, 'color2'], [extra, 'extra'], [random, 'random'], [duration, 'duration'], [brightness, 'brightness']]) {
  field.addEventListener('change', () => {
    if (field.validity.valid) {
      const state=target.value === 'backlight' ? activeZone() : bottomDraft;
      state[key] = key === 'random' ? field.checked : (key.startsWith('color') || key==='extra') ? field.value : Number(field.value);
      redrawKeyboard();
    }
    rgbFields();
  });
}

function rgbFields() {
  const keys = target.value === 'backlight', fx = Number(effect.value), solid = fx === 0;
  byId('rgb-preset-field').hidden = !keys;
  byId('rgb-zone-field').hidden = !keys;
  byId('rgb-zones').hidden = !keys;
  keyZone.disabled = busy || !keys;
  byId('rgb-dir-field').hidden = !keys || fx !== 1;
  byId('rgb-speed-field').hidden = solid || (keys && fx === 5);
  byId('rgb-random-field').hidden = !keys || fx < 4;
  byId('rgb-duration-field').hidden = !keys || fx !== 5;
  const noColors = keys && (fx === 1 || (fx >= 4 && random.checked));
  byId('rgb-color-field').hidden = noColors;
  byId('rgb-brightness-field').hidden = noColors;
  byId('rgb-color2-field').hidden = solid || noColors;
  byId('rgb-extra-field').hidden = solid || noColors || (keys && fx===4);
}
const rgbTabs = [...document.querySelectorAll('[data-rgb-target]')];
for (const button of rgbTabs) button.onclick = () => {
  if (busy || target.value === button.dataset.rgbTarget) return;
  target.value = button.dataset.rgbTarget;
  target.onchange();
};
target.onchange = () => {
  for (const button of rgbTabs) button.setAttribute('aria-pressed', String(button.dataset.rgbTarget === target.value));
  const names = target.value === 'backlight' ? ['常亮', '彩虹', '渐变', '呼吸', '扫描', '单点亮', '水波纹'] : ['常亮', '渐变', '呼吸', '跑马灯', '跟随'];
  effect.replaceChildren(...names.map((name, index) => new Option(name, index)));
  if (target.value === 'backlight') preset.onchange();
  else {effect.value=bottomDraft.effect;speed.value=bottomDraft.speed;color.value=bottomDraft.color;second.value=bottomDraft.color2;extra.value=bottomDraft.extra;brightness.value=bottomDraft.brightness;rgbFields();}
  redrawKeyboard();
  controls();
};
effect.onchange = rgbFields;
target.onchange();

byId('rgb-save').onclick = () => {
  const keys = target.value === 'backlight';
  if (!brightness.reportValidity()) return;
  const message = keys ? `覆盖背光预设 ${preset.value} 的整板灯效？` : '覆盖键盘的底灯灯效？';
  if (!confirm(message)) return;
  operation(async () => {
    rgbStatus.textContent = '正在发送灯效…';
    try {
      const mode = Number(effect.value), level = brightness.valueAsNumber;
      const data = keys
        ? backlight(Number(preset.value), activePreset().zones.map((zone, index) => ({
          ...zone,
          colors: zone.effect<=1 ? [zone.color] : zone.effect===4 ? [zone.color,zone.color2] : palette(zone),
          keys: geometry.keys.map(k=>k.matrix[0]*12+k.matrix[1]).filter(key=>activePreset().assignment[key]===index),
          bounds: (()=>{const ks=geometry.keys.filter(k=>activePreset().assignment[k.matrix[0]*12+k.matrix[1]]===index);return ks.length?[Math.round(Math.min(...ks.map(k=>k.x))*8),Math.round(Math.max(...ks.map(k=>k.x+k.w))*8)]:undefined;})(),
        })))
        : underglow(mode, Number(speed.value), mode ? palette({...bottomDraft,extra:extra.value}) : [color.value], level);
      await send(device, rgbCommands[target.value], data);
      rgbStatus.textContent = '灯效已发送。请观察键盘，确认所选灯效生效。';
    } catch (error) {
      rgbStatus.textContent = `发送失败：${error.message}`;
    }
  });
};
const indicatorSlot = byId('indicator-slot'), indicatorOn = byId('indicator-on');
const indicatorPosition = byId('indicator-position'), indicatorColor = byId('indicator-color');
const indicatorLevel = byId('indicator-level'), indicatorStatus = byId('indicator-status');
const indicatorNames = { 1: 'Caps Lock', 2: 'Scroll Lock', 3: 'Num Lock', 4: '第 1 层', 5: '第 2 层',
  6: '第 3 层', 7: '第 4 层', 12: '蓝牙 1', 13: '蓝牙 2', 14: '蓝牙 3',
  16: '配列 1', 17: '配列 2', 18: '配列 3', 19: '配列 4' };
for (const [index, name] of Object.entries(indicatorNames)) indicatorSlot.add(new Option(name, index));
function showIndicator() {
  const offset = 1 + Number(indicatorSlot.value) * 4;
  const [flags, hue, saturation, value] = indicatorBytes.slice(offset, offset + 4);
  indicatorOn.checked = Boolean(flags & 128);
  indicatorPosition.value = flags & 127;
  indicatorLevel.value = Math.round(value * 100 / 255);
  const h = hue / 255 * 6, chroma = saturation / 255;
  const hex = [5, 3, 1].map(part => {
    const k = (part + h) % 6;
    return Math.round(255 * (1 - chroma * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0');
  }).join('');
  indicatorColor.value = '#' + hex;
}
indicatorSlot.onchange = showIndicator;
byId('indicator-read').onclick = () => operation(async () => {
  const selected = device;
  indicatorStatus.textContent = '正在读取指示灯…';
  try {
    const bytes = await read(selected, rgbCommands.readIndicators);
    if (bytes.length !== 109 || device !== selected) throw Error('响应长度异常或设备已断开');
    indicatorBytes = bytes;
    showIndicator();
    indicatorStatus.textContent = '已读取指示灯设置。';
  } catch (error) {
    indicatorBytes = undefined;
    indicatorStatus.textContent = error.message;
  }
});
byId('indicator-save').onclick = () => {
  if (!indicatorPosition.reportValidity() || !indicatorLevel.reportValidity()) return;
  const position = indicatorPosition.valueAsNumber;
  const originalPosition = indicatorBytes[1 + Number(indicatorSlot.value) * 4] & 127;
  if (indicatorOn.checked && ![1, 2, 3, 4, 12].includes(position) && position !== originalPosition) {
    indicatorStatus.textContent = 'TU40M 指示灯位置为 1、2、3、4 或 12。';
    return;
  }
  operation(async () => {
    const selected = device;
    indicatorStatus.textContent = '正在写入并回读指示灯…';
    try {
      const next = updateIndicator(indicatorBytes, Number(indicatorSlot.value), indicatorOn.checked,
        position, indicatorColor.value, indicatorLevel.valueAsNumber);
      await send(selected, rgbCommands.indicators, next);
      await new Promise(resolve => setTimeout(resolve, 200));
      const actual = await read(selected, rgbCommands.readIndicators);
      if (device !== selected || actual.length !== 109) throw Error('回读失败');
      indicatorBytes = actual;
      showIndicator();
      indicatorStatus.textContent = actual.every((value, index) => value === next[index])
        ? '指示灯已写入，回读一致。' : '回读与写入内容不同，页面已显示设备当前值。';
    } catch (error) {
      indicatorBytes = undefined;
      indicatorStatus.textContent = `请重新读取指示灯。 ${error.message}`;
    }
  });
};
render();
firmwareUI = setupFirmware({ operation, isBusy: () => busy });
renderRoute();
