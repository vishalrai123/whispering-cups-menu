# Whispering Cups — In-House Cafe Menu

Interactive digital menu dashboard for **Whispering Cups**, Kasba, Kolkata (*"Sip Slow. Feel the Vintage Glow."*). Built with plain HTML, CSS, and ES modules — zero framework, zero build step.

## Live Demo

https://vishalrai123.github.io/whispering-cups-menu/

## What's Inside

- **62 handcrafted dishes & pours across 10 chapters** — Hot Cups, Mocktails & More, Desserts, Salads, 9" Pizzas, Pasta & Spaghetti, Sandwiches, Burgers, Mexican Bites, and Entrée Small Bites — transcribed from the printed in-house menu.
- **Rich culinary & aromatic descriptions** with tasting notes and pairing suggestions from the cafe menu.
- **Interactive menu dashboard:** live search, dietary filters (`All`, `Veg`, `Non-Veg`, `Pours & Sweets`), sorting, editorial card & classic ledger views, and animated category chapter navigation.
- **Dish tasting modal:** tap any item to explore full notes, suggested pairing, and Veg/Non-Veg or flavour variants.
- **Table Tray drawer:** build a shortlist with live INR subtotal and copy a clean order summary for the counter (saved locally in `localStorage`).
- **Original brand identity:** uses the Whispering Cups emblem, vintage forest-green and parchment palette, subtle steam-wisp ambient motion, and full `prefers-reduced-motion` support.

## Local Preview

Since this project uses ES modules (`<script type="module">`), serve the folder with any static HTTP server:

```bash
npx serve .
# or
python -m http.server 8080
```

## Notes

- All prices are listed in Indian Rupees (₹). Packaged Mineral Water is billed at MRP.
- Menu data lives in `menu-data.js` for easy price or seasonal updates.
- Static hobby showcase — deployed via GitHub Pages.
