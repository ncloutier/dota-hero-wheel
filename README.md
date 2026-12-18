# Hero Roulette — static edition

A browser-only Dota 2 hero wheel. There is no backend, Flask, HTMX, Node dependency, or build step. The app reads the two JSON data files and chooses heroes locally using the browser's secure random number generator.

## Try it locally

From the project directory, start any static file server. For example (works in Fish, Bash, and PowerShell):

```bash
python -m http.server 8000
```

Open http://localhost:8000. No virtual environment, pip packages, or Flask is required. Opening the HTML directly via a file URL is not supported because browsers restrict module and JSON loading from local files.

## Deploy for free

Commit the contents of this project to the root of a GitHub repository. In the repository settings, choose Pages, deploy from a branch, and select the main branch and root folder. There is no build command. The relative URLs work on a GitHub Pages project subpath. Any static hosting service will also work.

## Pools

- All heroes: the complete bundled roster.
- Random pools: sample 48, 24, or 12 unique heroes, with the option to shuffle.
- **highly regarded**: 10 lowest starting-intelligence heroes (ties broken by lower intelligence gain).
- **nicks puddle**: Pudge, Timbersaw, Techies, Necrophos, and Shadow Shaman.

Add or edit themed pools in `data/pools.json`. Each key is unique; each entry has a display title, description, and list of hero slugs. Find the valid slugs in `data/heroes.json` (for example, Timbersaw uses `shredder`).

Changes take effect when you reload the page. Every spin is independent; repeats are allowed, and every displayed hero has an equal chance.

## Artwork

The app displays original hero icons and portraits directly from Valve's Steam CDN. Internet access to that CDN is required; if an image fails, the corresponding wheel segment shows initials instead. The static app does not distribute Valve artwork files or require a backend image proxy.

The hero roster snapshot was obtained from Valve's public Dota 2 hero feed on December 18, 2026: https://www.dota2.com/datafeed/herolist?language=english.

## Tests

Optional: run the pool and randomness tests with Node 20 or newer:

```bash
node --test tests/*.test.mjs
```
