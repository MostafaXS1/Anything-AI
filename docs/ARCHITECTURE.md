# Anything-AI Architecture

## Overview

```
Android WebView (Anything-AI full-screen shell + embedded Antigravity workspace)
        │  JavascriptInterface (AndroidBridge)
        ▼
AnythingAiService (com.agy.anything)
  ├─ EnvironmentManager: TermuxEnvironmentManager | DebianEnvironmentManager
  ├─ AgentBackend registry: AgyBackend | OpenCodeBackend | ClaudeCodeBackend | CodexBackend
  ├─ Unified Model Catalog (backend|provider|model|variant)
  └─ Diagnostics / environment selection
        │
Existing Antigravity native host (CoreServerService, RuntimeManager, Gateway)
```

## Canonical model identity

`AgentModel.key()` = `backendId|providerId|modelId|variant`. Display names are
never used for routing. Two providers can expose the same display name without
collision.

## Backend adapters

`AgentBackend` defines `id`, `displayName`, `enabled`, `capabilities`,
`checkAvailability`, `getAvailableModels`, `sendPrompt`, `diagnostics`,
`shutdown`. Adapters live in `AgentBackends.java`:

- **AgyBackend** — checks existing EngineBridge readiness and attempts live
  model discovery from the loopback core (`/v1internal:fetchAvailableModels`
  with CSRF token), falling back to `agy models` from the selected environment.
  Prompt execution uses the installed `agy` CLI (`agy -p ... --output-format json
  --model ...`) through the environment runner when available, otherwise the
  embedded Antigravity workspace view is the AGY surface.
- **OpenCodeBackend** — real headless HTTP server client:
  `GET /config/providers` (fallback `/provider`) for live provider/model
  discovery; `POST /session` and `POST /session/{id}/message` for prompts;
  optional `opencode serve` launcher via the selected environment runner.
- **ClaudeCodeBackend** — detects `claude --version`, exposes Claude Code model
  aliases, runs `claude -p <prompt> --output-format json` through the selected
  environment runner.
- **CodexBackend** — feature flag disabled in this build; reports honest
  diagnostics and never blocks other adapters.

## Environment abstraction

`EnvironmentManager` exposes `kind()`, `detect()`, `diagnostics()`, `runner()`.
- **TermuxEnvironmentManager** uses the documented Termux `RUN_COMMAND`
  service with `com.termux.RUN_COMMAND_PENDING_INTENT` result callback. Requires
  Termux installed, `RUN_COMMAND` permission and `allow-external-apps=true`.
- **DebianEnvironmentManager** uses `ProotInstaller` (adapted from ArtCraft's
  MIT RSCode code) to download the pinned Debian rootfs, verify SHA-256, extract
  it with a streaming tar extractor, install only the bare essentials
  (sudo, passwd, ca-certificates, curl, git), create the `anything` user and
  execute commands through the packaged Termux proot runtime extracted from
  `assets/proot/`. No rootfs/container is bundled in the APK.

## WebView workspace

`web/anything-ai/anything-ai.js` is injected via `index.html` and becomes the
app's full-screen built-in interface. It talks only to `AndroidBridge.anything*`
methods, renders real backend/environment statuses and model entries, labels
each model with engine, provider and model id, and shows errors verbatim. The
original Antigravity WebView UI is preserved as the **Antigravity workspace**
view (hidden by default, shown on demand via `html.aa-agy-open`).

## Existing foundation preserved

The original Antigravity WebView chat, engine supervisor, System Gateway,
permission behaviour, project/file/terminal interfaces and Gradle-free APK
builder are preserved from the Apache-2.0 base.
