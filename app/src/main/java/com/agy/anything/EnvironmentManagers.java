package com.agy.anything;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

/** Runs commands inside the app's own Android/Bionic userspace (used for native diagnostics). */
final class ProcessCommandRunner implements CommandRunner {

    @Override
    public CommandResult run(String[] argv, String cwd, long timeoutMs) {
        if (argv == null || argv.length == 0) {
            return new CommandResult(-1, "", "", false, "empty command");
        }
        Process process = null;
        final StringBuffer out = new StringBuffer();
        final StringBuffer err = new StringBuffer();
        try {
            ProcessBuilder pb = new ProcessBuilder(argv);
            if (cwd != null && !cwd.isEmpty()) {
                pb.directory(new File(cwd));
            }
            process = pb.start();
            final InputStream stdout = process.getInputStream();
            final InputStream stderr = process.getErrorStream();
            Thread tOut = drain(stdout, out, "anything-stdout");
            Thread tErr = drain(stderr, err, "anything-stderr");
            final Process fp = process;
            final AtomicBoolean timedOut = new AtomicBoolean(false);
            Thread watchdog = new Thread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Thread.sleep(Math.max(100L, timeoutMs));
                        if (fp.isAlive()) {
                            timedOut.set(true);
                            fp.destroy();
                        }
                    } catch (InterruptedException ignored) {
                    }
                }
            }, "anything-timeout");
            watchdog.setDaemon(true);
            watchdog.start();
            int code = process.waitFor();
            watchdog.interrupt();
            tOut.join(1500);
            tErr.join(1500);
            return new CommandResult(code, out.toString(), err.toString(), timedOut.get(), null);
        } catch (Exception e) {
            if (process != null) {
                try { process.destroy(); } catch (Exception ignored) {}
            }
            return new CommandResult(-1, out.toString(), err.toString(), false,
                    e.getClass().getSimpleName() + ": " + e.getMessage());
        }
    }

    private static Thread drain(final InputStream in, final StringBuffer sink, String name) {
        Thread t = new Thread(new Runnable() {
            @Override
            public void run() {
                byte[] buf = new byte[4096];
                int total = 0;
                try {
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        if (total < 262144) {
                            sink.append(new String(buf, 0, n, StandardCharsets.UTF_8));
                            total += n;
                        }
                    }
                } catch (Exception ignored) {
                }
            }
        }, name);
        t.setDaemon(true);
        t.start();
        return t;
    }
}

/**
 * Termux integration through the documented RUN_COMMAND service.
 * Requires Termux installed, com.termux.permission.RUN_COMMAND granted and
 * "allow-external-apps=true" in ~/.termux/termux.properties.
 */
final class TermuxCommandRunner implements CommandRunner {
    private final Context context;
    private final AtomicReference<String> lastError = new AtomicReference<>("");
    private int requestCounter = 1000;

    TermuxCommandRunner(Context context) {
        this.context = context.getApplicationContext();
    }

