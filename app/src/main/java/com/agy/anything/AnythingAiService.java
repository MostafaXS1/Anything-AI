package com.agy.anything;

import android.content.Context;
import android.content.SharedPreferences;

import com.agy.bridge.EngineBridge;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Anything-AI orchestrator: environments, backend registry, unified model catalog,
 * and a narrow JSON API exposed to the WebView through AndroidBridge.
 */
public final class AnythingAiService {
    public static final String VERSION = "0.2.0";
    private static final String PREFS = "anything_ai";
    private static final String KEY_ENV = "environment";
    private static final String KEY_CATALOG = "catalog_json";
    private static final String KEY_CATALOG_AT = "catalog_at_ms";

    private final Context context;
    private final SharedPreferences prefs;
    private final EnvironmentManager termuxEnv;
    private final EnvironmentManager debianEnv;
    private final Map<String, AgentBackend> backends = new LinkedHashMap<>();
    private final CommandRunner selectedEnvironmentRunner = new CommandRunner() {
        @Override
        public CommandResult run(String[] argv, String cwd, long timeoutMs) {
            return selectedEnv().runner().run(argv, cwd, timeoutMs);
        }
    };

    public AnythingAiService(Context context, EngineBridge engine) {
        this.context = context.getApplicationContext();
        this.prefs = this.context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        this.termuxEnv = new TermuxEnvironmentManager(this.context);
        this.debianEnv = new DebianEnvironmentManager(this.context);
        try {
            ProotInstaller.refreshDns(this.context);
            ProotInstaller.startNetworkMonitor(this.context);
        } catch (Throwable ignored) {
        }

        backends.put("agy", new AgyBackend(engine));
        backends.put("opencode", new OpenCodeBackend(OpenCodeBackend.DEFAULT_URL, selectedEnvironmentRunner));
        backends.put("claude-code", new ClaudeCodeBackend(selectedEnvironmentRunner));
        backends.put("codex", new CodexBackend(selectedEnvironmentRunner, false));
    }

    private EnvironmentManager selectedEnv() {
        String kind = prefs.getString(KEY_ENV, "debian");
        return "termux".equals(kind) ? termuxEnv : debianEnv;
    }

    public synchronized String getStatusJson() {
        JSONObject o = new JSONObject();
        try {
            o.put("ok", true);
            o.put("product", "Anything-AI");
            o.put("version", VERSION);
            o.put("selectedEnvironment", selectedEnv().kind());
            JSONArray envs = new JSONArray();
            envs.put(termuxEnv.detect().toJson());
            envs.put(debianEnv.detect().toJson());
            o.put("environments", envs);
            JSONArray bs = new JSONArray();
            for (AgentBackend b : backends.values()) {
                JSONObject bo = new JSONObject();
                bo.put("id", b.id());
                bo.put("displayName", b.displayName());
                bo.put("enabled", b.enabled());
                bo.put("capabilities", b.capabilities().toJson());
                bo.put("availability", b.checkAvailability().toJson());
                bs.put(bo);
            }
            o.put("backends", bs);
            o.put("limitations", new JSONArray()
                    .put("AGY turns remain in the native Antigravity chat in this build.")
                    .put("OpenCode server start in the built-in Debian environment is experimental; SSE streaming and approvals are pending.")
                    .put("Codex is optional and disabled behind a feature flag (Phase 7)."));
        } catch (Exception e) {
            return JsonUtil.error(e.getMessage()).toString();
        }
        return o.toString();
    }

    public synchronized String setEnvironment(String kind) {
        if (!"termux".equals(kind) && !"debian".equals(kind)) {
            return JsonUtil.error("environment must be 'debian' or 'termux'").toString();
        }
        prefs.edit().putString(KEY_ENV, kind).apply();
        JSONObject o = JsonUtil.ok();
        try {
            o.put("selectedEnvironment", kind);
        } catch (Exception ignored) {}
        return o.toString();
    }

    public synchronized String getEnvironmentDiagnostics(String kind) {
        EnvironmentManager env = "termux".equals(kind) ? termuxEnv : debianEnv;
        return env.diagnostics().toString();
    }

