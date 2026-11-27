# ADR-0012: Docker as canonical build environment

- **Status:** Accepted
- **Date:** 2026-11-27

## Decision
The reference build runs in `docker/Dockerfile` (Ubuntu 24.04 + emsdk + Qt via aqtinstall, versions from `toolchain.lock`). CI and releases use only this image. Native macOS/Linux builds are allowed for development with the same versions.

## Consequences
Reproducible artefacts. On Apple Silicon the image runs under `--platform linux/amd64` emulation (slower), because prebuilt host Qt and the tools are x86_64.
