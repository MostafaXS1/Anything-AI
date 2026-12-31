# Agent Integrations

| Backend | Adapter | Detection | Model discovery | Prompt execution |
|---|---|---|---|---|
| Antigravity (AGY) | `AgyBackend` | existing EngineBridge + `agy --version` CLI fallback | loopback `/v1internal:fetchAvailableModels`, fallback `agy models` | `agy -p <prompt> --output-format json [--model id]` via selected environment; embedded Antigravity workspace also available |
| OpenCode | `OpenCodeBackend` | HTTP `/config/providers`; CLI `opencode --version` | live `/config/providers` → `/provider` | `POST /session`, `POST /session/{id}/message` |
| Claude Code | `ClaudeCodeBackend` | `claude --version` | CLI aliases (`sonnet`, `opus`, `haiku`) | `claude -p <prompt> --output-format json [--model alias]` |
| Codex (optional) | `CodexBackend` | feature flag off | none | disabled in this build |

Capabilities are declared per adapter (`streaming`, `tools`, `approvals`,
`sessions`, `resume`, `usage`, `thinkingVariants`, `planMode`). Adapters report
their native limitations; no backend masquerades as another.
