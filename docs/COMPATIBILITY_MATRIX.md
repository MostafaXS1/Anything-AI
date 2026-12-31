# Compatibility Matrix

| Component | Android ARM64 (Bionic host) | Built-in Debian | Existing Termux |
|---|---|---|---|
| Anything-AI APK | Verified CI build (minSdk 24, targetSdk 28, arm64) | Runs | Host |
| AGY native engine | Bundled upstream runtime (base) | Planned | Separate agy setup |
| OpenCode headless server | Loopback HTTP client implemented; needs server installed in environment | Debian installs node/npm + `opencode-ai` globally; start server in environment | Supported when installed in Termux |
| Claude Code CLI | Adapter implemented via selected environment runner | Debian installs `@anthropic-ai/claude-code` globally | Supported when installed in Termux |
| Codex | Disabled feature flag | Not verified | Not verified |
| Termux RUN_COMMAND | Implemented; requires permission + allow-external-apps | n/a | n/a |
| Free OpenCode models | Shown only when server reports cost 0 | — | — |

Architectures: aarch64 only (matches upstream base). Other ABIs not supported.
