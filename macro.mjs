import { read } from './protocol.mjs';
export const MAX_ACTIONS = 120;
export function encodeMacro(slot, actions) {
  if (!Number.isInteger(slot) || slot < 0 || slot > 31 || actions.length > MAX_ACTIONS) throw Error('宏槽或动作数无效');
  const bytes = new Uint8Array(2 + actions.length * 2);
  bytes.set([slot, actions.length]);
  const view = new DataView(bytes.buffer);
  actions.forEach(({type, value}, i) => {
    if (![1,2,3].includes(type) || !Number.isInteger(value) || value < 0 || value > 16383) throw Error('宏动作无效');
    view.setUint16(2 + 2*i, (type << 14) | value, true);
  });
  return bytes;
}
export function decodeMacro(slot, bytes) {
  if (bytes.length < 2 || bytes[0] !== slot || bytes[1] > MAX_ACTIONS || bytes.length !== 2 + 2*bytes[1]) throw Error('宏响应无效');
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  return Array.from({length:bytes[1]}, (_,i) => {
    const word = view.getUint16(2+2*i,true);
    return {type:word >> 14,value:word & 16383};
  });
}
export async function readMacro(device,slot) {
  return decodeMacro(slot,await read(device,0x11,[0x11],Uint8Array.of(slot)));
}
export async function writeMacro(device,slot,actions) {
  const bytes = encodeMacro(slot,actions);
  const ack = await read(device,0x10,[0x10],bytes);
  if (ack.length !== 1 || ack[0] !== 0) throw Error('宏写入未获成功应答');
  for(let i=0;i<3;i++) {
    await new Promise(resolve=>setTimeout(resolve,500));
    const actual = await readMacro(device,slot);
    if (JSON.stringify(actual) === JSON.stringify(actions)) return actual;
  }
  throw Error('宏回读与写入不一致');
}
export function createRecorder(actions, timing=true) {
  const held=new Set();
  let last;
  function record(type,value,now) {
    if (!Number.isInteger(value) || (type===1 ? held.has(value) : !held.has(value))) return false;
    let delay = last == null || !timing ? 0 : Math.min(15000,Math.round(now-last));
    const reserve = held.size + (type===1 ? 1 : -1);
    if (type===2 && actions.length + 2 + reserve > MAX_ACTIONS) delay=0;
    if (actions.length + 1 + (delay >= 2 ? 1 : 0) + reserve > MAX_ACTIONS) return false;
    if(delay>=2) actions.push({type:3,value:delay});
    actions.push({type,value});
    if(type===1) held.add(value); else held.delete(value);
    last=now;
    return true;
  }
  function stop(){for(const value of held) actions.push({type:2,value});held.clear();}
  return {record,stop,held};
}
