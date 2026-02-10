# Director Converter

A web-based viewer and player for **Macromedia/Adobe Director** movies. Open, inspect, and play Director files (`.dir`, `.dxr`, `.cst`) in the browser without the original Director application.

---

## Features

- **Load Director files** — Open `.dir`, `.dxr`, or `.cst` via file picker or drag-and-drop
- **Playback** — Play, pause, stop, step frame-by-frame, and seek to any frame
- **Stage view** — Renders the movie on a canvas at the original stage dimensions
- **Cast browser** — Browse all cast members; click one to preview it
- **Inspector** — View properties of the selected cast member
- **Score view** — See the frame list and jump to a frame by clicking
- **Loop** — Toggle looping for continuous playback

---

## Supported Formats

| Extension | Description        |
|-----------|--------------------|
| `.dir`    | Director movie     |
| `.dxr`    | Protected movie    |
| `.cst`    | Cast library       |

The app parses the **RIFX** container format (Director’s chunk-based file structure) and supports codecs **MV93** (Director 5), **MC95**, and **MV95** (Director 6–7). Macromedia Director 5–7 files are supported.

---

## Prerequisites

- **Node.js** (v18 or later recommended)
- **npm** (comes with Node.js)

---

## How to Run

### 1. Install dependencies

From the project root:

```bash
npm install
```

### 2. Start the development server

```bash
npm run dev
```

Vite will start a local server (usually at `http://localhost:5173`). Open that URL in your browser. You can now drag-and-drop a Director file or use **Open** to select one.

### 3. Other commands

| Command            | Description                                      |
|--------------------|--------------------------------------------------|
| `npm run dev`      | Start dev server with hot reload                 |
| `npm run build`    | Type-check and build for production (`dist/`)    |
| `npm run preview`  | Serve the production build locally              |

After `npm run build`, run `npm run preview` to test the built app before deploying.

---

## How the App Works

### Overview

When you load a Director file, the app:

1. **Parses** the binary file into a structured representation (score, cast, config, resources).
2. **Decodes** cast media (bitmaps, text, sound, shapes) and caches it on the `Movie` object.
3. **Builds** a `Movie` and a `Stage` (canvas), then a `ScoreEngine` to drive playback.
4. **Renders** the current frame to the stage and updates the UI (frame counter, cast list, inspector).

Playback is driven by the score: the engine advances the frame index, looks up sprites in the score for that frame, resolves cast members, and draws them to the stage (with ink and blend). Sound is played via the Web Audio API.

### Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  UI (Preact)                                                     │
│  App → FileLoader, StageView, CastBrowser, Inspector, Controls,  │
│        ScoreView, CastPreview                                    │
└───────────────────────────────┬─────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│  parseDirectorFile(buffer)  →  ParsedMovie                       │
│  Movie(parsed, buffer)      →  decoded media, stage size, etc.   │
│  Stage(width, height)       →  canvas for rendering              │
│  ScoreEngine(movie, stage)  →  play / pause / seek / renderFrame │
└───────────────────────────────┬─────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│  Parsers (RIFX → mmap, KEY*, config, cast, score)               │
│  Media decoders (BITD, STXT, Snd, palette)                      │
│  Engine (Stage drawing, Ink, AudioManager)                      │
└─────────────────────────────────────────────────────────────────┘
```

### Parsing pipeline

1. **RIFX parser** (`parser/rifx-parser.ts`)  
   Reads the file magic (`RIFX` or `XFIR`) to set endianness, then the codec (e.g. MV93/MC95/MV95). It then:
   - Reads **imap** to get the offset to **mmap**.
   - Parses **mmap** to get the resource table (chunk tags, offsets, sizes).
   - Finds and parses **KEY*** (key table), **DRCF** or **VWCF** (config), **CASt** (cast), and **VWSC** (score).

2. **Config** — Stage rectangle, background color, default palette, tempo, etc.

3. **Score** — List of frames; each frame has channels (sprites). Each sprite references a cast member and has location, ink, blend, and other playback data.

4. **Cast** — List of cast members. Each has type (bitmap, text, sound, shape, etc.), name, and type-specific data (e.g. bitmap dimensions, text content).

### Media decoding

- **Bitmaps** — BITD chunks decoded to `ImageData`; palette indices converted to RGBA via the movie’s palette.
- **Text** — STXT chunks decoded to plain text (and optional styled HTML).
- **Sound** — Snd resources decoded to PCM and played via `AudioManager` and the Web Audio API.
- **Shapes** — Simple shapes drawn from type and rect (e.g. rectangles).

The `Movie` class holds caches of decoded bitmaps, text, and audio so each cast member is decoded once.

### Playback (ScoreEngine)

- **play()** — Sets state to “playing”, resumes audio, and starts a requestAnimationFrame loop that advances the frame index by tempo and calls `renderFrame()`.
- **pause()** / **stop()** — Stops the loop; `stop()` also resets to frame 0.
- **stepForward()** / **stepBackward()** — Move one frame and render.
- **goToFrame(n)** — Seek to frame `n` and render.
- **renderFrame()** — Clears the stage, iterates the current frame’s channels, resolves each sprite to a cast member, and draws it to the stage (with ink and blend). Triggers sound for sound sprites that start on this frame.

The stage is a single canvas; drawing uses the 2D context and the ink module for blend modes (e.g. copy, matte, background transparent).

### UI flow

- **FileLoader** — Accepts a file (drag or file input), reads it as `ArrayBuffer`, and calls `onFileLoaded(buffer, filename)`.
- **App** — Calls `parseDirectorFile(buffer)`, constructs `Movie`, `Stage`, and `ScoreEngine`, then passes data and callbacks to the rest of the UI.
- **StageView** — Renders the `Stage`’s canvas (the main playback view).
- **CastPreview** — Shown when a cast member is selected; displays that member’s content (e.g. image or text).
- **CastBrowser** — List of cast members; selection updates `selectedCastIndex` and the Inspector/CastPreview.
- **Inspector** — Shows properties of the selected cast member.
- **ScoreView** — Frame list; clicking a frame seeks playback to that frame.
- **Controls** — Play, pause, stop, step, seek slider, and loop toggle; state comes from the ScoreEngine callbacks.

---

## Project Structure

```
src/
├── main.tsx              # Entry point; mounts App
├── index.css             # Global styles
├── ui/                   # Preact components
│   ├── app.tsx           # Root layout, state, file loading, engine wiring
│   ├── file-loader.tsx   # Drag-and-drop / file picker
│   ├── stage-view.tsx    # Renders the Stage canvas
│   ├── cast-browser.tsx  # Cast member list
│   ├── cast-preview.tsx  # Single cast member preview
│   ├── inspector.tsx    # Selected cast member properties
│   ├── score-view.tsx   # Frame list and seek
│   └── controls.tsx     # Playback controls
├── parser/               # Binary parsing
│   ├── binary-reader.ts  # Little/big-endian reader
│   ├── rifx-parser.ts    # Top-level Director file parser
│   ├── mmap-parser.ts    # Resource map
│   ├── key-parser.ts     # Key table
│   ├── config-parser.ts  # Movie config (VWCF/DRCF)
│   ├── cast-parser.ts    # Cast members (CASt)
│   └── score-parser.ts   # Score (VWSC)
├── engine/               # Playback and rendering
│   ├── movie.ts         # Parsed movie + decoded media cache
│   ├── stage.ts         # Canvas and draw operations
│   ├── score.ts         # ScoreEngine (playback loop, renderFrame)
│   ├── ink.ts           # Ink/blend modes
│   └── audio-manager.ts  # Web Audio playback
├── media/                # Media decoders
│   ├── bitd-decoder.ts  # Bitmap (BITD)
│   ├── stxt-decoder.ts  # Text (STXT)
│   ├── sound-decoder.ts # Sound (Snd)
│   └── palette.ts       # Palette index → RGBA
├── types/                # TypeScript types
│   ├── cast.ts          # Cast member types
│   ├── score.ts         # Score, frame, sprite types
│   └── common.ts        # Shared types (rect, point, enums)
└── utils/
    └── fourcc.ts        # FourCC helpers
```

---

## Tech Stack

- **Preact** — UI components and state
- **TypeScript** — Typing across parsers, engine, and UI
- **Vite** — Dev server, build, and preview

---

## Browser Support

Use a modern browser that supports:

- ES modules
- `Canvas 2D` and `OffscreenCanvas`
- Web Audio API (for sound)
- File API and drag-and-drop

Chrome, Firefox, Safari, and Edge (current versions) are typically sufficient.
