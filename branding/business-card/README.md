# Business card

85 × 55 mm, one side (see [`branding/README.md`](../README.md)).

## Edit

Open `card.html` in a text editor:
- **Text** (name, email, website, Instagram): the lines marked `EDIT` near the end of the file. Keep the `<svg>…</svg>` icon in front of each contact line.
- **Colours**: the variables at the top of `<style>` (`:root`).

Double-click `card.html` to preview it in the browser. The dashed line is where the card is cut. The lighter band outside it is the 3 mm bleed, printed and then cut off: keep text inside the dashed line.

## Export

Double-click **`export-business-card.bat`** in the main folder. It writes to `export/`:

| File | Use |
|---|---|
| `card.png` | The card, without bleed, 2550 × 1650 px (about 760 dpi at 85 × 55 mm). |

Needs Edge, Chrome or Brave installed. `export/` is rebuilt on every run and is not versioned.

## Files used

- Fonts: `website/assets/fonts/`
- Glaze photo: `glaze.png` (this folder), shown in its original colours: no tint, filter or overlay
