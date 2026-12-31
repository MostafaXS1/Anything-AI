# Termux Setup

1. Install Termux (F-Droid/GitHub build recommended).
2. Enable external command execution in `~/.termux/termux.properties`:
   ```properties
   allow-external-apps=true
   ```
   then restart Termux (`termux-reload-settings`).
3. Grant Anything-AI the `com.termux.permission.RUN_COMMAND` permission when
   prompted (the app declares it; if needed grant it via ADB/AppOps).
4. In Anything-AI choose **Existing Termux** and refresh status. The probe runs
   `bash -lc 'printf anything-ai-termux-ok'` through `RUN_COMMAND`.
5. Install tools inside Termux using native package managers:
   ```bash
   pkg update
   pkg install nodejs git python clang
   # OpenCode (official install instructions: https://opencode.ai/docs/)
   # Claude Code (official install instructions: https://code.claude.com/docs/)
   ```
6. Start OpenCode headlessly:
   ```bash
   opencode serve --port 4096 --hostname 127.0.0.1
   ```
7. For the AGY companion integration see the separate `agy-companion` setup
   script/docs; the APK uses Termux's `RUN_COMMAND` bridge and does not assume
   access to Termux private directories.
