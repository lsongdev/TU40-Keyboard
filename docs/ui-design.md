# Web UI redesign

## Model

- Layout is the static hardware description (positions and sizes in U, matrix row/column, optional verified LED and encoder mappings).
- Profile is one of the four device banks; Layer is one of four layers inside each bank. Device layout ID is detected with command 0x27. Selecting a type offline does not change the firmware's layout.
- RGB presets are separate from keymap profiles/layers unless the device protocol establishes a relationship.

## UI

One persistent keyboard card renders a Layout JSON via a Preact/HTM Keyboard and Keycap component. Navigation switches Keymap and RGB, preserving the selected matrix position. The lower card shows the relevant configuration. Keymap should ultimately show Shift and normal legends on each key; common USB HID usages matching the sample profile are displayed as readable legends via keycodes.mjs. US-layout shifted punctuation is a display-only hint, not a separate mapping; unknown TU-specific codes remain hexadecimal. Matrix coordinates and any known physical legends are available in the native hover tooltip and accessible name, not on the keycap. The selected coordinate remains visible in the lower editor. Do not offer independent Shift edits without evidence. RGB shows the local draft's zone/color; never represents it as a device readback.

Main navigation (Keymap/RGB/Tester) sits in the header next to Connect. Layout is a global expanded button row. Profile and Layer share a horizontal flex row inside the Keymap card, aligned to opposite edges with wrapping on narrow screens; switching mode hides the entire card because RGB presets are independent. Layout locks on device connection. The public react and CSS entry points are used without a build step. This first phase retains existing DOM controller functions for the configuration fields and device operations; the keyboard is componentized. Further extracting toolbar and editor panel components is possible without changing the protocol.

## Layout files

`layouts/matrix.json` is explicitly an electrical-matrix fallback, NOT General42 physical geometry. All 48 matrix indices remain editable, including potentially unused positions, and rotary editing is retained separately. General42 geometry is estimated from an owner-supplied photograph and marked unverified; LED mapping is not inferred. When verified geometry is available, add one JSON per physical layout, with keys containing matrix [row,column], x,y,w,h, label, and optional hardware indices. Use the existing matrix index for protocol addressing; do not use visual ordering.

## Safety and verification

Keep protocol.mjs and rgb.mjs unchanged. Preserve profile backup, restore, confirmation, readback verification, RGB send and indicator readback. RGB drafts are not device readbacks. Test connected device behavior and real physical layouts before treating this phase as complete.

General42's 42 active matrix positions are now established by the two matching [profile export samples](../examples/README.md). `layouts/general42.json` describes a 12U × 4U physical arrangement estimated from the owner's photograph. The UI uses it in both Keymap and RGB modes; other layouts use the 48-cell fallback. All 216 keycode words and 48 RGB assignment slots retain their original protocol indices and sizes. Row widths in U, left to right: 12 × 1; 1.25 + 9 × 1 + 1.75; 1.75 + 9 × 1 + 1.25; 1.25 + 1 + 1.25 + 2.25 + 2.75 + 1.25 + 1 + 1.25. Each row sums to 12U. Physical legends are descriptive only, not keycodes. Matrix-to-physical order is inferred from the exports and photograph; precise dimensions, encoder placement, and LED mapping remain unverified.

## Key assignment palette

The keyboard card contains only the keyboard canvas. Keymap offers a categorized palette (basic, modifiers, navigation/function, layer, connection, backlight and underglow). Category navigation uses text tabs with an active underline, distinct from the numeric profile/layer selectors and assignable key buttons. Clicking a function edits the selected matrix position in the current layer of the local draft; the Profile row includes compact import, export and save buttons; save explicitly writes the selected profile with confirmation and readback. Connection and profile changes read the corresponding bank automatically. Raw hexadecimal editing and rotary editing remain available under details.

Owner-confirmed TU codes: 0x0003 transparent/pass-through; 0x00AF momentary Layer 2; 0x00B0 momentary Layer 3; 0x00BA–0x00BC Bluetooth 1–3; 0x00BD–0x00BF wired 1–3. Backlight brightness down / previous / toggle / next / brightness up are 0x008B / 0x0089 / 0x0087 / 0x0088 / 0x008A. Underglow equivalents are 0x00C5 / 0x00C3 / 0x00C1 / 0x00C2 / 0x00C4. No QMK numeric encodings are substituted. Other unknown usages remain hexadecimal. The exact transparent-layer resolution algorithm is not inferred.

## System keyboard tester

Tester shares the keyboard canvas but listens to browser KeyboardEvent code/key/location only. No WebHID connection or write is required. A focusable capture area receives events; Tab remains available for focus navigation. Repeated keydown does not increment coverage; keyup releases the key; window blur/visibility loss releases all held keys. The log keeps the most recent 20 transitions in page memory; clear resets the session. General42 uses the first-layer mapping from the example profile as a reference (40 host-visible positions, two internal layer keys). Unknown layouts have no reference mapping; events remain visible without claiming a physical match. Remapping, firmware layer changes, OS interception and other keyboards can affect received events; this is not physical matrix testing and cannot distinguish devices. No protocol or RGB changes.

The page uses an 840px maximum outer width and the keyboard card uses uniform 16px padding. The keyboard fills the available width at its layout aspect ratio; below the minimum readable key size it scrolls horizontally rather than distorting the geometry. All three modes share this sizing.

## RGB settings layout

RGB uses text tabs for backlight/underglow, a separate backlight scope row for preset, edited zone and selected key assignment, and a responsive aligned parameter grid. Write actions and status share a footer. Indicator settings retain a separate card with read in the header, parameter grid and write in the footer. Original control IDs, options, hidden-field rules and protocol behavior are preserved; target tabs delegate to the existing target selector handler. Device effects and indicator readback are not changed.
