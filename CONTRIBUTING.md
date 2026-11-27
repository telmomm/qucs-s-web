# Contributing

1. Read [docs/PROJECT.md](docs/PROJECT.md) (guiding principle: adapt, do not rewrite) and [ROADMAP.md](ROADMAP.md).
2. Everything is written in English (ADR-0010).
3. **Never edit `upstream/qucs_s` directly.** Changes to upstream go in `patches/` (see `patches/README.md`); new code goes in `adapters/`.
4. New source files start with `// SPDX-License-Identifier: GPL-3.0-or-later`. Contributions are accepted under GPL-3.0-or-later.
5. Architecture-relevant choices need an ADR in `docs/adr/`.
6. Version pins change only in `toolchain.lock` and are noted in `CHANGELOG.md`.
7. Commits: imperative mood, one logical change, reference the roadmap item or issue.
8. If a feature works, add its test and update `docs/COMPATIBILITY.md`. Never mark something as working without a test.
