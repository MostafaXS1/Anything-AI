# Security

- Backends bind loopback only (`127.0.0.1`); OpenCode default 4096, existing
  Antigravity core port is app-managed.
- The Anything-AI WebView bridge exposes only JSON methods (`anything*`) and
  existing low-privilege AndroidBridge methods; no arbitrary shell API is
  exposed to JavaScript. Shell execution goes through the native adapter and
  the selected environment manager (Termux `RUN_COMMAND` requires user-granted
  permission and `allow-external-apps=true`; Debian runner refuses until ready).
- Secrets are never placed in logs or returned in diagnostics. Provider model
  JSON is filtered to non-secret metadata (cost/limits/capabilities).
- Loopback HTTPS helper for AGY trusts only loopback host and only sends the
  CSRF header to `127.0.0.1/localhost`.
- APK contains no API keys; upstream base keystore (`tools/debug.keystore`) is a
  debug key. Configure a private release keystore in CI secrets.
- PRoot is not a hardware security boundary; documented honestly.
- Downloads/rootfs provisioning (Phase 2) must verify SHA-256 and reject
  traversal/symlink attacks before extraction.