    boolean isInstalled() {
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo("com.termux", 0);
            return info != null;
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    public CommandResult run(String[] argv, String cwd, long timeoutMs) {
        if (!isInstalled()) {
            return new CommandResult(-1, "", "", false,
                    "Termux is not installed (com.termux not found)");
        }
        if (argv == null || argv.length < 2) {
            return new CommandResult(-1, "", "", false, "argv must be [program, args...]");
        }
        final int requestCode;
        synchronized (this) {
            requestCode = ++requestCounter;
        }
        final String action = "com.agy.anything.TERMUX_RESULT_" + requestCode;
        final CountDownLatch latch = new CountDownLatch(1);
        final AtomicReference<CommandResult> result = new AtomicReference<>();
        final BroadcastReceiver receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context ctx, Intent intent) {
                Bundle bundle = intent.getBundleExtra("com.termux.RUN_COMMAND_RESULT_BUNDLE");
                if (bundle == null) {
                    bundle = intent.getExtras();
                }
                String stdout = "";
                String stderr = "";
                String errmsg = "";
                int exitCode = -1;
                if (bundle != null) {
                    stdout = value(bundle, "stdout");
                    stderr = value(bundle, "stderr");
                    errmsg = value(bundle, "errmsg");
                    Object code = bundle.get("exitCode");
                    if (code instanceof Number) exitCode = ((Number) code).intValue();
                }
                String err = errmsg.isEmpty() ? null : errmsg;
                result.set(new CommandResult(exitCode, stdout, stderr, false, err));
                latch.countDown();
            }
        };
        try {
            context.registerReceiver(receiver, new IntentFilter(action));
            Intent cmd = new Intent();
            cmd.setClassName("com.termux", "com.termux.app.RunCommandService");
            cmd.putExtra("com.termux.RUN_COMMAND_PATH", argv[0]);
            String[] args = new String[argv.length - 1];
            System.arraycopy(argv, 1, args, 0, args.length);
            cmd.putExtra("com.termux.RUN_COMMAND_ARGUMENTS", args);
            if (cwd != null && !cwd.isEmpty()) {
                cmd.putExtra("com.termux.RUN_COMMAND_WORKDIR", cwd);
            }
            cmd.putExtra("com.termux.RUN_COMMAND_BACKGROUND", true);
            cmd.putExtra("com.termux.RUN_COMMAND_SESSION_ACTION", "0");
            Intent resultIntent = new Intent(action);
            resultIntent.setPackage(context.getPackageName());
            int flags = android.app.PendingIntent.FLAG_UPDATE_CURRENT;
            android.app.PendingIntent pending =
                    android.app.PendingIntent.getBroadcast(context, requestCode, resultIntent, flags);
            cmd.putExtra("com.termux.RUN_COMMAND_PENDING_INTENT", pending);
            context.startService(cmd);
            boolean got = latch.await(Math.max(200L, timeoutMs), TimeUnit.MILLISECONDS);
            if (!got) {
                lastError.set("timeout waiting for Termux result (check RUN_COMMAND permission and allow-external-apps=true)");
                return new CommandResult(-1, "", "", true, lastError.get());
            }
            CommandResult r = result.get();
            return r != null ? r : new CommandResult(-1, "", "", false, "no Termux result");
        } catch (Exception e) {
            lastError.set(e.getClass().getSimpleName() + ": " + e.getMessage());
            return new CommandResult(-1, "", "", false, lastError.get());
        } finally {
            try { context.unregisterReceiver(receiver); } catch (Exception ignored) {}
        }
    }

    private static String value(Bundle b, String key) {
        try {
            String s = b.getString(key);
            return s == null ? "" : s;
        } catch (Exception e) {
            return "";
        }
    }
}

final class TermuxEnvironmentManager implements EnvironmentManager {
    private final Context context;
    private final TermuxCommandRunner runner;

    TermuxEnvironmentManager(Context context) {
        this.context = context.getApplicationContext();
        this.runner = new TermuxCommandRunner(this.context);
    }

    @Override
    public String kind() {
        return "termux";
    }

    @Override
    public EnvironmentStatus detect() {
        boolean installed = runner.isInstalled();
        JSONObject details = new JSONObject();
        try {
            details.put("package", "com.termux");
            details.put("runCommandPermission", "com.termux.permission.RUN_COMMAND");
            details.put("externalAppsRequired", true);
        } catch (Exception ignored) {}
        if (!installed) {
            return new EnvironmentStatus("termux", false, false, "missing",
                    "Termux is not installed. Install Termux or choose Built-in Debian.", details);
        }
        return new EnvironmentStatus("termux", true, true, "detected",
                "Termux detected. The first command verifies RUN_COMMAND permission and allow-external-apps=true.",
                details);
    }

