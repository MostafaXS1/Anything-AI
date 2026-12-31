# Environments

Anything-AI offers two exclusive choices during onboarding:

1. **Built-in Debian** — managed by the app under `files/anything/debian/`.
   **Status:** manager + status detection implemented; rootfs/proot provisioning
   is Phase 2 and reports `not_provisioned` honestly in this build.
2. **Existing Termux** — uses the user's Termux installation through the
   documented `com.termux.RUN_COMMAND` service. Requires Termux installed,
   `com.termux.permission.RUN_COMMAND` granted and `allow-external-apps=true`.
   Anything-AI does not read Termux private files directly.

The environment selector lives in the Anything-AI panel and is persisted in
app-private SharedPreferences (`anything_ai.environment`). The backend adapters
receive a `CommandRunner` from the selected environment abstraction.
