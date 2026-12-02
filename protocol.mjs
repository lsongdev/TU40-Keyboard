export const labels = ['General42', 'Planck46', 'Planck47', 'Planck48'];
export const readCommands = [1, 21, 22, 23];
export const writeCommands = [3, 24, 25, 26];
export const words = 216;

export function frames(command, data = new Uint8Array()) {
  const count = Math.max(1, Math.ceil(data.length / 60));
  if (count > 15) throw Error('报文过长');
  return Array.from({ length: count }, (_, index) => {
    const payload = data.subarray(index * 60, (index + 1) * 60);
    const frame = new Uint8Array(63);
    frame.set([command, count === 1 ? 1 : index * 16 + count, payload.length]);
    frame.set(payload, 3);
    return frame;
  });
}

export function decoder(commands) {
  let parts = [], expected = 0, active = -1;
  return ({ reportId, data }) => {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const [command, packet, length] = bytes;
    if (reportId !== 2 || !commands.includes(command) || length > 60 || bytes.length < length + 3) return;
    const payload = bytes.slice(3, 3 + length);
    if (packet === 1) return payload;
    const index = packet >> 4, count = packet & 15;
    if (count < 2 || index >= count) return;
    if (index === 0) {
      parts = [];
      expected = count;
      active = command;
    }
    if (active !== command || count !== expected || index !== parts.length) return;
    parts.push(payload);
    if (parts.length === count) return Uint8Array.from(parts.flatMap(part => [...part]));
  };
}

export async function send(device, command, data) {
  const packets = frames(command, data);
  for (const [index, packet] of packets.entries()) {
    if (index) await new Promise(resolve => setTimeout(resolve, 2));
    await device.sendReport(1, packet);
  }
}

export async function read(device, command, responses = [command], data) {
  const decode = decoder(responses);
  let timer, listener;
  try {
    return await new Promise((resolve, reject) => {
      listener = event => {
        const result = decode(event);
        if (result) resolve(result);
      };
      device.addEventListener('inputreport', listener);
      timer = setTimeout(() => reject(Error('设备响应超时')), 2500);
      send(device, command, data).catch(reject);
    });
  } finally {
    clearTimeout(timer);
    device.removeEventListener('inputreport', listener);
  }
}