    @Override
    public JSONObject diagnostics() {
        JSONObject o = new JSONObject();
        try {
            EnvironmentStatus s = detect();
            o.put("status", s.toJson());
            if (runner.isInstalled()) {
                CommandResult r = runner.run(new String[]{
                        "/data/data/com.termux/files/usr/bin/bash", "-lc", "printf anything-ai-termux-ok"
                }, null, 6000L);
                o.put("probe", r.toJson());
            }
        } catch (Exception e) {
            try { o.put("error", String.valueOf(e.getMessage())); } catch (Exception ignored) {}
        }
        return o;
    }

    @Override
    public CommandRunner runner() {
        return runner;
    }
}

/**
 * Built-in Debian environment scaffold. The APK intentionally does not bundle a rootfs
 * or proot runtime; provisioning is a runtime download step (see docs/DEBIAN_SETUP.md).
 * Until a verified runtime is installed this manager reports "not_provisioned" honestly.
 */
final class DebianEnvironmentManager implements EnvironmentManager {
    private final Context context;
    private final ProcessCommandRunner appRunner = new ProcessCommandRunner();

    DebianEnvironmentManager(Context context) {
        this.context = context.getApplicationContext();
    }

    @Override
    public String kind() {
        return "debian";
    }

    File rootfsDir() {
        return new File(context.getFilesDir(), "anything/debian/rootfs");
    }

    File prootRuntimeDir() {
        return new File(context.getFilesDir(), "anything/debian/runtime");
    }

    @Override
    public EnvironmentStatus detect() {
        boolean rootfs = new File(rootfsDir(), "etc/debian_version").isFile();
        boolean runtime = new File(prootRuntimeDir(), "proot").isFile();
        boolean ready = rootfs && runtime;
        JSONObject details = new JSONObject();
        try {
            details.put("rootfs", rootfsDir().getAbsolutePath());
            details.put("rootfsPresent", rootfs);
            details.put("prootPresent", runtime);
            details.put("storageBytes", directorySize(rootfsDir()));
        } catch (Exception ignored) {}
        if (ready) {
            return new EnvironmentStatus("debian", true, true, "ready",
                    "Built-in Debian rootfs and proot runtime are installed.", details);
        }
        return new EnvironmentStatus("debian", false, false,
                rootfs || runtime ? "incomplete" : "not_provisioned",
                "Built-in Debian is not provisioned in this build. Runtime rootfs/proot download is tracked in docs/IMPLEMENTATION_PLAN.md Phase 2.",
                details);
    }

    @Override
    public JSONObject diagnostics() {
        JSONObject o = new JSONObject();
        try {
            o.put("status", detect().toJson());
            o.put("note", "No rootfs or proot binary is bundled in the APK.");
        } catch (Exception ignored) {}
        return o;
    }

    @Override
    public CommandRunner runner() {
        return new CommandRunner() {
            @Override
            public CommandResult run(String[] argv, String cwd, long timeoutMs) {
                EnvironmentStatus s = detect();
                if (!s.ready) {
                    return new CommandResult(-1, "", "", false,
                            "Debian environment is not provisioned: " + s.message);
                }
                String[] wrapped = new String[argv.length + 7];
                wrapped[0] = new File(prootRuntimeDir(), "proot").getAbsolutePath();
                wrapped[1] = "-0";
                wrapped[2] = "-r";
                wrapped[3] = rootfsDir().getAbsolutePath();
                wrapped[4] = "-w";
                wrapped[5] = "/root";
                wrapped[6] = "--";
                System.arraycopy(argv, 0, wrapped, 7, argv.length);
                return appRunner.run(wrapped, null, timeoutMs);
            }
        };
    }

    private static long directorySize(File f) {
        if (f == null || !f.exists()) return 0L;
        if (f.isFile()) return f.length();
        long total = 0L;
        File[] kids = f.listFiles();
        if (kids != null) {
            for (File k : kids) total += directorySize(k);
        }
        return total;
    }
}
