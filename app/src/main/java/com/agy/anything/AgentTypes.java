package com.agy.anything;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Canonical Anything-AI domain types shared by every agent backend adapter.
 * All identifiers are stable routing keys; display names are never used for routing.
 */
final class AgentModel {
    final String backendId;
    final String providerId;
    final String modelId;
    final String variant;
    final String displayName;
    final boolean available;
    final boolean free;
    final String authState;
    final JSONObject metadata;

    AgentModel(String backendId, String providerId, String modelId, String variant,
               String displayName, boolean available, boolean free, String authState,
               JSONObject metadata) {
        this.backendId = backendId;
        this.providerId = providerId;
        this.modelId = modelId;
        this.variant = variant == null ? "" : variant;
        this.displayName = displayName == null ? modelId : displayName;
        this.available = available;
        this.free = free;
        this.authState = authState == null ? "unknown" : authState;
        this.metadata = metadata == null ? new JSONObject() : metadata;
    }

    /** Unambiguous routing key: backend|provider|model|variant. */
    String key() {
        return backendId + "|" + providerId + "|" + modelId + "|" + variant;
    }

    JSONObject toJson() {
        JSONObject o = new JSONObject();
        try {
            o.put("key", key());
            o.put("backend", backendId);
            o.put("provider", providerId);
            o.put("model", modelId);
            o.put("variant", variant);
            o.put("displayName", displayName);
            o.put("available", available);
            o.put("free", free);
            o.put("authState", authState);
            o.put("metadata", metadata);
        } catch (Exception ignored) {
        }
        return o;
    }

    static JSONArray toJsonArray(List<AgentModel> models) {
        JSONArray arr = new JSONArray();
        for (AgentModel m : models) {
            arr.put(m.toJson());
        }
        return arr;
    }
}

final class BackendCapabilities {
    final boolean streaming;
    final boolean tools;
    final boolean approvals;
    final boolean sessions;
    final boolean resume;
    final boolean usage;
    final boolean thinkingVariants;
    final boolean planMode;

    BackendCapabilities(boolean streaming, boolean tools, boolean approvals, boolean sessions,
                        boolean resume, boolean usage, boolean thinkingVariants, boolean planMode) {
        this.streaming = streaming;
        this.tools = tools;
        this.approvals = approvals;
        this.sessions = sessions;
        this.resume = resume;
        this.usage = usage;
        this.thinkingVariants = thinkingVariants;
        this.planMode = planMode;
    }

    JSONObject toJson() {
        JSONObject o = new JSONObject();
        try {
            o.put("streaming", streaming);
            o.put("tools", tools);
            o.put("approvals", approvals);
            o.put("sessions", sessions);
            o.put("resume", resume);
            o.put("usage", usage);
            o.put("thinkingVariants", thinkingVariants);
            o.put("planMode", planMode);
        } catch (Exception ignored) {
        }
        return o;
    }
}

final class BackendAvailability {
    final boolean available;
    final String state;
    final String message;

    BackendAvailability(boolean available, String state, String message) {
        this.available = available;
        this.state = state == null ? "unknown" : state;
        this.message = message == null ? "" : message;
    }

    JSONObject toJson() {
        JSONObject o = new JSONObject();
        try {
            o.put("available", available);
            o.put("state", state);
            o.put("message", message);
        } catch (Exception ignored) {
        }
        return o;
    }
}

final class AgentSession {
    final String backendId;
    final String nativeSessionId;
    final String projectPath;
    final String modelKey;
    String status;
    String lastError;

    AgentSession(String backendId, String nativeSessionId, String projectPath, String modelKey) {
        this.backendId = backendId;
        this.nativeSessionId = nativeSessionId;
        this.projectPath = projectPath;
        this.modelKey = modelKey;
        this.status = "idle";
    }

    JSONObject toJson() {
        JSONObject o = new JSONObject();
        try {
            o.put("backend", backendId);
            o.put("nativeSessionId", nativeSessionId);
            o.put("projectPath", projectPath);
            o.put("modelKey", modelKey);
            o.put("status", status);
            if (lastError != null) o.put("lastError", lastError);
        } catch (Exception ignored) {
        }
        return o;
    }
}

final class CommandResult {
    final int exitCode;
    final String stdout;
    final String stderr;
    final boolean timedOut;
    final String error;

    CommandResult(int exitCode, String stdout, String stderr, boolean timedOut, String error) {
        this.exitCode = exitCode;
        this.stdout = stdout == null ? "" : stdout;
        this.stderr = stderr == null ? "" : stderr;
        this.timedOut = timedOut;
        this.error = error;
    }

    boolean ok() {
        return !timedOut && error == null && exitCode == 0;
    }

    JSONObject toJson() {
        JSONObject o = new JSONObject();
        try {
            o.put("exitCode", exitCode);
            o.put("timedOut", timedOut);
            o.put("ok", ok());
            o.put("stdout", trim(stdout));
            o.put("stderr", trim(stderr));
            if (error != null) o.put("error", error);
        } catch (Exception ignored) {
        }
        return o;
    }

    private static String trim(String s) {
        return s.length() > 4000 ? s.substring(0, 4000) + "\n...truncated" : s;
    }
}

final class EnvironmentStatus {
    final String kind;
    final boolean installed;
    final boolean ready;
    final String state;
    final String message;
    final JSONObject details;

    EnvironmentStatus(String kind, boolean installed, boolean ready, String state, String message,
                      JSONObject details) {
        this.kind = kind;
        this.installed = installed;
        this.ready = ready;
        this.state = state == null ? "unknown" : state;
        this.message = message == null ? "" : message;
        this.details = details == null ? new JSONObject() : details;
    }

    JSONObject toJson() {
        JSONObject o = new JSONObject();
        try {
            o.put("kind", kind);
            o.put("installed", installed);
            o.put("ready", ready);
            o.put("state", state);
            o.put("message", message);
            o.put("details", details);
        } catch (Exception ignored) {
        }
        return o;
    }
}

final class JsonUtil {
    private JsonUtil() {}

    static JSONObject error(String message) {
        JSONObject o = new JSONObject();
        try {
            o.put("ok", false);
            o.put("error", message == null ? "unknown error" : message);
        } catch (Exception ignored) {
        }
        return o;
    }

    static JSONObject ok() {
        JSONObject o = new JSONObject();
        try {
            o.put("ok", true);
        } catch (Exception ignored) {
        }
        return o;
    }

    static List<JSONObject> asObjectList(JSONArray arr) {
        List<JSONObject> out = new ArrayList<>();
        if (arr == null) return out;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o != null) out.add(o);
        }
        return out;
    }
}
