# Built-in Debian Environment

Implemented with the same Android proot approach as ArtCraft's RSCode (adapted
under MIT, see LICENSES/ArtCraft-MIT.txt):

- `ProotInstaller.java` downloads a pinned proot-distro Debian Trixie aarch64
  rootfs, verifies its SHA-256 before extraction, unpacks it with a pure-Java
  streaming tar extractor (path traversal/symlink-safe), installs selected
  packages inside the container, creates a passwordless-sudo `anything` user
  (uid/gid 1000), and writes an `.anything-ready` marker.
- `proot-runtime/` ships the Termux-built aarch64 `proot` 5.1.107.107, loader,
  libtalloc, libandroid-shmem, xz and liblzma as APK assets (`assets/proot/`).
  `ProotInstaller.ensureRuntime()` extracts them to app-private storage and marks
  executables (targetSdk 28 permits exec from app data dir).
- Commands run through proot with binds for `/dev`, `/proc`, `/sys`, DNS
  (`resolv.conf` refreshed from Android ConnectivityManager), app-private files
  and `/storage/emulated/0` so the `anything` user can access projects.
- The Anything-AI panel's Debian option shows live phase/progress/log and a
  button to start provisioning.

Pinned rootfs (v4.29.0 Debian Trixie, 35,409,704 bytes):
`https://github.com/termux/proot-distro/releases/download/v4.29.0/debian-trixie-aarch64-pd-v4.29.0.tar.xz`
SHA-256 `3834a11cbc6496935760bdc20cca7e2c25724d0cd8f5e4926da8fd5ca1857918`

Pinned Termux package checksums (downloaded for bundling):
- proot_5.1.107.107_aarch64.deb `5436ecca1fa271ec1dfb8e48dd5df9bd2a6eba4e29c7f5066a07bddc7906beb3`
- libtalloc_2.6.0_aarch64.deb `9e1a28ccd53d96cf3f45ee51275f006f642cada4ee551dc38a1a96d4978d753d`
- libandroid-shmem_0.7_aarch64.deb `0da3a24d558b93c92bcf8d611e0826a99ff96e396b148e6cdf33b47c47c57ff6`
- xz-utils_5.8.5_aarch64.deb `a072317e6bfcd3924c4d308c74913fc09662cbdc3c4772fe8aaf2e6b67cfc354`
- liblzma_5.8.5_aarch64.deb `941f2d822b81dd649ff921d14c024f7823ae55d9ddb085292634a9eb430b0de7`

Download footprint is deliberately minimal: the Debian Trixie rootfs plus
`sudo`, `passwd`, `ca-certificates`, `curl` and `git` only. Node.js, Python,
OpenCode, Claude Code, AGY CLI and other tools are **not** downloaded
automatically; install them inside the container later if needed. No proot
rootfs/container is bundled in the APK — only the small proot runtime binaries
in `proot-runtime/` (staged to `assets/proot/`); the rootfs is fetched and
verified at runtime.
