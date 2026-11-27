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
The image is multi-arch. It runs natively on Apple Silicon (linux/arm64) and on
x86_64 (linux/amd64), with no emulation.
```bash
docker build -t qucs-s-web-build -f docker/Dockerfile .
docker run --rm -v "$PWD":/src -w /src \
  -e BUILD_DIR=/src/build/wasm-docker -e JOBS=3 \
  qucs-s-web-build ./emscripten/build.sh
```
- `JOBS=3` keeps the peak memory within a 4 GB Docker Desktop VM. Raise it if the VM has more memory.
- Use a separate `BUILD_DIR` from the native build: CMake caches absolute paths.
- Output: `build/wasm-docker/` (`qucs-s.html`, `.js`, `.wasm`, `.data`, `qtloader.js`, `qtlogo.svg`).

## 3. Native development build (macOS / Linux)
1. `brew install cmake ninja` (or the distro packages).
2. Install emsdk and activate the pinned version:
   ```bash
   git clone https://github.com/emscripten-core/emsdk.git ~/emsdk
   ~/emsdk/emsdk install 4.0.7 && ~/emsdk/emsdk activate 4.0.7
   ```
3. Install Qt with aqtinstall (`python3 -m venv ~/Qt/.aqt-venv && ~/Qt/.aqt-venv/bin/pip install aqtinstall==3.3.0`).
   Do **not** pass `-m qtsvg`: in 6.10 it is part of the base install.
   ```bash
   aqt install-qt all_os wasm 6.10.3 wasm_singlethread -O ~/Qt
   aqt install-qt mac desktop 6.10.3 clang_64 -O ~/Qt      # host tools (moc, rcc, uic)
   ```
4. `./emscripten/build.sh` (it sources `emscripten/environment.sh`).

Notes:
- Do not use `qt-cmake` from the WASM kit. It comes from a Windows-built
  archive (not executable, `C:/CMake` path). `build.sh` calls `cmake` with
  `-DCMAKE_TOOLCHAIN_FILE=<kit>/lib/cmake/Qt6/qt.toolchain.cmake` instead.
  Homebrew's `qt-cmake` is a desktop Qt and must not be used either.
- Debug symbols for stack traces: reconfigure with
  `-DCMAKE_EXE_LINKER_FLAGS="--profiling-funcs -sASSERTIONS=1"` (relink only).

## 4. Serve locally
```bash
./scripts/serve.sh            # http://localhost:8000/qucs-s.html
```
Opening the HTML from `file://` does not work: WASM must be served over HTTP.

## 5. Native reference build (behavioural baseline)
Build upstream 26.1.1 on the desktop with Qt 6.10.3 to compare behaviour:
```bash
# macOS: the Command Line Tools SDK 27 linker is broken ("tapi error: malformed
# file … unknown architecture"); use the full Xcode toolchain.
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
cmake -S upstream/qucs_s -B build/native -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_PREFIX_PATH=~/Qt/6.10.3/macos
cmake --build build/native --target qucs-s
```

## 6. Verify
```bash
./scripts/verify-build.sh     # checks tool versions and artefacts
cd tests/smoke && npm install && npx playwright install firefox
npx playwright test --project=msedge --project=firefox   # or --project=chromium
```
