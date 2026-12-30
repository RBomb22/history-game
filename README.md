# ⏳ Chronicle — History & Inventions Timeline Game

A zero-dependency web card game featuring **1,000 curated historic events and inventions** spanning **2000 BC to 2026**.

## How to Play

1. You start with **1 revealed event card** in your pack showing its date.
2. Each turn, a new **mystery card** (`? ? ? ?`) is drawn from the 1,000-card deck.
3. Decide whether it happened **before**, **after**, or **in between** the cards currently in your pack:
   - **Click** any `+ Before / Between / After` slot on your timeline
   - **Drag & drop** the mystery card onto a slot
   - **Keyboard**: use `←` / `→` to highlight a slot and `Enter` to place
4. **Get it right**: The year is revealed, the card joins your chronological pack, and your score increases. *(Same-year ties placed adjacent to a matching card count as correct.)*
5. **Get it wrong**: The game highlights where the card actually belonged, reveals its year, and shows your final score, personal best, and full timeline recap.

## Features

- **1,000 Events & Inventions (2000 BC – 2026)** — 474 inventions and 526 major historic events across five historical eras, with non-spoiler summaries.
- **Deck Modes** — Play with **All 1,000 Cards**, **Inventions Only**, or **Historic Events Only**.
- **Searchable 1,000-Card Archive** — Browse, search, and filter the complete dataset by keyword, type, or era directly in-app.
- **Personal Best Tracking** — Saved locally per deck mode in `localStorage`.
- **Synthesized Sound Effects** — Lightweight Web Audio chimes with a mute toggle (no external audio assets).
- **Zero Build Step** — Pure HTML, CSS, and vanilla JavaScript.

## Running Locally

- **Direct open**: Double-click `index.html` to play in any modern browser.
- **Local server (Windows PowerShell)**:
  ```powershell
  powershell -ExecutionPolicy Bypass -File serve.ps1
  ```
  Then open `http://localhost:8090/`.

## Deploying to GitHub Pages

This repository includes a ready-to-use GitHub Actions workflow (`.github/workflows/pages.yml`) and `.nojekyll`:

1. Push this folder as a new repository on GitHub (default branch `main`).
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Your live playable game will deploy automatically on every push to `main`.

## Project Structure

```text
history-game/
├── index.html                   # Main game page & modals
├── styles.css                   # Responsive archival card UI
├── game.js                      # Core game engine & archive viewer
├── serve.ps1                    # Optional local PowerShell dev server
├── build_dataset.ps1            # Merges & validates era1–era5 into 1,000 cards
├── EVENTS_1000.md               # Markdown reference table of all 1,000 cards
├── data/
│   ├── era1.json                # 2000 BC – 499 AD
│   ├── era2.json                # 500 – 1699
│   ├── era3.json                # 1700 – 1899
│   ├── era4.json                # 1900 – 1979
│   ├── era5.json                # 1980 – 2026
│   ├── events.json              # Merged 1,000-card JSON dataset
│   └── events.js                # Browser-ready JS bundle (window.HISTORY_EVENTS)
├── .github/workflows/pages.yml  # Auto-deploy to GitHub Pages
├── .nojekyll                    # Serve static files directly on GitHub Pages
├── .gitignore
└── LICENSE
```

## Rebuilding the Dataset

If you edit any of the `data/era*.json` files, regenerate `data/events.json`, `data/events.js`, and `EVENTS_1000.md` with:

```powershell
powershell -ExecutionPolicy Bypass -File build_dataset.ps1
```

## License

[MIT](LICENSE)
