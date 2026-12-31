package com.agy.anything;

import com.agy.bridge.EngineBridge;

import org.json.JSONArray;
import org.json.JSONObject;

import javax.net.ssl.HostnameVerifier;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSession;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

/** Google Antigravity (AGY) adapter: embedded core engine plus optional `agy` CLI execution. */
final class AgyBackend implements AgentBackend {
    private final EngineBridge engine;
    private final CommandRunner runner;

    AgyBackend(EngineBridge engine, CommandRunner runner) {
        this.engine = engine;
        this.runner = runner;
    }

    @Override public String id() { return "agy"; }
    @Override public String displayName() { return "Antigravity (AGY)"; }
    @Override public boolean enabled() { return true; }

    @Override
    public BackendCapabilities capabilities() {
        return new BackendCapabilities(true, true, true, true, true, true, true, true);
    }

    @Override
    public BackendAvailability checkAvailability() {
        if (engine != null && engine.isReady()) {
            return new BackendAvailability(true, "ready", "Antigravity engine is running on loopback.");
        }
        if (runner != null) {
            CommandResult r = runner.run(new String[]{"agy", "--version"}, null, 3500);
            if (r.ok() && !r.stdout.trim().isEmpty()) {
                return new BackendAvailability(true, "cli_ready", "Antigravity CLI detected: " + r.stdout.trim());
            }
        }
        return new BackendAvailability(false, "starting", "Antigravity engine is not ready yet.");
    }

    @Override
    public List<AgentModel> getAvailableModels() {
        List<AgentModel> out = new ArrayList<>();
        if (engine != null && engine.isReady()) {
            try {
                String base = engine.getBaseUrl();
                if (base != null && base.startsWith("https://127.0.0.1:")) {
                    JSONObject body = new JSONObject();
                    JSONObject resp = LoopbackJson.post(base + "/v1internal:fetchAvailableModels",
                            engine.getCsrfToken(), body, 6000);
                    collectModels(resp, out, 0);
                }
            } catch (Exception ignored) {
            }
        }
        if (out.isEmpty() && runner != null) {
            // Modified AGY CLI bridge: discover live models from the installed `agy` CLI.
            CommandResult r = runner.run(new String[]{"agy", "models"}, null, 12000);
            if (r.ok()) {
                String[] lines = r.stdout.split("\\r?\\n");
                for (String line : lines) {
                    String t = line.trim();
                    if (t.isEmpty() || t.startsWith("Fetching")) continue;
                    String[] cols = t.split("\\t");
                    if (cols.length >= 2) {
                        String id = cols[0].trim();
                        String label = cols[1].trim();
                        if (!id.isEmpty() && !id.contains(" ")) {
                            out.add(new AgentModel("agy", "antigravity", id, "", label,
                                    true, false, "cli_managed", new JSONObject()));
                        }
                    }
                }
            }
        }
        return out;
    }

