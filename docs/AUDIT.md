# Phase 0 Repository & License Audit

## Baseline source

- Reference inspected: `Yhoanes/antigravity-android` (1.27 GB, `NOASSERTION`).
  Its LICENSE/NOTICE reports non-commercial mandatory-attribution terms for
  v2.29.0–v2.43.9 modifications; not OSI-approved FOSS.
- Permissible base selected: `werdio325-png/antigravity-android`
  (Apache-2.0, 345 MB API size, branch `main`, v2.4.1).
- No Yhoanes modifications or assets were copied.

## Baseline build configuration (from werdio base)

| Property | Value |
|---|---|
| Build system | Gradle-free `build.sh` → `modules/builder/build_apk.sh` (javac + D8 + aapt + apksigner) |
| Min SDK | 24 (Android 7.0) |
| Target SDK | 28 (required for app-data ELF exec under W^X) |
| ABI support | ARM64 / aarch64 (native glibc userspace + `liblse_compat.so`) |
| Application ID | `com.agy` (legacy; rebranded app label Anything-AI) |
| Version | Anything-AI 0.1.0 (code 1); upstream core runtime remains 2.11.0 |
| CI source workflow | `.github/workflows/build-and-release.yml` |

## Baseline permissions (AndroidManifest)

INTERNET, ACCESS_NETWORK_STATE, READ/WRITE_EXTERNAL_STORAGE,
MANAGE_EXTERNAL_STORAGE, FOREGROUND_SERVICE, WAKE_LOCK, POST_NOTIFICATIONS,
REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, RECEIVE_BOOT_COMPLETED, CAMERA,
`com.agy.permission.INTERNAL_BROADCAST` (signature), and new
`com.termux.permission.RUN_COMMAND` for Termux RUN_COMMAND integration.

## Baseline architecture

Native Android host (`app/src/main/java/com/agy/`) supervises the bundled
ARM64 `language_server` core through `CoreServerService` + `CoreProcessSupervisor`,
serves a loopback WebView UI (`web/`), and exposes a loopback System Gateway
(`SystemGatewayServer` on 127.0.0.1:45160) for shell/browser/clipboard/power.

## Baseline build result

Built in GitHub Actions (`Build Anything-AI APK`) on Ubuntu with Java 17 and
the repository's Gradle-free builder. See workflow logs/artifacts in Actions.
Local Termux environment lacks `aapt`/`zipalign`, so CI is the authoritative
build environment for APK verification.

## License resolution

The Apache-2.0 werido base is used; Yhoanes non-commercial code is excluded.
NOTICE and THIRD_PARTY_NOTICES document imported code, upstream runtime
payloads, and trademarks.

## Pre-bundled proot container check

The Apache-2.0 base does not ship a proot rootfs/container. Anything-AI bundles
only the small proot runtime binaries in `proot-runtime/` (proot, loader,
libtalloc, libandroid-shmem, xz, liblzma — 628 KB total) staged into
`assets/proot/`. The Debian rootfs is downloaded and SHA-256 verified at
runtime; no rootfs archive is committed or packaged in the APK.
