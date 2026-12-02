# Web UI redesign

## Model

- Layout is the static hardware description (positions and sizes in U, matrix row/column, optional verified LED and encoder mappings).
- Profile is one of the four device banks; Layer is one of four layers inside each bank. Device layout ID is detected with command 0x27. Selecting a type offline does not change the firmware's layout.
- RGB presets are separate from keymap profiles/layers unless the device protocol establishes a relationship.

## UI

One persistent keyboard card renders a Layout JSON via a Preact/HTM Keyboard and Keycap component. Navigation switches Keymap and RGB, preserving the selected matrix position. The lower card shows the relevant configuration. Keymap should ultimately show Shift and normal legends on each key; the original 16-bit TU keycode is currently displayed with its matrix coordinate because Shift encoding and keycode labels have not been verified. Do not offer independent Shift edits without evidence. RGB shows the local draft's zone/color; never represents it as a device readback.

The public react and CSS entry points are used without a build step. This first phase retains existing DOM controller functions for the configuration fields and device operations; the keyboard is componentized. Further extracting toolbar and editor panel components is possible without changing the protocol.

## Layout files

`layouts/matrix.json` is explicitly an electrical-matrix fallback, NOT General42 physical geometry. All 48 matrix indices remain editable, including potentially unused positions, and rotary editing is retained separately. No physical layout or LED mapping is guessed. When verified geometry is available, add one JSON per physical layout, with keys containing matrix [row,column], x,y,w,h, label, and optional hardware indices. Use the existing matrix index for protocol addressing; do not use visual ordering.

## Safety and verification

Keep protocol.mjs and rgb.mjs unchanged. Preserve profile backup, restore, confirmation, readback verification, RGB send and indicator readback. RGB drafts are not device readbacks. Test connected device behavior and real physical layouts before treating this phase as complete.

General42's 42 active matrix positions are now established by the two matching [profile export samples](../examples/README.md). `layouts/general42.json` is a matrix-only mask with placeholder geometry. The UI selects it for General42 and hides the six inactive cells in both Keymap and RGB modes; other layouts use the 48-cell fallback. All 216 keycode words and 48 RGB assignment slots retain their original protocol indices and sizes. Physical dimensions, encoder placement, and LED mapping remain unverified.