    private void collectModels(Object node, List<AgentModel> out, int depth) {
        if (node == null || depth > 6) return;
        if (node instanceof JSONObject) {
            JSONObject o = (JSONObject) node;
            JSONObject models = o.optJSONObject("models");
            if (models != null) {
                Iterator<String> keys = models.keys();
                while (keys.hasNext()) {
                    String key = keys.next();
                    JSONObject m = models.optJSONObject(key);
                    if (m == null) continue;
                    String display = m.optString("displayName", m.optString("name", key));
                    JSONObject meta = new JSONObject();
                    try {
                        if (m.has("maxTokens")) meta.put("maxTokens", m.opt("maxTokens"));
                        if (m.has("supportsThinking")) meta.put("supportsThinking", m.opt("supportsThinking"));
                        if (m.has("supportsImages")) meta.put("supportsImages", m.opt("supportsImages"));
                    } catch (Exception ignored) {}
                    out.add(new AgentModel("agy", "antigravity", key, "", display,
                            true, false, "signed_in_or_engine", meta));
                }
                return;
            }
            JSONArray arr = o.optJSONArray("models");
            if (arr != null) {
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject m = arr.optJSONObject(i);
                    if (m == null) continue;
                    String id = m.optString("id", m.optString("model", ""));
                    if (id.isEmpty()) continue;
                    out.add(new AgentModel("agy", "antigravity", id, "", m.optString("displayName", id),
                            true, false, "signed_in_or_engine", new JSONObject()));
                }
                return;
            }
            Iterator<String> it = o.keys();
            while (it.hasNext()) {
                Object child = o.opt(it.next());
                if (child instanceof JSONObject || child instanceof JSONArray) {
                    collectModels(child, out, depth + 1);
                }
            }
        } else if (node instanceof JSONArray) {
            JSONArray a = (JSONArray) node;
            for (int i = 0; i < a.length(); i++) {
                Object child = a.opt(i);
                if (child instanceof JSONObject || child instanceof JSONArray) {
                    collectModels(child, out, depth + 1);
                }
            }
        }
    }

    @Override
    public JSONObject sendPrompt(String modelKey, String projectPath, String prompt, String sessionId) {
        if (runner == null) {
            return JsonUtil.error("No environment runner is available. Open the Antigravity workspace view for AGY turns.");
        }
        String model = "";
        String[] parts = modelKey == null ? new String[0] : modelKey.split("\\|", -1);
        if (parts.length >= 3) model = parts[2];
        List<String> argv = new ArrayList<>();
        argv.add("agy");
        argv.add("-p");
        argv.add(prompt);
        argv.add("--output-format");
        argv.add("json");
        if (!model.isEmpty() && model.matches("[A-Za-z0-9._:/-]+")) {
            argv.add("--model");
            argv.add(model);
        }
        CommandResult r = runner.run(argv.toArray(new String[0]), projectPath, 180000);
        if (!r.ok()) {
            String detail = r.error != null ? r.error : (r.stderr.trim().isEmpty() ? r.stdout.trim() : r.stderr.trim());
            return JsonUtil.error("Antigravity CLI is not available in the selected environment" +
                    (detail.isEmpty() ? "" : ": " + detail) +
                    ". Install/use the AGY CLI in that environment, or open the Antigravity workspace view.");
        }
        String text = r.stdout.trim();
        try {
            JSONObject parsed = new JSONObject(text);
            String outText = parsed.optString("result", "");
            if (outText.isEmpty()) {
                Object resp = parsed.opt("response");
                if (resp instanceof JSONObject) {
                    JSONObject ro = (JSONObject) resp;
                    outText = ro.optString("text", ro.optString("result", ""));
                    if (outText.isEmpty() && ro.has("candidates")) {
                        outText = ro.getJSONArray("candidates").optJSONObject(0) != null
                                ? ro.getJSONArray("candidates").optJSONObject(0).toString() : "";
                    }
                }
            }
            if (outText.isEmpty()) outText = text;
            JSONObject out = JsonUtil.ok();
            out.put("backend", "agy");
            out.put("text", outText);
            return out;
        } catch (Exception ignored) {
            JSONObject out = JsonUtil.ok();
            try {
                out.put("backend", "agy");
                out.put("text", text);
            } catch (Exception ignored2) {}
            return out;
        }
    }

    @Override
    public JSONObject diagnostics() {
        JSONObject o = new JSONObject();
        try {
            o.put("backend", id());
            o.put("availability", checkAvailability().toJson());
            o.put("modelCount", getAvailableModels().size());
            o.put("cliExecution", runner != null);
        } catch (Exception ignored) {}
        return o;
    }

    @Override public void shutdown() {}
}

/** OpenCode adapter: official headless HTTP server (/config/providers, /session). */
final class OpenCodeBackend implements AgentBackend {
    static final String DEFAULT_URL = "http://127.0.0.1:4096";
    private final String baseUrl;
    private final CommandRunner runner;
    private volatile String lastError = "";

    OpenCodeBackend(String baseUrl, CommandRunner runner) {
        this.baseUrl = (baseUrl == null || baseUrl.isEmpty()) ? DEFAULT_URL : trimSlash(baseUrl);
        this.runner = runner;
    }

    private static String trimSlash(String s) {
        return s.endsWith("/") ? s.substring(0, s.length() - 1) : s;
    }

