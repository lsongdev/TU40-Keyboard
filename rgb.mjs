export const rgbCommands = { backlight: 43, underglow: 45, readIndicators: 5, indicators: 4 };

export function hsv(hex, brightness = 100) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw Error('颜色无效');
  const [r, g, b] = hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255);
  const max = Math.max(r, g, b), delta = max - Math.min(r, g, b);
  let hue = 0;
  if (delta) {
    if (max === r) hue = (g - b) / delta;
    else if (max === g) hue = 2 + (b - r) / delta;
    else hue = 4 + (r - g) / delta;
  }
  return [Math.round((hue * 60 + 360) % 360), Math.round(max ? 255 * delta / max : 0),
    Math.round(max * 255 * brightness / 100)];
}

export function backlight(preset, zones) {
  const frame = new Uint8Array(513);
  const view = new DataView(frame.buffer);
  frame.set([preset, 76, 169, 0, 0, 1, 255]);
  frame.fill(255, 9, 19);
  let offset = 33;
  zones.forEach(({ keys, effect, speed, direction, color, brightness }, zone) => {
    if (!keys.length) return;
    frame[3]++;
    frame[4] |= 1 << zone;
    view.setUint16(9 + zone * 2, offset - 1, true);
    const solid = effect === 0;
    frame.set(solid ? [0, keys.length, 0] : [1, keys.length, 0, speed, direction], offset);
    offset += solid ? 11 : 13;
    const [hue, saturation, value] = hsv(color, brightness);
    for (const index of keys) {
      view.setUint16(offset, index * 512 + hue, true);
      offset += 2;
      if (solid) {
        frame.set([saturation, value], offset);
        offset += 2;
      }
    }
  });
  view.setUint16(7, offset, true);
  return frame;
}

export function updateIndicator(original, index, enabled, position, color, brightness) {
  const next = original.slice();
  const offset = 1 + index * 4;
  if (next.length !== 109 || !Number.isInteger(index) || index < 0 || offset + 3 >= next.length ||
      !Number.isInteger(position) || position < 0 || position > 127) throw Error('指示灯槽位或位置无效');
  const [hue, saturation, value] = hsv(color, brightness);
  next.set([(enabled ? 128 : 0) | position, Math.round(hue * 255 / 360), saturation, value], offset);
  return next;
}

export function underglow(effect, speed, colors, brightness) {
  if (colors.length < 1 || colors.length > 16) throw Error('底灯需要 1–16 种颜色');
  const values = colors.flatMap(color => {
    const [hue, saturation, value] = hsv(color, brightness);
    return [Math.round(hue / 2), saturation, value];
  });
  return Uint8Array.of(effect, speed, colors.length, ...values);
}
