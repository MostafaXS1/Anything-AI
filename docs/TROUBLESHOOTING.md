# Troubleshooting

- **Model catalog empty:** check backend statuses in Anything-AI panel. OpenCode:
  start `opencode serve --port 4096 --hostname 127.0.0.1`; verify
  `curl http://127.0.0.1:4096/config/providers`. Claude Code: verify
  `claude --version` in the selected environment. Use Diagnostics.
- **Termux commands time out:** ensure `allow-external-apps=true` in
  `~/.termux/termux.properties`, restart Termux, grant
  `com.termux.permission.RUN_COMMAND`, and confirm Termux is installed.
- **Built-in Debian says not_provisioned:** open the Anything-AI panel, select
  Debian and tap **Install Debian** (downloads ~35 MB rootfs; requires network
  and enough free storage). Check the live log/progress; retry after a failed
  download (a verified cached archive is reused when present).
- **OpenCode free models missing:** Anything-AI does not hardcode free models;
  availability depends on installed OpenCode version, region and provider
  policy.
- **AGY model list empty in panel:** existing Antigravity chat remains the AGY
  surface; catalog discovery depends on engine readiness.
- **Build fails in CI:** check workflow logs; verify aapt/zipalign present and
  `web/build.sh` passes.