    public synchronized String getCatalogJson(boolean refresh) {
        if (!refresh) {
            String cached = prefs.getString(KEY_CATALOG, "");
            if (cached != null && !cached.isEmpty()) {
                try {
                    JSONObject c = new JSONObject(cached);
                    c.put("cached", true);
                    return c.toString();
                } catch (Exception ignored) {}
            }
        }
        JSONObject o = new JSONObject();
        try {
            Map<String, AgentModel> merged = new LinkedHashMap<>();
            JSONArray backendErrors = new JSONArray();
            for (AgentBackend b : backends.values()) {
                if (!b.enabled()) continue;
                try {
                    List<AgentModel> models = b.getAvailableModels();
                    for (AgentModel m : models) merged.put(m.key(), m);
                } catch (Exception e) {
                    backendErrors.put(b.id() + ": " + e.getMessage());
                }
            }
            List<AgentModel> list = new ArrayList<>(merged.values());
            Collections.sort(list, new Comparator<AgentModel>() {
                @Override
                public int compare(AgentModel a, AgentModel b) {
                    int c = a.backendId.compareTo(b.backendId);
                    if (c != 0) return c;
                    c = a.providerId.compareTo(b.providerId);
                    if (c != 0) return c;
                    return a.displayName.compareToIgnoreCase(b.displayName);
                }
            });
            long now = System.currentTimeMillis();
            o.put("ok", true);
            o.put("version", VERSION);
            o.put("fetchedAtMs", now);
            o.put("cached", false);
            o.put("models", AgentModel.toJsonArray(list));
            o.put("errors", backendErrors);
            prefs.edit().putString(KEY_CATALOG, o.toString())
                    .putLong(KEY_CATALOG_AT, now).apply();
        } catch (Exception e) {
            return JsonUtil.error(e.getMessage()).toString();
        }
        return o.toString();
    }

    public synchronized String runPrompt(String backendId, String modelKey, String projectPath, String prompt) {
        if (prompt == null || prompt.trim().isEmpty()) {
            return JsonUtil.error("prompt is empty").toString();
        }
        if (prompt.length() > 200000) {
            return JsonUtil.error("prompt exceeds 200k character limit").toString();
        }
        AgentBackend backend = backends.get(backendId);
        if (backend == null) return JsonUtil.error("unknown backend: " + backendId).toString();
        if (!backend.enabled()) return JsonUtil.error("backend is disabled: " + backendId).toString();
        if (modelKey == null || !modelKey.startsWith(backendId + "|")) {
            return JsonUtil.error("model key does not belong to backend " + backendId).toString();
        }
        try {
            JSONObject res = backend.sendPrompt(modelKey, projectPath, prompt, null);
            res.put("backend", backendId);
            res.put("modelKey", modelKey);
            return res.toString();
        } catch (Exception e) {
            return JsonUtil.error(e.getMessage()).toString();
        }
    }

    public synchronized String startOpenCodeServer() {
        AgentBackend b = backends.get("opencode");
        if (b instanceof OpenCodeBackend) {
            return ((OpenCodeBackend) b).startServer().toString();
        }
        return JsonUtil.error("OpenCode backend unavailable").toString();
    }

    public synchronized String startDebianSetup(String options) {
        try {
            String opts = options == null ? "" : options.trim();
            StringBuilder safe = new StringBuilder();
            for (String item : opts.split(",")) {
                String t = item.trim();
                if (t.equals("git") || t.equals("python") || t.equals("node") || t.equals("tools") || t.equals("agents")) {
                    if (safe.length() > 0) safe.append(',');
                    safe.append(t);
                }
            }
            if (safe.length() == 0) safe.append("git,python,node,tools");
            ProotInstaller.start(context, "debian?opt=" + safe);
            return getDebianSetupStatusJson();
        } catch (Throwable e) {
            return JsonUtil.error(e.getMessage()).toString();
        }
    }

    public synchronized String getDebianSetupStatusJson() {
        try {
            JSONObject o = new JSONObject(ProotInstaller.statusJson());
            o.put("ok", true);
            o.put("installed", ProotInstaller.isInstalled(context, "debian"));
            o.put("distros", ProotInstaller.distrosJson());
            return o.toString();
        } catch (Exception e) {
            return JsonUtil.error(e.getMessage()).toString();
        }
    }

    public synchronized String getDiagnosticsJson() {
        JSONObject o = new JSONObject();
        try {
            o.put("ok", true);
            o.put("product", "Anything-AI");
            o.put("version", VERSION);
            o.put("selectedEnvironment", selectedEnv().kind());
            o.put("termux", termuxEnv.diagnostics());
            o.put("debian", debianEnv.diagnostics());
            JSONArray bs = new JSONArray();
            for (AgentBackend b : backends.values()) bs.put(b.diagnostics());
            o.put("backends", bs);
            o.put("catalogFetchedAtMs", prefs.getLong(KEY_CATALOG_AT, 0L));
        } catch (Exception e) {
            return JsonUtil.error(e.getMessage()).toString();
        }
        return o.toString();
    }

    public void shutdown() {
        for (AgentBackend b : backends.values()) {
            try { b.shutdown(); } catch (Exception ignored) {}
        }
    }
}
