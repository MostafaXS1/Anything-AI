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
    pure-Java tar extraction, packaged Termux proot runtime binaries only,
    minimal bootstrap packages: sudo, passwd, ca-certificates, curl, git);
  - full-screen built-in Anything-AI workspace shell (onboarding wizard, chat,
    agents, environment, integrations, settings) wrapping the original
    Antigravity WebView workspace as a built-in view instead of a popup;
  - OpenCode headless HTTP integration: live `/config/providers` (fallback
    `/provider`) model discovery, `/session` + `/session/{id}/message` prompt
    execution, no hardcoded provider catalog, no login required by Anything-AI;
  - Claude Code CLI detection (`claude --version`) and structured
    `claude -p --output-format json` execution;
  - cached unified model catalog (persisted in app-private preferences);
  - diagnostics JSON and environment selection.
- Full-screen WebView workspace (`web/anything-ai/anything-ai.js`) built into
  the app: onboarding wizard (environment choice, minimal setup progress/log,
  verification), Chat with grouped model picker and local conversation history,
  Agents, Environment, Integrations, Settings, and the original Antigravity
  workspace as an embedded built-in view. It never hardcodes success or model
  catalogs and never stores secrets.
- GitHub Actions workflow building `dist/anything-ai.apk`.

**Planned / not yet complete (honest limitations)**
- Built-in Debian rootfs/proot provisioning is implemented with a minimal download footprint (rootfs plus sudo/passwd/ca-certificates/curl/git only). Agent CLIs (OpenCode, Claude Code, AGY CLI) are not downloaded automatically; install them in the selected environment when you need them. AGY unified-chat turns use the installed `agy` CLI when available, otherwise open the built-in Antigravity workspace view.
- Full turn-by-turn streaming and cancellation inside the unified chat: prompts
  execute through the adapters today (synchronous result, persistent local
  conversation history); SSE streaming/approval events are still pending.
- The embedded Antigravity WebView workspace remains the native AGY surface;
  AGY CLI turns work in unified chat when `agy` is installed in the selected
  environment. No proot rootfs/container is bundled in the APK (only 628 KB of
  proot runtime binaries in `proot-runtime/`); the Debian rootfs is downloaded
  and verified at runtime.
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
3. Complete the built-in Anything-AI onboarding: choose an environment, run the
   minimal setup (or Termux check), review verification results, and enter the
   workspace.
4. Use the full-screen workspace: Chat, Agents, Environment, Integrations,
   Settings, or the built-in **Antigravity workspace** view. Pick a live model
   from the grouped model picker and send a prompt.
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
