# Agent Integrations

| Backend | Adapter | Detection | Model discovery | Prompt execution |
|---|---|---|---|---|
| Antigravity (AGY) | `AgyBackend` | existing EngineBridge | loopback `/v1internal:fetchAvailableModels` (best effort) | native Antigravity chat UI; panel routing Phase 6 |
| OpenCode | `OpenCodeBackend` | HTTP `/config/providers`; CLI `opencode --version` | live `/config/providers` → `/provider` | `POST /session`, `POST /session/{id}/message` |
| Claude Code | `ClaudeCodeBackend` | `claude --version` | CLI aliases (`sonnet`, `opus`, `haiku`) | `claude -p <prompt> --output-format json [--model alias]` |
| Codex (optional) | `CodexBackend` | feature flag off | none | disabled in this build |

Capabilities are declared per adapter (`streaming`, `tools`, `approvals`,
`sessions`, `resume`, `usage`, `thinkingVariants`, `planMode`). Adapters report
their native limitations; no backend masquerades as another.
