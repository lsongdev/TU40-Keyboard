import test from 'node:test';
import assert from 'node:assert/strict';
import { addressCommand, validateDevice, validateFirmware, firmware, flashFirmware } from './dfu.mjs';
import { readFile } from 'node:fs/promises';
const valid = {vendorId:0x0483,productId:0xdf13,productName:'TUKeyboard Firmware Update',serialNumber:'TU40M-123',deviceVersionMajor:2,deviceVersionMinor:0,deviceVersionSubminor:0};
test('address command is little endian',()=>assert.deepEqual([...addressCommand(0x41,0x3c00)],[0x41,0,0x3c,0,0]));
test('DFU identity fails closed',()=>{
  assert.doesNotThrow(()=>validateDevice(valid));
  for (const change of [{serialNumber:'unknown'},{serialNumber:'TU40M2'},{deviceVersionSubminor:1},{productId:0xdf11}])
    assert.throws(()=>validateDevice({...valid,...change}));
});
test('bundled firmware has expected size and hash',async()=>{
  const bytes=await readFile(new URL(firmware.url,import.meta.url));
  await validateFirmware(bytes);
  const altered=Uint8Array.from(bytes); altered[0]^=1;
  await assert.rejects(validateFirmware(altered));
});
test('invalid file never sends a USB command',async()=>{
  let calls=0;
  await assert.rejects(flashFirmware({...valid,controlTransferOut(){calls++;}},new Uint8Array(64)));
  assert.equal(calls,0);
});
