# Environments

Anything-AI offers two exclusive choices:

1. **Built-in Debian** — managed under app-private `files/proot/debian` using the
   packaged Termux proot runtime and a pinned, SHA-256-verified proot-distro
   Debian Trixie rootfs. Install from the Anything-AI panel; progress, phase and
   logs are shown live. Commands execute as the `anything` user through proot.
2. **Existing Termux** — uses Termux's documented `com.termux.RUN_COMMAND`
   service. Requires Termux installed, `com.termux.permission.RUN_COMMAND` and
   `allow-external-apps=true`.

The selected environment is stored in app-private SharedPreferences
(`anything_ai.environment`) and every backend adapter receives a dynamic
`CommandRunner` that dispatches to the selected environment.
