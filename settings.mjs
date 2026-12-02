export const settings = [
  { id: 'rollover', name: '按键无冲', get: 0x07, set: 0x06, size: 1, max: 1 },
  { id: 'sleep', name: '休眠超时', get: 0x14, set: 0x13, size: 4, max: 3600 },
  { id: 'wake', name: '唤醒模式', get: 0x2a, set: 0x29, size: 1, max: 1 },
];

export function decodeSetting(setting, bytes) {
  const { size, max } = setting;
  if (bytes.length !== size) throw Error('设备返回的数据长度不符');
  const value = size === 1 ? bytes[0] : new DataView(bytes.buffer, bytes.byteOffset, size).getUint32(0, true);
  if (size === 1 && value > max) throw Error('设备返回了未知选项');
  return value;
}

export function encodeSetting({ size, max }, value) {
  if (!Number.isInteger(value) || value < 0 || value > max) throw Error(`请输入 0–${max} 范围内的整数`);
  const bytes = new Uint8Array(size);
  if (size === 1) bytes[0] = value;
  else new DataView(bytes.buffer).setUint32(0, value, true);
  return bytes;
}

export const deviceDetails = [
  { id: 'version', name: '固件版本', get: 0x02, decode(bytes) {
    if (bytes.length < 3) throw Error('固件版本响应不完整');
    return [...bytes.slice(0, 3)].join('.');
  } },
  { id: 'serial', name: '序列号', get: 0x0a, decode(bytes) {
    if (bytes.length !== 14) throw Error('序列号响应长度不符');
    return [...bytes].map(value => value.toString(16).padStart(2, '0')).join('').toUpperCase();
  } },
];
