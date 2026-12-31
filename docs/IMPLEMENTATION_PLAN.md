# Implementation Plan

- **Phase 0 — Audit (done):** repository/license audit in `docs/AUDIT.md`;
  Apache-2.0 werdio base selected; Yhoanes restricted code excluded.
- **Phase 1 — Anything-AI foundation (largely done):**
  rebranded app metadata/icons, preserved original UI, `AgentBackend` contract,
  canonical `AgentModel`, `AnythingAiService`, `EnvironmentManager` abstraction,
  JS bridge methods, Anything-AI panel, CI build workflow, required docs.
- **Phase 2 — Environment management (implemented, device verification ongoing):**
  Termux detection/RUN_COMMAND runner implemented; built-in Debian proot
  provisioning implemented via ProotInstaller/TarExtractor (pinned rootfs,
  SHA-256 verification, packaged Termux proot runtime, package installation,
  anything user, DNS refresh, environment manager runner).
- **Phase 3 — OpenCode (initial integration done):**
  live `/config/providers` discovery, session + message execution, optional
  server starter. Remaining: SSE `/event` streaming, permission prompts,
  cancellation endpoint, provider OAuth/API-key settings UI backed by OpenCode.
- **Phase 4 — AGY companion:** Termux-compatible `agy-companion` integration
  (Apache-2.0) and diagnostics. The existing Termux setup work is separate from
  the APK; package integration remains to be formalized.
- **Phase 5 — Claude Code:** CLI detection and JSON prompt execution done;
  streaming, approvals and resume to be added.
- **Phase 6 — Unified chat:** per-engine child sessions, native session resume,
  context handoff, routing existing chat composer turns to selected backend,
  cancellation and event recovery.
- **Phase 7 — Codex (optional):** app-server adapter behind feature flag.
- **Phase 8 — Quality/release:** signing keystore guidance, security review,
  end-to-end tests, docs and release workflow polish.