    @Override public String id() { return "opencode"; }
    @Override public String displayName() { return "OpenCode"; }
    @Override public boolean enabled() { return true; }

    @Override
    public BackendCapabilities capabilities() {
        return new BackendCapabilities(true, true, true, true, true, true, true, false);
    }

    @Override
    public BackendAvailability checkAvailability() {
        try {
            JSONObject health = HttpJson.get(baseUrl + "/config/providers", 1600);
            if (health != null) {
                return new BackendAvailability(true, "ready", "OpenCode server reachable at " + baseUrl);
            }
        } catch (Exception e) {
            lastError = e.getClass().getSimpleName() + ": " + e.getMessage();
        }
        if (runner != null) {
            CommandResult r = runner.run(new String[]{"opencode", "--version"}, null, 3500);
            if (r.ok() && !r.stdout.trim().isEmpty()) {
                return new BackendAvailability(false, "server_not_running",
                        "OpenCode CLI installed (" + r.stdout.trim() + ") but server is not running at " + baseUrl);
            }
        }
        return new BackendAvailability(false, "not_installed",
                "OpenCode is not reachable. Install it in the selected environment and start `opencode serve`.");
    }

    @Override
    public List<AgentModel> getAvailableModels() {
        List<AgentModel> out = new ArrayList<>();
        JSONObject resp = null;
        try {
            resp = HttpJson.get(baseUrl + "/config/providers", 5000);
            if (resp == null) resp = HttpJson.get(baseUrl + "/provider", 5000);
        } catch (Exception e) {
            lastError = e.getMessage();
            return out;
        }
        if (resp == null) return out;
        JSONObject providersObj = resp.optJSONObject("providers");
        JSONArray providers = resp.optJSONArray("providers");
        List<JSONObject> plist = new ArrayList<>();
        if (providers != null) {
            plist.addAll(JsonUtil.asObjectList(providers));
        } else if (providersObj != null) {
            Iterator<String> keys = providersObj.keys();
            while (keys.hasNext()) {
                String id = keys.next();
                JSONObject p = providersObj.optJSONObject(id);
                if (p == null) continue;
                try {
                    if (!p.has("id")) p.put("id", id);
                } catch (Exception ignored) {}
                plist.add(p);
            }
        }
        for (JSONObject p : plist) {
            String providerId = p.optString("id", p.optString("name", ""));
            if (providerId.isEmpty()) continue;
            String providerName = p.optString("name", providerId);
            JSONObject modelsObj = p.optJSONObject("models");
            JSONArray modelsArr = p.optJSONArray("models");
            List<JSONObject> mlist = new ArrayList<>();
            if (modelsArr != null) {
                mlist.addAll(JsonUtil.asObjectList(modelsArr));
            } else if (modelsObj != null) {
                Iterator<String> mk = modelsObj.keys();
                while (mk.hasNext()) {
                    String mid = mk.next();
                    JSONObject m = modelsObj.optJSONObject(mid);
                    if (m == null) continue;
                    try {
                        if (!m.has("id")) m.put("id", mid);
                    } catch (Exception ignored) {}
                    mlist.add(m);
                }
            }
            for (JSONObject m : mlist) {
                String modelId = m.optString("id", "");
                if (modelId.isEmpty()) continue;
                String display = m.optString("name", modelId);
                boolean free = isFree(m);
                JSONObject meta = new JSONObject();
                try {
                    meta.put("providerName", providerName);
                    if (m.has("cost")) meta.put("cost", m.opt("cost"));
                    if (m.has("limit")) meta.put("limit", m.opt("limit"));
                    if (m.has("capabilities")) meta.put("capabilities", m.opt("capabilities"));
                    if (m.has("reasoning")) meta.put("reasoning", m.opt("reasoning"));
                    if (m.has("tool_call")) meta.put("tool_call", m.opt("tool_call"));
                } catch (Exception ignored) {}
                out.add(new AgentModel("opencode", providerId, modelId, "", providerName + " / " + display,
                        true, free, "server_configured", meta));
            }
        }
        return out;
    }

    private static boolean isFree(JSONObject m) {
        JSONObject cost = m.optJSONObject("cost");
        if (cost == null) return false;
        double in = cost.optDouble("input", -1);
        double out = cost.optDouble("output", -1);
        return in == 0.0 && out == 0.0;
    }

