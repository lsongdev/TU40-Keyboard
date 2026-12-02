# TU40M device settings

The Settings tab reads device-wide settings and identity data over the same WebHID transport as the keymap. Replies to reads use the corresponding request command.

| Setting | Read | Write | Payload |
| --- | --- | --- | --- |
| Key rollover | `0x07` | `0x06` | One byte. `0` is 6KRO and `1` is NKRO. |
| Sleep timeout | `0x14` | `0x13` | Unsigned 32-bit little-endian seconds. The vendor UI accepts 0–3600. |
| Wake mode | `0x2A` | `0x29` | One byte. `0` is Esc and `1` is any key. |
| Firmware version | `0x02` | — | First three bytes are major, minor and patch. |
| Serial number | `0x0A` | — | TU40M returns 14 bytes, displayed as uppercase hexadecimal. |

Read requests have no payload. The vendor page sends writes without waiting for a command-specific acknowledgement. This configurator reads the setting back after sending, retries if it sees the previous value and reports success only when the device returns the requested value. USB device name and VID/PID come from WebHID properties. Physical layout is queried with `0x27`.

Native USB reads on a TU42M reported 6KRO, a 40-second sleep timeout, Esc wake, firmware 3.4.8 and a 14-byte serial number. Read formats were verified on hardware. Settings writes through the browser have not been tested on hardware.

[Vendor Settings component](https://wiki.tustation.cn:313/assets/SettingsPanel-Bw7Cl88Q.js)
