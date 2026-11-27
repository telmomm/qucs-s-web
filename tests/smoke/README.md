# Browser smoke tests

Playwright tests against the WASM build in `build/wasm/`.

```bash
cd tests/smoke
npm install
npx playwright install firefox chromium   # optional if MS Edge is installed
npm run test:edge                          # or test:chromium / test:firefox
```

Results and screenshots: `build/smoke-results/`.