    @Override
    public JSONObject sendPrompt(String modelKey, String projectPath, String prompt, String sessionId) {
        try {
            String[] parts = modelKey.split("\\|", -1);
            if (parts.length < 3) return JsonUtil.error("invalid OpenCode model key");
            String providerId = parts[1];
            String modelId = parts[2];
            JSONObject sessionResp;
            String sid = sessionId;
            if (sid == null || sid.isEmpty()) {
                JSONObject sessBody = new JSONObject();
                sessBody.put("title", "Anything-AI");
                sessionResp = HttpJson.post(baseUrl + "/session", sessBody, 8000);
                if (sessionResp == null) return JsonUtil.error("OpenCode session creation failed: " + lastError);
                sid = sessionResp.optString("id", "");
                if (sid.isEmpty()) return JsonUtil.error("OpenCode did not return a session id");
            }
            JSONObject body = new JSONObject();
            JSONObject model = new JSONObject();
            model.put("providerID", providerId);
            model.put("modelID", modelId);
            body.put("model", model);
            JSONArray ps = new JSONArray();
            JSONObject textPart = new JSONObject();
            textPart.put("type", "text");
            textPart.put("text", prompt);
            ps.put(textPart);
            body.put("parts", ps);
            JSONObject resp = HttpJson.post(baseUrl + "/session/" + sid + "/message", body, 120000);
            if (resp == null) return JsonUtil.error("OpenCode message failed: " + lastError);
            StringBuilder text = new StringBuilder();
            JSONArray outParts = resp.optJSONArray("parts");
            if (outParts != null) {
                for (int i = 0; i < outParts.length(); i++) {
                    JSONObject p = outParts.optJSONObject(i);
                    if (p == null) continue;
                    if ("text".equals(p.optString("type"))) {
                        text.append(p.optString("text", ""));
                    }
                }
            }
            if (text.length() == 0 && resp.has("text")) text.append(resp.optString("text", ""));
            JSONObject out = JsonUtil.ok();
            out.put("backend", "opencode");
            out.put("sessionId", sid);
            out.put("text", text.toString());
            return out;
        } catch (Exception e) {
            return JsonUtil.error("OpenCode error: " + e.getMessage());
        }
    }

    JSONObject startServer() {
        if (runner == null) return JsonUtil.error("no command runner available");
        CommandResult r = runner.run(new String[]{
                "sh", "-lc", "nohup opencode serve --port 4096 --hostname 127.0.0.1 >/dev/null 2>&1 &"
        }, null, 6000);
        JSONObject o = JsonUtil.ok();
        try {
            o.put("detail", r.toJson());
            o.put("hint", "If OpenCode is installed in this environment, wait a few seconds and refresh the catalog.");
        } catch (Exception ignored) {}
        return o;
    }

    @Override
    public JSONObject diagnostics() {
        JSONObject o = new JSONObject();
        try {
            o.put("backend", id());
            o.put("baseUrl", baseUrl);
            o.put("availability", checkAvailability().toJson());
            o.put("modelCount", getAvailableModels().size());
            if (!lastError.isEmpty()) o.put("lastError", lastError);
        } catch (Exception ignored) {}
        return o;
    }

    @Override public void shutdown() {}
}

/** Claude Code adapter: detects the CLI and drives documented non-interactive stream-json. */
final class ClaudeCodeBackend implements AgentBackend {
    private final CommandRunner runner;
    private volatile String lastError = "";

    ClaudeCodeBackend(CommandRunner runner) {
        this.runner = runner;
    }

    @Override public String id() { return "claude-code"; }
    @Override public String displayName() { return "Claude Code"; }
    @Override public boolean enabled() { return true; }

    @Override
    public BackendCapabilities capabilities() {
        return new BackendCapabilities(true, true, true, true, true, true, false, true);
    }

