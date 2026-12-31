# Authentication

- Anything-AI does not require Google, Anthropic, OpenAI or OpenCode login to
  start. Each backend uses its own native authentication store.
- AGY keeps the existing Antigravity OAuth/token flow unchanged.
- OpenCode reads provider credentials from its own configuration/environment;
  Anything-AI never reads or displays API keys and never writes secrets into
  the WebView, logs, chat or backups.
- Claude Code uses its own CLI login/credential storage.
- Codex is disabled; future app-server auth stays native.
- Termux permission `com.termux.permission.RUN_COMMAND` is a command transport
  permission, not an AI provider credential. Enable only when using Termux.
- Free OpenCode models are shown only if the installed OpenCode actually
  reports them; availability and data-retention policies remain OpenCode's.
