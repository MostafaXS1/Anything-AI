# Anything-AI

**One Android coding workspace. Any coding agent. Any supported model.**

Anything-AI is an Android application forked from the Apache-2.0 licensed
[Antigravity for Android](https://github.com/werdio325-png/antigravity-android)
base. It keeps the native Android + WebView + ARM64 agent workspace foundation
and extends it with a multi-agent backend architecture, an environment manager
and a unified model catalog.

> **Project status:** Phase 0–1 foundation. The APK builds from source in CI,
> preserves the original agent workspace and adds the unified Anything-AI agent
> panel. See [Verified vs. planned](#verified-vs-planned) for what works today
> and what is tracked in the roadmap.

## Verified vs. planned

**Verified in this repository**
- Apache-2.0 provenance retained from the `werdio325-png/antigravity-android` base
  (no code from the non-commercial Yhoanes fork is imported).
- Original Anything-AI branding, launcher/splash icons, app name and version.
- Existing Antigravity engine startup, loopback WebView, System Gateway,
  permissions and project pipeline preserved.
- Native Anything-AI service (`com.agy.anything.AnythingAiService`) with:
  - canonical model identity: `backend|provider|model|variant`;
  - `AgentBackend` contract + `AgyBackend`, `OpenCodeBackend`,
    `ClaudeCodeBackend`, and feature-flagged `CodexBackend`;
  - `EnvironmentManager` contract + real Termux `RUN_COMMAND` runner
    (permission + `allow-external-apps` required) and a built-in Debian/proot
    provisioning manager (pinned, SHA-256-verified proot-distro Debian rootfs,
    pure-Java tar extraction, packaged Termux proot runtime, in-container apt
    package install and anything user setup);
  - OpenCode headless HTTP integration: live `/config/providers` (fallback
    `/provider`) model discovery, `/session` + `/session/{id}/message` prompt
    execution, no hardcoded provider catalog, no login required by Anything-AI;
  - Claude Code CLI detection (`claude --version`) and structured
    `claude -p --output-format json` execution;
  - cached unified model catalog (persisted in app-private preferences);
  - diagnostics JSON and environment selection.
- WebView overlay (`web/anything-ai/anything-ai.js`) injected alongside the
  existing UI: Anything-AI panel with environment selector, real backend
  statuses, searchable unified model catalog grouped by engine, model/provider
  labels, prompt box routed to the selected backend, OpenCode server start
  helper and diagnostics. It never hardcodes success or model catalogs.
- GitHub Actions workflow building `dist/anything-ai.apk`.

**Planned / not yet complete (honest limitations)**
- Built-in Debian rootfs/proot provisioning is implemented; end-to-end device testing is tracked in CI/adb logs. AGY CLI installation inside a fresh Debian container is left as an optional manual step.
- Full turn-by-turn streaming and cancellation inside the *existing* main chat
  thread: the Anything-AI panel executes prompts through the adapters today;
  seamless routing of the native Antigravity chat composer through non-AGY
  backends is Phase 6.
- Codex app-server integration is intentionally disabled behind a feature flag
  (Phase 7); it never blocks the other three backends.
- Claude Code streaming approvals inside the panel (currently non-interactive
  `-p --output-format json`; approvals are handled by Claude Code's own policy).
- Release signing uses the upstream debug keystore by default; configure your
  own keystore secrets for production builds (see docs/BUILDING.md).

## Architecture

```text
                         ANYTHING-AI
                       Android WebView UI
                (Antigravity UI + Anything-AI panel)
                            |
                  AnythingAiService (orchestrator)
          +-----------------+------------------+
     Unified Model Catalog  Backend Registry  Permission/Policy
          |                 |                  |
          +-----------------+------------------+
                            |
                      AgentBackend adapters
          +-----------------+------------------+
        AgyBackend     OpenCodeBackend    ClaudeCodeBackend   CodexBackend
        (existing       (headless HTTP    (claude CLI         (feature flag,
         engine)         server API)       structured JSON)    Phase 7)
                            |
                   EnvironmentManager
                +-----------+-----------+
          TermuxEnvironmentManager   DebianEnvironmentManager
          (RUN_COMMAND service)      (Phase 2 provisioning)
                            |
                      Project workspaces
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and
[docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).

## Build

```bash
# Standard APK build (requires artifacts in tools/; see docs/BUILDING.md)
bash build.sh --out dist/anything-ai.apk --no-bypass
```

CI builds automatically on every push to `main` and on `workflow_dispatch`
via `.github/workflows/build.yml`. Download the APK from the workflow run
artifacts or from a `v*` tag release.

## Install and use

1. Install `anything-ai.apk` on Android ARM64 (minSdk 24, targetSdk 28 for
   native executable support, same as the upstream base).
2. Complete the existing Antigravity environment initialization.
3. Tap the **Anything-AI** floating button to open the unified agents panel.
4. Choose an environment (Existing Termux or Built-in Debian), refresh status,
   pick a model from the live catalog, and send a prompt.
   - **Termux:** grant `com.termux.permission.RUN_COMMAND`, enable
     `allow-external-apps=true` in Termux, and install `opencode`/`claude`
     (`docs/TERMUX_SETUP.md`).
   - **OpenCode:** start `opencode serve --port 4096 --hostname 127.0.0.1` and
     refresh models. No Google/OpenCode login is required by Anything-AI;
     anonymous free models appear only if the installed OpenCode exposes them.
   - **Claude Code:** install the official CLI in the selected environment and
     authenticate with Anthropic's own mechanism.
   - **AGY:** existing Antigravity models and chat stay available in the native
     UI; live models are also listed in the catalog when the engine reports them.

## Licensing and provenance

- Anything-AI is licensed under **Apache-2.0**. See [LICENSE](LICENSE).
- Base code: `werdio325-png/antigravity-android` (Apache-2.0). See
  [NOTICE](NOTICE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- The non-commercial Yhoanes fork modifications are **not** imported.
- No Google, Anthropic or OpenAI trademarks or proprietary assets are used as
  Anything-AI branding; integration names are descriptive compatibility
  references only.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)
- [docs/ENVIRONMENTS.md](docs/ENVIRONMENTS.md)
- [docs/TERMUX_SETUP.md](docs/TERMUX_SETUP.md)
- [docs/DEBIAN_SETUP.md](docs/DEBIAN_SETUP.md)
- [docs/AGENT_INTEGRATIONS.md](docs/AGENT_INTEGRATIONS.md)
- [docs/OPENCODE_INTEGRATION.md](docs/OPENCODE_INTEGRATION.md)
- [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md)
- [docs/SECURITY.md](docs/SECURITY.md)
- [docs/BUILDING.md](docs/BUILDING.md)
- [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)
- [docs/COMPATIBILITY_MATRIX.md](docs/COMPATIBILITY_MATRIX.md)
- [docs/AUDIT.md](docs/AUDIT.md) (Phase 0 baseline)
