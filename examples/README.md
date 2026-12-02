# TU40M Profile export samples

Both samples describe the same General42 keymap, with four layers and two rotary encoders. They are configuration exports, not complete physical Layout definitions. Original bytes are preserved.

- [TU40M-bank1.json](TU40M-bank1.json): this project's flat backup, 216 unsigned 16-bit keycodes.
- [TU40M_General42_kmap1.json](TU40M_General42_kmap1.json): TuStation-style export, 42 key records with four layer codes each, plus six encoder action records with four codes each.

## Conversion

The flat array uses layer-major ordering. For key record `{row,col,code}`, set `codes[layer*48 + row*12 + col] = code[layer]`. For encoder record `{idx,lmr,code}`, set `codes[192 + layer*6 + idx*3 + lmr] = code[layer]`. Here lmr 0/1/2 corresponds to left/press/right per the existing editor convention. For these samples the six unlisted matrix cells are zero on every layer. This is a sample observation, not proof that all omitted fields from arbitrary exports should be overwritten with zero. All 216 values match exactly, including the encoder ordering. The binary representation is 432 bytes (16-bit little-endian).

## General42 matrix

Rows 0–3 have 12, 11, 11, 8 active positions. Unlisted positions (zero based): (1,10), (2,1), (3,3), (3,5), (3,6), (3,8).

```
XXXXXXXXXXXX
XXXXXXXXXX.X
X.XXXXXXXXXX
XXX.X..X.XXX
```

[General42 layout](../layouts/general42.json) preserves the confirmed matrix indices and uses physical geometry estimated from an owner-supplied photograph. The UI uses it in both Keymap and RGB modes; visual order never changes the protocol index. Physical dimensions and matrix-to-physical order have not been confirmed on hardware. The exports contain no physical X/Y geometry, widths/heights, encoder placement, LED mapping, or separate Shift codes. Do not infer these from layer codes or assume a matrix index is a verified physical LED index. The raw backup is still the format accepted by the current restore UI; direct TuStation export import has not been implemented.
