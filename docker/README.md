# Build image
`docker build --platform linux/amd64 -t qucs-s-web-build -f docker/Dockerfile .`

Build args default to `toolchain.lock`; CI passes them explicitly. Record the image digest in release notes.
