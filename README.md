# Mockup Studio

A premium, fully client-side web app for placing website screenshots inside realistic device mockups (laptop, desktop monitor, smartphone, tablet), customizing the scene, and exporting high-quality PNG/JPG images.

## How to run

No build step and no server needed — it's pure HTML, CSS and vanilla JavaScript.

1. Unzip this folder.
2. Open `index.html` directly in any modern browser (Chrome, Firefox, Edge, Safari).

Optionally, you can serve it with any static server, e.g.:

```bash
npx serve .
# or
python3 -m http.server 8080
```

## Features

- Drag & drop or click-to-browse image upload.
- 4 device frames: Laptop, Desktop monitor, Smartphone, Tablet — all drawn procedurally on `<canvas>`, so there are no external image assets to manage.
- 5 frame colors (Space Gray, Silver, Midnight, Gold, Slate).
- Background: solid colors, gradients (with adjustable angle), and patterns (dots, grid, diagonal lines, waves).
- Image transform: scale, horizontal/vertical position, and fill mode (cover / contain / top-aligned).
- Effects: corner radius, drop-shadow intensity, scene padding, and an optional reflection.
- Live preview — everything updates instantly on the canvas.
- Export as PNG or JPG (with quality slider) at 1x, 1.5x or 2x resolution.
- Light and dark themes (persisted in `localStorage`).
- Fully responsive layout for desktop, tablet and mobile.

## Project structure

```
mockup-studio/
├── index.html    – markup & layout
├── styles.css    – theming, layout and component styles
├── app.js        – canvas rendering engine + UI wiring
└── README.md
```

## Notes

- All device frames and background patterns are generated with the Canvas 2D API at runtime — nothing is hard-coded as a bitmap, so exports stay crisp at any resolution.
- Export re-renders the scene on an off-screen canvas at the chosen resolution before producing the PNG/JPG, so the download quality is independent of your screen's zoom level.
