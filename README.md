# Color by Math

A zero-dependency, kid-friendly stained-glass math coloring game built with vanilla HTML, CSS, and SVG/JavaScript.

## Features

- **3 Stained-Glass Pictures**: **Autumn Turkey** (41 spaces), **Garden Butterfly** (29 spaces), and **Space Rocket** (26 spaces) with textured crayon fills.
- **5 Math Practice Modes**:
  - **Classic Worksheet** (addition facts 2–18 on Autumn Turkey)
  - **Fresh Addition** (randomized single-digit addition facts)
  - **Subtraction** (take-away facts matching the color key)
  - **Mixed + & −** (addition and subtraction combined)
  - **Multiplication** (single-digit times tables with a dedicated color key)
- **Two Play Styles**:
  - **Solve & Color** *(default)*: Click a space, solve the problem using your keyboard or the on-screen number pad, then match the answer to the right crayon in the Color Key.
  - **Quick Color**: Pick a crayon first, then tap every space whose math answer matches that crayon.
- **Helpful Extras**: Visual 5-grouped dot-counting hints (`Need a hint?`), **Hide Math / Show Math** toggle, synthesized Web Audio sound effects (no external audio files), **Save Art** PNG export, print-friendly worksheet layout, and automatic `localStorage` progress saving.

## How to Play

1. Optionally type your name in the **Name:** field at the top.
2. In **Solve & Color**, tap any uncolored space on the picture to open its equation, enter the answer, and click **Check ✓** (or press **Enter**).
3. Find your answer in the **Color Key** at the bottom and tap the matching crayon to color the space.
4. Click **Pictures & Math** anytime to switch pictures or math modes, or switch to **Quick Color** for one-tap mental math coloring.

## Getting Started

No build step, package manager, or installation is required.

### Option 1: Open Directly in a Browser

Double-click `index.html` (or open it in Chrome, Safari, Firefox, or Edge).

### Option 2: Run a Local Server (macOS / Linux)

```bash
./start.sh
```

Then open [http://localhost:8086](http://localhost:8086). To use a different port:

```bash
PORT=3000 ./start.sh
```

### Option 3: Run with Python (Windows / macOS / Linux)

```bash
python3 -m http.server 8086
```

*(On Windows, use `python -m http.server 8086` if `python3` is not aliased.)* Then open [http://localhost:8086](http://localhost:8086).

### GitHub Pages

All asset paths are relative (`./styles.css`, `./js/...`), so you can also host this repository directly on GitHub Pages with no configuration.

## Project Structure

```text
color-by-math/
├── index.html          # Main worksheet UI and modals
├── styles.css          # Craft-paper theme, responsive layout, print styles
├── start.sh            # Local Python HTTP server launcher
└── js/
    ├── palette.js      # Crayon colors and number-key buckets
    ├── mathEngine.js   # Math problem generation and evaluation
    ├── pictures.js     # Watertight stained-glass SVG geometry
    ├── sound.js        # Synthesized Web Audio sound effects
    └── app.js          # Game controller, hints, and PNG export
```
