// TuStation's vendor-specific DFU 2.0.0 transport, not generic STM32 DfuSe.
export const firmware = Object.freeze({
  model: 'TU40M', version: '3.4.8', size: 209920,
  sha256: '2b3d334a7fdce734a70ffb97b5f70f2adf9dd6b3f4e1c16c8b1d1498daecaea2',
  url: './firmware/TU40M/3.4.8/TU40M_3_4_8_b65f11c9_260920.tu',
});
export const dfuFilter = { vendorId: 0x0483, productId: 0xdf13 };
const base = 0x3c00, pageSize = 1024, blockSize = 64;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export const bootVersion = d => [d.deviceVersionMajor, d.deviceVersionMinor, d.deviceVersionSubminor].join('.');
export function validateDevice(d) {
  if (d.vendorId !== dfuFilter.vendorId || d.productId !== dfuFilter.productId ||
      d.productName !== 'TUKeyboard Firmware Update') throw Error('不是已确认的 TuStation DFU 设备。');
  if (bootVersion(d) !== '2.0.0') throw Error('仅支持已记录的 Bootloader 2.0.0。');
  // The vendor derives the model from its USB serial. Until its full decoder
  // is verified, accept only an explicit, unambiguous model token.
  if (!/(?:^|[^a-z0-9])TU40M(?:$|[^a-z0-9])/i.test(d.serialNumber || ''))
    throw Error('无法从 DFU 序列号确认 TU40M 型号；已禁止擦写。');
}
export async function validateFirmware(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== firmware.size ||
      bytes.length % pageSize !== 0) throw Error('固件长度不符。');
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    b => b.toString(16).padStart(2, '0')).join('');
  if (hash !== firmware.sha256) throw Error('固件 SHA-256 不符。');
}
export function addressCommand(op, address) {
  const bytes = new Uint8Array(5);
  bytes[0] = op;
  new DataView(bytes.buffer).setUint32(1, address, true);
  return bytes;
}
const request = (request, value = 0) => ({
  requestType: 'class', recipient: 'interface', request, value, index: 0,
});
async function out(d, command, value, bytes = new Uint8Array()) {
  const result = await d.controlTransferOut(request(command, value), bytes);
  if (result.status !== 'ok' || result.bytesWritten !== bytes.length)
    throw Error('DFU USB 写入失败。');
}
async function poll(d) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const result = await d.controlTransferIn(request(3), 6);
    if (result.status !== 'ok' || result.data?.byteLength !== 6) throw Error('DFU 状态读取失败。');
    const v = result.data, state = v.getUint8(4), status = v.getUint8(0);
    if (status !== 0 || state === 10) throw Error('DFU 设备错误：' + status + ' / ' + state);
    if (state === 2 || state === 5) return;
    if (state !== 3 && state !== 4) throw Error('未知 DFU 状态：' + state);
    const delay = v.getUint8(1) | (v.getUint8(2) << 8) | (v.getUint8(3) << 16);
    if (Date.now() + delay >= deadline) throw Error('DFU 等待超时。');
    await sleep(Math.max(1, delay));
  }
  throw Error('DFU 等待超时。');
}
export async function openDfu(d) {
  validateDevice(d);
  await d.open();
  try {
    if (d.configuration?.configurationValue !== 1) await d.selectConfiguration(1);
    const iface = d.configuration.interfaces.find(i => i.interfaceNumber === 0);
    if (!iface || iface.alternate.interfaceClass !== 0xfe ||
        iface.alternate.interfaceSubclass !== 1 || iface.alternate.interfaceProtocol !== 2)
      throw Error('未找到已确认的 DFU 接口。');
    await d.claimInterface(0);
  } catch (e) {
    await d.close().catch(() => {});
    throw e;
  }
}
export async function flashFirmware(d, bytes, progress = () => {}) {
  validateDevice(d);
  await validateFirmware(bytes);
  if (!d.opened || !d.configuration?.interfaces.find(i => i.interfaceNumber === 0)?.claimed)
    throw Error('DFU 接口未连接。');
  await poll(d);
  // Follow the vendor's recorded 2.0.0 sequence exactly.
  for (let offset = 0; offset < bytes.length; offset += pageSize) {
    await out(d, 1, 0, addressCommand(0x41, base + offset));
    await poll(d);
    progress('擦除', offset + pageSize, bytes.length, 0.5 * (offset + pageSize) / bytes.length);
  }
  for (let offset = 0; offset < bytes.length; offset += blockSize) {
    await out(d, 1, 0, addressCommand(0x21, base + offset));
    await poll(d);
    await out(d, 1, 2, bytes.subarray(offset, offset + blockSize));
    await poll(d);
    progress('写入', offset + blockSize, bytes.length, 0.5 + 0.5 * (offset + blockSize) / bytes.length);
  }
  // Vendor ends with ABORT, not standard DFU manifestation.
  await out(d, 6, 0);
}
export function setupFirmware({ operation, isBusy }) {
  const byId = id => document.getElementById(id);
  const choose = byId('dfu-connect'), flash = byId('dfu-flash'), state = byId('dfu-status');
  const progress = byId('dfu-progress'), info = byId('dfu-info');
  let device, flashing = false;
  function render() {
    choose.disabled = isBusy() || !navigator.usb;
    flash.disabled = isBusy() || !device?.opened;
    choose.textContent = device?.opened ? '断开 DFU' : '连接 DFU';
    info.textContent = device ? 'Bootloader ' + bootVersion(device) + ' · ' + (device.serialNumber || '—') : '未连接';
  }
  if (!navigator.usb) state.textContent = '请使用桌面 Chrome / Edge，通过 HTTPS 或 localhost 打开。';
  choose.onclick = () => {
    if (isBusy()) return;
    operation(async () => {
      try {
        if (device?.opened) {
          await device.close();
          device = undefined;
          state.textContent = '已断开 DFU。';
          return;
        }
        // Request must occur directly from the user-initiated click.
        const selected = await navigator.usb.requestDevice({ filters: [dfuFilter] });
        info.textContent = 'Bootloader ' + bootVersion(selected) + ' · ' + (selected.serialNumber || '—');
        await openDfu(selected);
        device = selected;
        progress.value = 0;
        state.textContent = 'DFU 已连接，可以刷入仓库中的原厂固件。';
      } catch (e) {
        state.textContent = '连接失败：' + e.message;
      }
    });
  };
  flash.onclick = () => {
    if (isBusy() || !device?.opened) return;
    if (!confirm('将擦除并重写 TU40M 应用固件。请先备份配置，保持 USB 供电，确认设备型号正确。继续？')) return;
    operation(async () => {
      const selected = device;
      flashing = true;
      const preventClose = e => { e.preventDefault(); e.returnValue = ''; };
      window.addEventListener('beforeunload', preventClose);
      try {
        progress.value = 0;
        state.textContent = '正在下载并校验原厂固件…';
        const response = await fetch(firmware.url);
        if (!response.ok) throw Error('固件下载失败：' + response.status);
        const bytes = new Uint8Array(await response.arrayBuffer());
        await flashFirmware(selected, bytes, (phase, done, total, fraction) => {
          progress.value = fraction;
          state.textContent = phase + '：' + done + ' / ' + total + ' 字节，请勿断电。';
        });
        state.textContent = '固件传输完成。请重新插拔键盘，再连接并读取固件版本确认。';
      } catch (e) {
        state.textContent = '刷机未完成：' + e.message + '。请保持供电，重新进入 DFU 后检查，不要反复盲刷。';
      } finally {
        flashing = false;
        window.removeEventListener('beforeunload', preventClose);
        if (selected.opened) await selected.close().catch(() => {});
        device = undefined;
      }
    });
  };
  navigator.usb?.addEventListener('disconnect', event => {
    if (event.device !== device) return;
    device = undefined;
    state.textContent = flashing ? '刷机期间 DFU 断开，正在等待传输结果。' : 'DFU 已断开。';
    render();
  });
  render();
  return { render };
}
