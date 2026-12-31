# OpenCode Integration

OpenCode is a first-class agent engine, not just a provider list.

- Server default: `http://127.0.0.1:4096` (loopback only).
- Discovery: `GET /config/providers` (fallback `GET /provider`). Providers and
  models come from the installed OpenCode server; nothing is hardcoded.
- Canonical model keys: `opencode|<providerId>|<modelId>|`.
- Free models: marked `free` only when the server-reported cost has input and
  output equal to zero; no login is required by Anything-AI itself.
- Prompt: `POST /session` creates a session, then
  `POST /session/{id}/message` with `model.providerID`, `model.modelID` and a
  text part. Returned text parts are displayed in the panel.
- Server start helper executes `nohup opencode serve --port 4096 --hostname
  127.0.0.1` in the selected environment runner.
- Planned: SSE `/event` streaming, tool/permission events, cancellation,
  provider auth/settings UI using OpenCode's own mechanisms.

Verify endpoints against the installed OpenCode version; experimental routes
must be compatibility-tested (Phase 3).
