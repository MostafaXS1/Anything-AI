# Built-in Debian Environment

Status: **not provisioned in this build.** The app does not bundle a Debian
rootfs or proot binary and does not fake a successful Debian environment.

Planned Phase 2 implementation:
- Download a pinned Debian ARM64 rootfs over HTTPS with SHA-256 verification.
- Bundle/install a compatible proot runtime (review Termux `proot` license).
- Safely extract the rootfs under `files/anything/debian/rootfs` (no absolute
  paths, no `..`, symlink checks).
- Configure DNS/ca-certificates/package manager; install git, Node.js, Python.
- Agent installers: OpenCode, AGY Termux/glibc-compatible runtime, Claude Code.
- Health checks, resumable setup, storage usage, repair and uninstall.

Until then, selecting Built-in Debian reports `not_provisioned` and offers
Existing Termux instead.
