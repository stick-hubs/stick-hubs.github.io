# BluePixel source code

BluePixel is made by Stick Hubs. It is based on **TurboWarp** (https://turbowarp.org), which is a modified
version of Scratch 3. TurboWarp is licensed under the GNU General Public License v3, so BluePixel is too.
The full licence is in `LICENSE.txt`.

BluePixel is not affiliated with Scratch, the Scratch Team, the Scratch Foundation or TurboWarp.

## How to build it

1. Get TurboWarp's editor source at commit `7738389`:
   `git clone https://github.com/TurboWarp/scratch-gui && cd scratch-gui && git checkout 7738389`
2. Apply the BluePixel changes: `git apply stick-lab-gui.patch`
3. `npm ci --ignore-scripts`, then `node scripts/sl-patch-scratch-blocks.cjs` (classic block shapes),
   then `NODE_ENV=production npx webpack`. The editor ends up in `build/`.

## Desktop apps

- `desktop/`: the Electron app (`main.js`, `package.json`). Put the built editor in `desktop/gui/`,
  then run `npx electron-builder --win dir` or `npx electron-builder --mac zip`.
- `installer/stick_lab.nsi`: the Windows installer script, built with
  `makensis -DAPP_DIR=<win-unpacked folder> -DOUT_FILE=stick_lab.exe stick_lab.nsi`.

## The .sl file format

A `.sl` file is a Scratch 3 project (`.sb3` zip) with the 8-byte header `STICKLAB`, a version byte (1),
and then the zip data scrambled with a 16-byte XOR key. See `src/lib/sl-format.js` in the patch.
BluePixel also still opens `.sb3`, `.sb2` and `.sb` files.

## Text coding

The Script tab has a Blocks/Text switch. Text coding turns a sprite's scripts into text and back
(`src/lib/sl-text-code/`). Unchanged scripts keep their blocks; scripts that can't be written as
text are shown as `locked_script("id")` lines and are kept as they are.


BluePixel 1.4 also uses Matter.js 0.20.0 (MIT License, by Liam Brummitt) for the Physics blocks: `npm install matter-js@0.20.0`.

## Helvetic Script 2 and .bpx files

New projects use Helvetic Script 2 and save as `.bpx` files (format byte 3, same scrambled zip as `.sl2`).
Old `.sl2`, `.sl` and `.sb3` projects that have code keep Helvetic Script 1 until you press
**Upgrade to Helvetic Script 2** in the Code area (`src/lib/sl-language.js`, `run32/run32.js` `upgrade()`).
