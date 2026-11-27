# Build image
`docker build -t qucs-s-web-build -f docker/Dockerfile .` (multi-arch: native on arm64 and amd64)

Build args default to `toolchain.lock`; CI passes them explicitly. Record the image digest in release notes.
