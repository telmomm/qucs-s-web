# ADR-0012: Docker as canonical build environment

- **Status:** Accepted
- **Date:** 2026-11-27

## Decision
The reference build runs in `docker/Dockerfile` (Ubuntu 24.04, `/emsdk` copied from the official `emscripten/emsdk` image, Qt via aqtinstall, versions from `toolchain.lock`), driven by `scripts/docker-build.sh`. CI and releases use only this image. Native macOS/Linux builds are allowed for development with the same versions.

## Consequences
Reproducible artefacts. The image is multi-arch: on Apple Silicon it runs natively as linux/arm64 with host Qt `linux_gcc_arm64`, and in CI as linux/amd64 with `linux_gcc_64`. The WASM output does not depend on the host architecture. With a 4 GB Docker VM, build with `JOBS=3`.