    @Override
    public BackendAvailability checkAvailability() {
        if (runner == null) return new BackendAvailability(false, "unavailable", "No environment runner");
        CommandResult r = runner.run(new String[]{"claude", "--version"}, null, 4000);
        if (r.ok() && !r.stdout.trim().isEmpty()) {
            return new BackendAvailability(true, "ready", "Claude Code " + r.stdout.trim());
        }
        lastError = r.error != null ? r.error : r.stderr.trim();
        return new BackendAvailability(false, "not_installed",
                "Claude Code CLI not found in the selected environment." +
                        (lastError.isEmpty() ? "" : " (" + lastError + ")"));
    }

    @Override
    public List<AgentModel> getAvailableModels() {
        List<AgentModel> out = new ArrayList<>();
        BackendAvailability a = checkAvailability();
        if (!a.available) return out;
        // Claude Code exposes model aliases rather than a provider catalog endpoint.
        String[] aliases = {"sonnet", "opus", "haiku"};
        for (String alias : aliases) {
            JSONObject meta = new JSONObject();
            try { meta.put("alias", alias); } catch (Exception ignored) {}
            out.add(new AgentModel("claude-code", "anthropic", alias, "", "Claude Code (" + alias + ")",
                    true, false, "cli_managed", meta));
        }
        return out;
    }

    @Override
    public JSONObject sendPrompt(String modelKey, String projectPath, String prompt, String sessionId) {
        if (runner == null) return JsonUtil.error("no command runner available");
        String model = "";
        String[] parts = modelKey == null ? new String[0] : modelKey.split("\\|", -1);
        if (parts.length >= 3) model = parts[2];
        List<String> argv = new ArrayList<>();
        argv.add("claude");
        argv.add("-p");
        argv.add(prompt);
        argv.add("--output-format");
        argv.add("json");
        if (!model.isEmpty()) {
            argv.add("--model");
            argv.add(model);
        }
        CommandResult r = runner.run(argv.toArray(new String[0]), projectPath, 180000);
        if (!r.ok()) {
            return JsonUtil.error("Claude Code failed: " + (r.error != null ? r.error : r.stderr.trim()));
        }
        String text = r.stdout.trim();
        try {
            JSONObject parsed = new JSONObject(text);
            String result = parsed.optString("result", "");
            JSONObject out = JsonUtil.ok();
            out.put("backend", "claude-code");
            out.put("text", result.isEmpty() ? text : result);
            out.put("sessionId", parsed.optString("session_id", ""));
            return out;
        } catch (Exception ignored) {
            JSONObject out = JsonUtil.ok();
            try {
                out.put("backend", "claude-code");
                out.put("text", text);
            } catch (Exception ignored2) {}
            return out;
        }
    }

    @Override
    public JSONObject diagnostics() {
        JSONObject o = new JSONObject();
        try {
            o.put("backend", id());
            o.put("availability", checkAvailability().toJson());
            o.put("modelCount", getAvailableModels().size());
        } catch (Exception ignored) {}
        return o;
    }

    @Override public void shutdown() {}
}

/** Optional Codex adapter placeholder behind an explicit feature flag; never fakes availability. */
final class CodexBackend implements AgentBackend {
    private final CommandRunner runner;
    private final boolean featureEnabled;

    CodexBackend(CommandRunner runner, boolean featureEnabled) {
        this.runner = runner;
        this.featureEnabled = featureEnabled;
    }

    @Override public String id() { return "codex"; }
    @Override public String displayName() { return "OpenAI Codex"; }
    @Override public boolean enabled() { return featureEnabled; }

    @Override
    public BackendCapabilities capabilities() {
        return new BackendCapabilities(true, true, true, true, true, true, false, true);
    }

    @Override
    public BackendAvailability checkAvailability() {
        if (!featureEnabled) {
            return new BackendAvailability(false, "disabled_by_feature_flag",
                    "Codex integration is optional and disabled in this build (Phase 7).");
        }
        if (runner == null) return new BackendAvailability(false, "unavailable", "No environment runner");
        CommandResult r = runner.run(new String[]{"codex", "--version"}, null, 4000);
        if (r.ok()) return new BackendAvailability(true, "experimental", "Codex detected; app-server adapter pending.");
        return new BackendAvailability(false, "not_installed", "Codex CLI not found in the selected environment.");
    }

    @Override public List<AgentModel> getAvailableModels() { return new ArrayList<>(); }

