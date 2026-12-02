# Keyboard

An open-source project for keyboard firmware, hardware research, and web-based configuration.

The goal is to build a lightweight, extensible keyboard ecosystem around open standards, with customizable firmware, reusable keyboard layouts, and a browser-based configuration tool. Future work includes QMK-based firmware and VIA compatibility.

## Features

- **Keymap** — edit key assignments, layers, profiles, and rotary encoder mappings.
- **RGB** — configure per-key backlighting, lighting zones, underglow, and indicator LEDs.
- **Macro** — record and edit key sequences, combinations, and delays, then assign macros to keys.
- **Tester** — inspect keyboard events and visualize pressed and tested keys.
- **Settings** — read and configure rollover, sleep timeout and wake mode; view firmware version and device identity.
- **Backup** — import and export keymap profiles as JSON.

## Getting started

Serve the repository with a local HTTP server:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Open http://localhost:8765 in desktop Chrome or Edge. Connect your keyboard over USB and select **Connect** (连接键盘) to grant WebHID access. The configurator reads the device layout and initial keymap automatically.

Edits are made in a local draft until explicitly written to the keyboard. Export a backup before changing device settings. Keymap and macro writes are checked by reading back the stored data.

The keyboard tester works without a WebHID connection and can also be used with Bluetooth keyboards. It observes browser keyboard events rather than the device's physical switch matrix.

## Repository structure

| Path | Description |
| --- | --- |
| `index.html`, `app.mjs` | Web configurator |
| `keyboard.mjs`, `keyboard.css` | Keyboard rendering and interface styles |
| `layouts/` | Keyboard layout definitions |
| `protocol.mjs` | USB HID communication |
| `keycodes.mjs`, `rgb.mjs`, `macro.mjs` | Keycodes, lighting, and macro encoding |
| `macro-ui.mjs`, `tester.mjs` | Macro editor and keyboard tester |
| `firmware/` | Firmware resources |
| `docs/` | Technical documentation and protocol research |
| `examples/` | Sample device configurations |

## Device support

The current configurator implements the TuStation protocol for TU40M (USB product name TU42M Keyboard, VID/PID `5455:4267`). It supports four profiles, four layers per profile, 16 backlight presets, five lighting zones, and 32 macro slots with up to 120 actions each.

General42 has a photo-derived physical layout; other layouts currently use the electrical matrix view. Physical mapping and some lighting effects still need hardware validation. Backlight readback has not been confirmed, and the lighting preview represents local configuration rather than actual device state. Bluetooth pairing is not implemented. Settings includes an experimental WebUSB firmware updater for the bundled TU40M 3.4.8 image and Bootloader 2.0.0, gated on explicit USB model identification and SHA-256 validation. Browser flashing and automatic bootloader entry are not yet verified.

## Technical documentation

- [UI design](docs/ui-design.md)
- [Lighting protocol](docs/tu40m-lighting.md)
- [Macro protocol](docs/tu40m-macro.md)
- [Device settings protocol status](docs/tu40m-settings.md)
- [Firmware and DFU research](docs/tu40m-dfu.md)
- [Configuration examples](examples/README.md)

The TuStation transport uses HID report IDs 1 (host to device) and 2 (device to host), with 63-byte reports and up to 60 payload bytes per packet. The layout query is `0x27`; profile read commands are `01 15 16 17`, responses are `40 41 42 43`, and write commands are `03 18 19 1A` (hexadecimal). Each profile contains 216 little-endian 16-bit keycodes: four 4 × 12 matrix layers followed by four layers of two three-action rotary encoders.

## Development

The configurator uses native JavaScript modules and WebHID. No build step is required.

Run the unit tests with:

```sh
node --test *.test.mjs
```

## License

Project source code is released under the [MIT License](LICENSE).
