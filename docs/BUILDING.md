# Building Qucs-S Web

All versions come from [`toolchain.lock`](../toolchain.lock). Do not install other versions.

## 1. Get the sources
```bash
git clone --recurse-submodules https://github.com/telmomm/qucs-s-web.git qucs-s-web
# or, in an existing clone:
git submodule update --init --depth 1
./scripts/apply-patches.sh
```

## 2. Canonical build (Docker)
```bash
docker build --platform linux/amd64 -t qucs-s-web-build -f docker/Dockerfile .
docker run --rm --platform linux/amd64 -v "$PWD":/src -w /src qucs-s-web-build ./emscripten/build.sh
```
Output: `build/wasm/` (`qucs-s.html`, `.js`, `.wasm`, `qtloader.js`, preloaded data).

## 3. Native development build (macOS / Linux)
1. Install emsdk and activate the pinned version:
   ```bash
   git clone https://github.com/emscripten-core/emsdk.git ~/emsdk
   ~/emsdk/emsdk install 4.0.7 && ~/emsdk/emsdk activate 4.0.7
   ```
2. Install Qt with aqtinstall (`pip install aqtinstall==3.3.0`):
   ```bash
   aqt install-qt all_os wasm 6.10.3 wasm_singlethread -m qtsvg -O ~/Qt
   aqt install-qt mac desktop 6.10.3 clang_64 -m qtsvg -O ~/Qt   # host tools
   ```
3. `source emscripten/environment.sh && ./emscripten/build.sh`

> On this author's machine (2026-11-27) `cmake`, `ninja` and `emcc` were not
> installed and Homebrew's `qt-cmake` is a desktop Qt kit. Use Docker or
> install `brew install cmake ninja` plus the steps above.

## 4. Serve locally
```bash
./scripts/serve.sh            # http://localhost:8000/qucs-s.html
```
Opening the HTML from `file://` does not work: WASM must be served over HTTP.

## 5. Native reference build (behavioural baseline)
Build upstream 26.1.1 on the desktop with Qt 6.10.3 to compare behaviour:
```bash
cmake -S upstream/qucs_s -B build/native -G Ninja -DCMAKE_PREFIX_PATH=~/Qt/6.10.3/macos
cmake --build build/native
```

## 6. Verify
```bash
./scripts/verify-build.sh     # checks tool versions and artefacts
```
