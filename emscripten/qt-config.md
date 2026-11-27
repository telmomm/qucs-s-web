# Qt for WebAssembly configuration

- Kit: Qt 6.10.3 `wasm_singlethread` (prebuilt), host Qt 6.10.3 for `moc`/`rcc`/`uic`/`lrelease`.
- Install: `aqt install-qt all_os wasm 6.10.3 wasm_singlethread -m qtsvg`.
- Emscripten 4.0.7 is mandatory for this kit.
- Prebuilt limitations: no threads, no Wasm SIMD, no Wasm exceptions, no JSPI.
- If JSPI or Wasm exceptions are needed later: build Qt from source with
  `-feature-wasm-jspi -feature-wasm-exceptions` and record that in `toolchain.lock`.
