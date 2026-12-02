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

export function backlight(preset, effect, speed, direction, color, brightness) {
  const frame = new Uint8Array(513);
  const view = new DataView(frame.buffer);
  frame.set([preset, 76, 169, 1, 1, 1, 255]);
  frame.fill(255, 9, 19);
  view.setUint16(9, 32, true);
  const solid = effect === 0;
  frame.set(solid ? [0, 48, 0] : [1, 48, 0, speed, direction], 33);
  const [hue, saturation, value] = hsv(color, brightness);
  let offset = solid ? 44 : 46;
  for (let index = 0; index < 48; index++) {
    view.setUint16(offset, index * 512 + hue, true);
    offset += 2;
    if (solid) {
      frame.set([saturation, value], offset);
      offset += 2;
    }
  }
  view.setUint16(7, offset, true);
  return frame;
}

export function underglow(effect, speed, colors, brightness) {
  if (colors.length < 1 || colors.length > 16) throw Error('底灯需要 1–16 种颜色');
  const values = colors.flatMap(color => {
    const [hue, saturation, value] = hsv(color, brightness);
    return [Math.round(hue / 2), saturation, value];
  });
  return Uint8Array.of(effect, speed, colors.length, ...values);
}
