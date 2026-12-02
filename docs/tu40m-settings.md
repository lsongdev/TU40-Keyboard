# TU40M device settings

The Settings tab groups device-wide controls rather than per-profile key mappings.

## Protocol status

| Setting | Intended control | Status |
| --- | --- | --- |
| Key rollover | 6KRO / NKRO | Read/write command and values unverified |
| Sleep timeout | Seconds | Read/write command, units and allowed range unverified |
| Wake mode | Esc / any key | Read/write command and values unverified |
| USB device name and VID/PID | Read-only | WebHID device properties |
| Physical layout | Read-only | Existing command 0x27 |
| Firmware version and serial number | Read-only | Runtime read commands unverified |

The older TU40 v3 software [description](https://hanhanhan-kim.github.io/translating-the-TU40-v3-keyboard-software/) describes the three settings, but is not evidence of TU40M command bytes or supported values. The manufacturer Web UI asset could not be retrieved during this change. The new settings controls therefore remain disabled; no speculative HID commands are sent and no default values are shown as readback. Device information is cleared on disconnection.

To enable settings, inspect the current vendor settings component and its transport or capture requests and replies from the matching firmware. Verify current values using read-only requests first, then establish payload encoding, permissible ranges, restart requirements and write acknowledgement/readback before enabling writes.