    @Override
    public JSONObject sendPrompt(String modelKey, String projectPath, String prompt, String sessionId) {
        return JsonUtil.error("Codex is optional and disabled in this build.");
    }

    @Override
    public JSONObject diagnostics() {
        JSONObject o = new JSONObject();
        try {
            o.put("backend", id());
            o.put("enabled", featureEnabled);
            o.put("availability", checkAvailability().toJson());
        } catch (Exception ignored) {}
        return o;
    }

    @Override public void shutdown() {}
}

/** Minimal HTTP JSON helper; never logs URLs with credentials or response secrets. */
final class HttpJson {
    private HttpJson() {}

    static JSONObject get(String url, int timeoutMs) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(timeoutMs);
        c.setReadTimeout(timeoutMs);
        c.setRequestMethod("GET");
        c.setRequestProperty("Accept", "application/json");
        try {
            int code = c.getResponseCode();
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            String body = read(in);
            if (code >= 400) throw new IllegalStateException("HTTP " + code);
            return body.trim().isEmpty() ? new JSONObject() : new JSONObject(body);
        } finally {
            c.disconnect();
        }
    }

    static JSONObject post(String url, JSONObject body, int timeoutMs) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(Math.min(timeoutMs, 10000));
        c.setReadTimeout(timeoutMs);
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "application/json");
        byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
        try {
            OutputStream os = c.getOutputStream();
            os.write(bytes);
            os.flush();
            os.close();
            int code = c.getResponseCode();
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            String resp = read(in);
            if (code >= 400) throw new IllegalStateException("HTTP " + code + ": " + trim(resp));
            return resp.trim().isEmpty() ? new JSONObject() : new JSONObject(resp);
        } finally {
            c.disconnect();
        }
    }

    static String read(InputStream in) throws Exception {
        if (in == null) return "";
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        int total = 0;
        while ((n = in.read(buf)) != -1) {
            if (total < 1024 * 1024) {
                bos.write(buf, 0, n);
                total += n;
            }
        }
        in.close();
        return new String(bos.toByteArray(), StandardCharsets.UTF_8);
    }

    private static String trim(String s) {
        if (s == null) return "";
        return s.length() > 300 ? s.substring(0, 300) : s;
    }
}

/** Loopback HTTPS helper for the existing Antigravity core (127.0.0.1 only). */
final class LoopbackJson {
    private LoopbackJson() {}

    static JSONObject post(String url, String csrfToken, JSONObject body, int timeoutMs) throws Exception {
        URL u = new URL(url);
        if (!"127.0.0.1".equals(u.getHost()) && !"localhost".equals(u.getHost())) {
            throw new SecurityException("loopback helper refuses non-loopback host");
        }
        HttpsURLConnection c = (HttpsURLConnection) u.openConnection();
        SSLContext sc = SSLContext.getInstance("TLS");
        sc.init(null, new TrustManager[]{new X509TrustManager() {
            public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
            public void checkClientTrusted(X509Certificate[] chain, String authType) {}
            public void checkServerTrusted(X509Certificate[] chain, String authType) {}
        }}, new java.security.SecureRandom());
        c.setSSLSocketFactory(sc.getSocketFactory());
        c.setHostnameVerifier(new HostnameVerifier() {
            public boolean verify(String hostname, SSLSession session) {
                return "127.0.0.1".equals(hostname) || "localhost".equals(hostname);
            }
        });
        c.setConnectTimeout(timeoutMs);
        c.setReadTimeout(timeoutMs);
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "application/json");
        if (csrfToken != null && !csrfToken.isEmpty()) {
            c.setRequestProperty("x-codeium-csrf-token", csrfToken);
        }
        try {
            OutputStream os = c.getOutputStream();
            os.write(body.toString().getBytes(StandardCharsets.UTF_8));
            os.flush();
            os.close();
            int code = c.getResponseCode();
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            String resp = HttpJson.read(in);
            if (code >= 400) throw new IllegalStateException("HTTP " + code);
            return resp.trim().isEmpty() ? new JSONObject() : new JSONObject(resp);
        } finally {
            c.disconnect();
        }
    }
}
