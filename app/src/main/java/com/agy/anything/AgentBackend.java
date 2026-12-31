package com.agy.anything;

import org.json.JSONObject;

import java.util.List;

/**
 * Common contract implemented by every Anything-AI agent engine adapter.
 * Adapters translate native CLI/server protocols into canonical models and events
 * without hiding backend-specific limitations.
 */
interface AgentBackend {
    /** Stable backend identifier: agy, opencode, claude-code, codex. */
    String id();

    String displayName();

    boolean enabled();

    BackendCapabilities capabilities();

    BackendAvailability checkAvailability();

    /** Live model discovery; never returns a hardcoded static catalog. */
    List<AgentModel> getAvailableModels();

    /**
     * Sends one prompt using the canonical model key (backend|provider|model|variant).
     * Returns a JSON object with ok/backend/sessionId/text or an honest error.
     */
    JSONObject sendPrompt(String modelKey, String projectPath, String prompt, String sessionId);

    JSONObject diagnostics();

    void shutdown();
}

/** Executes commands in the selected environment (Termux RUN_COMMAND or app shell). */
interface CommandRunner {
    CommandResult run(String[] argv, String cwd, long timeoutMs);
}

/** Contract for environment providers used by backends and onboarding. */
interface EnvironmentManager {
    String kind();

    EnvironmentStatus detect();

    JSONObject diagnostics();

    CommandRunner runner();
}
