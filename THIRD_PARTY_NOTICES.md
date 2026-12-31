# Third-Party Notices

Anything-AI is built on the Apache-2.0 licensed repository
`werdio325-png/antigravity-android` (base revision cloned for Phase 0/1).

## Imported base (Apache-2.0)

- Project: Antigravity for Android
- Source: https://github.com/werdio325-png/antigravity-android
- License: Apache License 2.0 (see LICENSE)
- Imported: Android host (`app/`), Gradle-free APK builder (`modules/builder/`),
  runtime assembly (`modules/core`, `modules/runner`, `modules/env`, `modules/io`,
  `modules/patches`), web frontend foundation (`web/`), env runtime assets
  (`env/`), `config/`, `tools/android.jar`, `tools/r8.jar`, `tools/debug.keystore`.
- Modifications in Anything-AI: app identity, branding/icons, unified agent
  service and backend adapters, environment managers, WebView Anything-AI panel,
  documentation, CI workflow, manifest Termux permission/queries.

## Not imported (restricted license)

- `Yhoanes/antigravity-android` v2.29.0–v2.43.9 modifications are **not**
  imported. That fork's LICENSE/NOTICE describe non-commercial and mandatory
  attribution terms that are not OSI-approved FOSS. Anything-AI only uses the
  permissive `werdio325-png/antigravity-android` foundation.

## Runtime binaries and assets included by the upstream base

The upstream Apache-2.0 repository distributes runtime payloads used to run
the original agent engine on Android:
- `modules/core/pristine/language_server.tar.gz` — upstream engine payload.
- `env/bootstrap/*` — Termux-derived bootstrap archive.
- `env/packages/git.deb`, `env/liblse_compat/*`, `modules/core/glibc/*`,
  certificates and seed files.
These components remain under their original upstream licenses. They are
included unchanged from the upstream Apache-2.0 repository for compatibility
with its build; downstream distributors must review the provenance and terms
of these payloads before redistribution. Anything-AI does not claim ownership
of them and does not relicense them.

## Build tools

- Android `android.jar` (API 28) — Android SDK, Apache-2.0.
- `r8.jar` (R8/D8 8.2.42) — Google, BSD-style license.
- Python, Java/OpenJDK, Node.js and GitHub Actions runner tooling are used at
  build time and are not part of the APK source license.
- Runtime integrations (OpenCode, Claude Code, AGY, Codex, agy-companion) are
  external tools under their own licenses; Anything-AI invokes them through
  their documented interfaces and does not bundle their binaries except the
  upstream engine payload inherited from the base repository.

## Trademarks

Google, Gemini, Antigravity, Anthropic, Claude, OpenAI, Codex, OpenCode and
other names are trademarks of their respective owners. Anything-AI uses these
names only to describe compatibility and attribution and is not endorsed by or
affiliated with any of these companies.
