// System keyboard events describe host-visible keys, not hardware matrix positions.
// Reference: examples/TU40M-bank1.json, General42, first layer.
const general42 = [41,20,26,8,21,23,28,24,12,18,19,42,43,4,22,7,9,10,11,13,14,15,0,40,225,0,29,27,6,25,5,17,16,56,82,176,224,226,227,0,44,0,0,175,0,80,81,79];
const domCodes = new Map([
  [40,'Enter'], [41,'Escape'], [42,'Backspace'], [43,'Tab'], [44,'Space'],
  [45,'Minus'], [46,'Equal'], [47,'BracketLeft'], [48,'BracketRight'],
  [49,'Backslash'], [51,'Semicolon'], [52,'Quote'], [53,'Backquote'],
  [54,'Comma'], [55,'Period'], [56,'Slash'], [57,'CapsLock'],
  [70,'PrintScreen'], [71,'ScrollLock'], [72,'Pause'], [73,'Insert'],
  [74,'Home'], [75,'PageUp'], [76,'Delete'], [77,'End'], [78,'PageDown'],
  [79,'ArrowRight'], [80,'ArrowLeft'], [81,'ArrowDown'], [82,'ArrowUp'],
  [224,'ControlLeft'], [225,'ShiftLeft'], [226,'AltLeft'], [227,'MetaLeft'],
  [228,'ControlRight'], [229,'ShiftRight'], [230,'AltRight'], [231,'MetaRight'],
]);
for(let i=0;i<26;i++) domCodes.set(4+i,'Key'+String.fromCharCode(65+i));
for(let i=0;i<10;i++) domCodes.set(30+i,'Digit'+'1234567890'[i]);
for(let i=0;i<12;i++) domCodes.set(58+i,'F'+(i+1));

export const usageForCode = code => [...domCodes].find(([, dom]) => dom === code)?.[0];

export function referenceKeys(layoutName) {
  if (layoutName !== 'General42') return new Map();
  return new Map(general42.flatMap((usage,index) => usage
    ? [[index,{usage,code:domCodes.get(usage)}]] : []));
}

export function createTester() {
  const pressed = new Set(), seen = new Set(), events = [];
  function record(type, event) {
    const code = event.code;
    if (!code || code === 'Unidentified') return false;
    if (type === 'down') {
      if (event.repeat || pressed.has(code)) return false;
      pressed.add(code);
      seen.add(code);
    } else {
      if (!pressed.delete(code)) return false;
    }
    events.unshift({type,code,key:event.key ?? '',location:event.location ?? 0});
    if(events.length>20) events.length=20;
    return true;
  }
  function release() { pressed.clear(); }
  function clear() { release(); seen.clear(); events.length=0; }
  return {pressed,seen,events,record,release,clear};
}
