# Deploying Qucs-S Web

Qucs-S Web is a set of static files (ADR-0015). No server-side code, database
or special headers are needed: the build is single-threaded, so it needs no
COOP/COEP isolation.

## Files
| File | Purpose |
|---|---|
| `index.html`, `images/` | Landing page: links to the app, documentation and repository (web/landing) |
| `qucs-s.html` | The app's branded page (web/shell) |
| `qucs-s.js`, `qucs-s.wasm`, `qucs-s.data`, `qtloader.js` | Application, component library, Qt loader |
| `ngspice-wasm/`, `qucs-web-sim.js` | In-browser simulation engine and its bridge |
| `*.svg` | Brand assets |
| `LICENSE.txt`, `THIRD_PARTY_LICENSES.txt`, `THIRD_PARTY_NOTICES.md`, `BUILD-INFO.txt` | Licence compliance and corresponding-source pointer. **Always deploy them** |

## GitHub Pages (reference deployment)
1. Repository *Settings > Pages > Build and deployment > Source*: **GitHub Actions**.
2. Push to `main` (or run the **pages** workflow manually). `.github/workflows/pages.yml`
   builds with the canonical Docker image, assembles `_site/`, checks the 100 MB
   per-file limit and deploys.
3. The site is at `https://<user>.github.io/<repo>/`.

GitHub Pages serves `.wasm` as `application/wasm` and compresses transfers
itself. Its caching headers are fixed (short max-age), which is safe for updates.

## Any other static host (nginx example)
Use [`web/deployment/nginx.conf`](../web/deployment/nginx.conf):
- `application/wasm` MIME type for `.wasm` (required for streaming compilation).
- `index.html` / `qucs-s.html`: `Cache-Control: no-cache`, so new versions are found.
- `.js`, `.wasm`, `.data`: long cache is acceptable **only** if file names change
  between versions. Otherwise use `no-cache` with ETags. Mixing a new `qucs-s.js`
  with an old cached `qucs-s.wasm` fails with `import env:... must be an object`.
- gzip or brotli for `.wasm`, `.js` and `.data` (the app: about 40 MB → about 12 MB with the gzip GitHub Pages uses).
- HTTPS is recommended (IndexedDB and some file APIs need a secure context
  outside localhost).

## Local preview
```bash
./scripts/docker-build.sh
./scripts/serve.sh build/wasm-docker
```
Then open http://localhost:8000/qucs-s.html. Opening the file directly
(`file://`) does not work.
