# Third-Party Notices

This project adapts UI patterns and includes open-source software under the following licenses. No external runtime assets, gallery demos, or remote fonts are loaded at runtime.

## Fragma UI (Adapted Components)

- **Source:** https://github.com/minh-kendo25/Fragma-UI
- **Reference commit:** `f13d59fa2b97dec2d01085c5b13b59404b5c4be0`
- **License:** MIT License
- **Copyright:** `Copyright (c) 2026 Fragma UI contributors`
- **Scope:** Adapted component structure, Soft Glass / Liquid Glass CSS layering, spring timing tokens, and keyboard interaction patterns for `LucentHeader`, `LiquidDock` (`LiquidTabs` / `CameraDock`), `StudioShell`, and `BareArc` in `packages/ui-fragma/`. Demo photos, global gallery CSS, and WebGL/canvas runtime injection helpers are excluded.

## Core Libraries & Fonts

| Package | License | Purpose |
| --- | --- | --- |
| `react` / `react-dom` | MIT License | UI rendering framework |
| `lucide-react` | ISC License (and MIT for Feather icons) | Local UI iconography |
| `@fontsource/be-vietnam-pro` | SIL Open Font License 1.1 (OFL-1.1) | Locally bundled Vietnamese-capable typeface (`400`, `500`, `600`, `700`) |
| `html5-qrcode` | Apache License 2.0 | Low-level camera and image QR decoding |
| `qrcode.react` | ISC License | Offline QR code generation for device transfer |

Full license texts are distributed inside each installed package under `node_modules/`.
