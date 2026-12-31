# Termux Setup

1. Install Termux (F-Droid/GitHub build).
2. Enable external commands in `~/.termux/termux.properties`:
   `allow-external-apps=true`, then run `termux-reload-settings`.
3. Grant Anything-AI `com.termux.permission.RUN_COMMAND` (declared in manifest).
4. In Anything-AI choose **Existing Termux** and refresh status; the probe runs
   `bash -lc 'printf anything-ai-termux-ok'` through RUN_COMMAND.
5. Install tools in Termux: `pkg install nodejs git python clang`; install
   OpenCode and Claude Code with their official installers; append
   `/data/data/com.termux/files/usr/bin` to PATH if needed.
6. Start OpenCode headlessly: `opencode serve --port 4096 --hostname 127.0.0.1`.
7. The AGY companion (`agy-companion`/`agyc`) remains a separate Termux setup;
   see the companion setup script documented in its project.
