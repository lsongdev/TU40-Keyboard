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
  if(!Number.isInteger(preset)||preset<1||preset>16||zones.length>5)throw Error('背光预设或分区无效');
  const frame=new Uint8Array(513), view=new DataView(frame.buffer);
  frame.set([preset,76,169,0,0,1,255]);frame.fill(255,9,19);
  let offset=33;const seen=new Set();
  zones.forEach(({keys,effect,speed=1,direction=0,color,colors=[color],brightness=100,random=false,duration=1,bounds},zone)=>{
    if(!keys.length)return;
    if(!Number.isInteger(effect)||effect<0||effect>6||keys.some(i=>!Number.isInteger(i)||i<0||i>=48||seen.has(i)))throw Error('分区灯效或键位无效');
    if(![0,1,2].includes(speed)||![0,1].includes(direction)||![0,1,2].includes(duration)||!Number.isFinite(brightness)||brightness<0||brightness>100)throw Error('灯效参数无效');
    keys.forEach(i=>seen.add(i));
    const bits=Array(16).fill(0);keys.forEach(i=>bits[i>>3]|=1<<(i&7));
    const z=n=>Array(n).fill(0), hsv4=c=>{const [h,s,v]=hsv(c,brightness);return [h&255,h>>8,s,v];};
    const palette=colors.filter(Boolean);
    if(!palette.length||palette.length>16)throw Error('颜色数量无效');
    let bytes;
    if(effect<=1){
      const [h,s,v]=hsv(color,brightness);
      bytes=effect===0?[0,keys.length,0,...z(8)]:[1,keys.length,0,speed,direction,...z(8)];
      for(const i of keys){const word=i*512+h;bytes.push(word&255,word>>8);if(effect===0)bytes.push(s,v);}
    }else if(effect===2||effect===3){
      bytes=[effect,palette.length,speed,...bits,...z(8),...palette.flatMap(hsv4)];
    }else if(effect===4){
      if(!bounds||bounds.length!==2||bounds.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error('扫描分区缺少有效坐标');
      bytes=[4,Number(random),speed,...bits,16,bounds[1],bounds[0],...z(5),...(random?[]:palette.slice(0,2).flatMap(hsv4))];
    }else if(effect===5){
      bytes=[5,Number(random),palette.length,duration,...bits,...z(7),...(random?[]:palette.flatMap(hsv4))];
    }else{
      bytes=[6,Number(random),palette.length,speed,16,180,0,...bits,...z(7),...(random?[]:palette.flatMap(hsv4))];
    }
    if(offset+bytes.length>frame.length)throw Error('背光预设超过 513 字节容量');
    frame[3]++;frame[4]|=1<<zone;view.setUint16(9+zone*2,offset-1,true);frame.set(bytes,offset);offset+=bytes.length;
  });
  view.setUint16(7,offset,true);return frame;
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
