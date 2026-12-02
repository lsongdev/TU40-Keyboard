import { labels, words, readCommands, writeCommands, send, read } from './protocol.mjs';

const byId = id => document.getElementById(id);
const { connect, slot, layer, load, backup, restore, file, save, status, matrix, rotary } =
  Object.fromEntries(['connect', 'slot', 'layer', 'load', 'backup', 'restore', 'file', 'save', 'status', 'matrix', 'rotary'].map(id => [id, byId(id)]));
for (let i = 0; i < 4; i++) {
  slot.add(new Option(String(i + 1), i));
  layer.add(new Option(String(i + 1), i));
}
let device, layout, draft, busy = false;
const bank = () => Number(slot.value);
const page = () => Number(layer.value);
const report = message => { status.textContent = message; };
const ready = () => Boolean(device?.opened);
const valid = () => !document.querySelector('.key:invalid');

function controls() {
  connect.disabled = busy;
  for (const element of [load, slot, restore]) element.disabled = busy || !ready();
  layer.disabled = busy || !draft;
  for (const input of document.querySelectorAll('.key')) input.disabled = busy || !draft;
  backup.disabled = save.disabled = busy || !ready() || !draft || !valid();
}

function render() {
  matrix.replaceChildren();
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
  for (let i = 0; i < 48; i++) add(matrix, `R${Math.floor(i / 12)} C${i % 12}`, page() * 48 + i);
  for (let i = 0; i < 6; i++) add(rotary, `旋钮 ${Math.floor(i / 3) + 1} · ${['左旋', '按压', '右旋'][i % 3]}`, 192 + page() * 6 + i);
  controls();
}

async function operation(action) {
  busy = true;
  controls();
  try { await action(); } catch (error) { report(error.message); }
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
  report(`${device.productName} · ${labels[layout]} · 已读取配列 ${bank() + 1}`);
}

connect.onclick = () => operation(async () => {
  if (ready()) {
    await device.close();
    device = undefined;
    draft = undefined;
    connect.textContent = '连接键盘';
    render();
    report('已断开');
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
    device = selected;
  } catch (error) {
    await selected.close();
    throw error;
  }
  connect.textContent = '断开键盘';
  await loadBank();
});

navigator.hid?.addEventListener('disconnect', event => {
  if (event.device !== device) return;
  device = draft = undefined;
  connect.textContent = '连接键盘';
  render();
  report('键盘已拔出');
});
load.onclick = slot.onchange = () => operation(loadBank);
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
render();
