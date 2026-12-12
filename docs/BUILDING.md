# Building Qucs-S Web

All versions come from [`toolchain.lock`](../toolchain.lock). Do not install other versions.

## 1. Get the sources
```bash
git clone --recurse-submodules https://github.com/telmomm/qucs-s-web.git qucs-s-web
# or, in an existing clone (recursive: upstream's own submodules rxcalc and
# qucs-s-spar-viewer are built in, see adapters/tools/):
git submodule update --init --recursive --depth 1
./scripts/apply-patches.sh
```

## 2. Canonical build (Docker)
One command builds the image if needed, checks the toolchain inside it and
compiles. It needs no emsdk or Qt on the host:
```bash
./scripts/docker-build.sh                 # Release → build/wasm-docker/
JOBS=6 ./scripts/docker-build.sh          # more parallelism if the Docker VM has ≥ 8 GB
REBUILD_IMAGE=1 ./scripts/docker-build.sh # force an image rebuild
./scripts/serve.sh build/wasm-docker      # http://localhost:8000/qucs-s.html
```
The image (`docker/Dockerfile`) is Ubuntu 24.04 plus `/emsdk` copied from
the official `emscripten/emsdk:4.0.7` image (`-arm64` on Apple Silicon), plus
Qt 6.10.3 (WASM kit and native host tools) via aqtinstall. It runs natively on
amd64 and arm64.
- `JOBS` defaults to 3, which keeps peak memory within a 4 GB Docker Desktop VM.
- The build uses its own `build/wasm-docker/` directory, because CMake caches absolute paths.
- Logs: `build/logs/docker-image.log`, `build/wasm-docker/logs/`.
- It also builds the simulation engines when their pinned source or patches
  changed: `ngspice-wasm/` and `qucsator-wasm/` (Qucsator-RF; its source is a
  nested submodule of upstream Qucs-S, fetched on the host). Force with
  `REBUILD_NGSPICE=1` / `REBUILD_QUCSATOR=1`.
- And GNU Octave for *View > Octave Window* (`octave-wasm/`): the pinned
  emscripten-forge package is downloaded and checked on the host, and the
  driver is compiled in the `emscripten/emsdk:3.1.73` image (the package's
  ABI, see `octave-wasm/octave.lock`). `REBUILD_OCTAVE=1` forces it,
  `SKIP_OCTAVE=1` builds without Octave (the window is then disabled).
- And Xyce (`xyce-wasm/`): tarballs fetched and checked on the host, Trilinos
  and Xyce compiled in the image (the longest build, about an hour on 4
  cores). `REBUILD_XYCE=1` forces it, `SKIP_XYCE=1` builds without Xyce (it
  is then missing from the simulator selector).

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
5. Optional engines, built into their `dist/` and picked up by step 4:
   `./ngspice-wasm/emscripten/build.sh` and `./qucsator-wasm/emscripten/build.sh`
   (with emsdk active). Qucsator-RF also needs `brew install bison dos2unix`
   (flex, gperf and a C++ compiler come with Xcode); see `qucsator-wasm/README.md`.
   Octave: `OCTAVE_EMSDK=/path/to/emsdk-3.1.73 ./octave-wasm/emscripten/build.sh`
   (needs an emsdk 3.1.73, not 4.0.7; see `octave-wasm/README.md`).
   Xyce: `JOBS=4 ./xyce-wasm/emscripten/build.sh` (needs `brew install bison`;
   see `xyce-wasm/README.md`).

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
The uninstalled macOS bundle looks for the component library in
`Contents/MacOS/share/qucs-s/library` (main.cpp: `QucsDir` = binary path cut at
`/bin`). Link it once, or schematics that use library parts fail to netlist
("Could not go throughAllComps"):
```bash
mkdir -p build/native/qucs/qucs-s.app/Contents/MacOS/share/qucs-s
ln -sfn "$PWD/upstream/qucs_s/library" build/native/qucs/qucs-s.app/Contents/MacOS/share/qucs-s/library
```

## 6. Verify
```bash
./scripts/verify-build.sh     # checks tool versions and artefacts
cd tests/smoke && npm install && npx playwright install firefox
npx playwright test --project=msedge --project=firefox   # or --project=chromium
# Interchange with desktop Qucs-S (needs the native build of §5):
QUCS_S_DESKTOP=build/native/qucs/qucs-s.app/Contents/MacOS/qucs-s npx playwright test compat --project=msedge
```
