/* Anything-AI unified agent panel.
 * Injected into the Antigravity WebView without modifying the existing chat bundle.
 * All backend/model data comes from AndroidBridge (native adapters); nothing is faked.
 */
(function () {
  'use strict';

  var STYLE_ID = 'anything-ai-style';
  var ROOT_ID = 'anything-ai-root';
  if (document.getElementById(STYLE_ID) || window.__anythingAiLoaded) return;
  window.__anythingAiLoaded = true;

  var bridge = (window.Android && typeof window.Android.anythingGetStatus === 'function') ? window.Android : null;
  var state = {
    open: false,
    status: null,
    catalog: null,
    selected: null,
    env: localStorage.getItem('anything_ai_env') || 'debian',
    query: '',
    project: localStorage.getItem('anything_ai_project') || '',
    prompt: '',
    output: '',
    busy: false,
    diagnostics: null,
    backendFilter: 'all',
    debianStatus: null,
    debianTimer: null
  };

  var css = [
    '#' + ROOT_ID + '{position:fixed;right:16px;bottom:18px;z-index:2147483000;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#e2e8f0}',
    '#anything-ai-fab{display:flex;align-items:center;gap:8px;border:1px solid rgba(56,189,248,.45);background:linear-gradient(135deg,#0b1020 0%,#111827 100%);color:#e2e8f0;border-radius:999px;padding:10px 14px;font-size:13px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.45);cursor:pointer}',
    '#anything-ai-fab .aa-dot{width:8px;height:8px;border-radius:50%;background:#22d3ee;box-shadow:0 0 10px #22d3ee}',
    '#anything-ai-panel{position:fixed;right:12px;bottom:68px;width:min(430px,calc(100vw - 24px));max-height:min(78vh,760px);display:none;flex-direction:column;background:#0b1020;border:1px solid #1e293b;border-radius:18px;box-shadow:0 24px 70px rgba(0,0,0,.6);overflow:hidden}',
    '#anything-ai-panel.open{display:flex}',
    '.aa-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid #1e293b;background:radial-gradient(120% 140% at 0% 0%,rgba(56,189,248,.16),transparent 55%)}',
    '.aa-brand{display:flex;align-items:center;gap:10px;min-width:0}',
    '.aa-mark{width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,#38bdf8,#8b5cf6);display:flex;align-items:center;justify-content:center;font-weight:800;color:#06111f;font-size:15px;flex:none}',
    '.aa-title{font-size:14px;font-weight:700;letter-spacing:.01em}',
    '.aa-sub{font-size:11px;color:#94a3b8;margin-top:2px}',
    '.aa-icon-btn{border:1px solid #1e293b;background:#111827;color:#cbd5e1;border-radius:10px;width:30px;height:30px;cursor:pointer;font-size:15px;line-height:1}',
    '.aa-body{padding:14px 16px;overflow:auto;display:flex;flex-direction:column;gap:14px}',
    '.aa-section{border:1px solid #1e293b;background:#0f172a;border-radius:14px;padding:12px}',
    '.aa-section h4{margin:0 0 8px;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#94a3b8;font-weight:700}',
    '.aa-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
    '.aa-env-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.aa-env{border:1px solid #1e293b;background:#0b1220;border-radius:11px;padding:10px;cursor:pointer;text-align:left;color:#e2e8f0}',
    '.aa-env.active{border-color:#38bdf8;box-shadow:0 0 0 1px rgba(56,189,248,.35) inset}',
    '.aa-env strong{display:block;font-size:12px}',
    '.aa-env span{display:block;font-size:11px;color:#94a3b8;margin-top:3px;line-height:1.35}',
    '.aa-note{font-size:11px;color:#94a3b8;line-height:1.4}',
    '.aa-backends{display:flex;flex-direction:column;gap:6px}',
    '.aa-backend{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border:1px solid #1e293b;border-radius:10px;background:#0b1220;font-size:12px}',
    '.aa-pill{font-size:10px;padding:2px 7px;border-radius:999px;border:1px solid #334155;color:#cbd5e1;white-space:nowrap}',
    '.aa-pill.ok{border-color:rgba(34,197,94,.5);color:#86efac;background:rgba(34,197,94,.08)}',
    '.aa-pill.warn{border-color:rgba(245,158,11,.5);color:#fcd34d;background:rgba(245,158,11,.08)}',
    '.aa-pill.off{border-color:#334155;color:#94a3b8}',
    '.aa-search,.aa-input,.aa-textarea{width:100%;box-sizing:border-box;background:#0b1220;border:1px solid #1e293b;color:#e2e8f0;border-radius:10px;padding:8px 10px;font-size:12px;outline:none}',
    '.aa-search:focus,.aa-input:focus,.aa-textarea:focus{border-color:#38bdf8}',
    '.aa-textarea{resize:vertical;min-height:72px;font-family:inherit}',
    '.aa-models{display:flex;flex-direction:column;gap:4px;max-height:190px;overflow:auto;margin-top:8px;padding-right:2px}',
    '.aa-group-title{font-size:10px;text-transform:uppercase;letter-spacing:.07em;color:#64748b;margin:6px 0 2px;font-weight:700}',
    '.aa-model{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;text-align:left;border:1px solid transparent;background:transparent;color:#e2e8f0;border-radius:9px;padding:6px 8px;cursor:pointer;font-size:12px}',
    '.aa-model:hover{background:#111c33}',
    '.aa-model.selected{border-color:rgba(56,189,248,.55);background:rgba(56,189,248,.1)}',
    '.aa-model:disabled{opacity:.45;cursor:not-allowed}',
    '.aa-model small{display:block;color:#94a3b8;font-size:10px;margin-top:2px}',
    '.aa-tag{font-size:9px;border:1px solid #334155;border-radius:6px;padding:1px 5px;color:#94a3b8;white-space:nowrap}',
    '.aa-tag.free{border-color:rgba(34,197,94,.5);color:#86efac}',
    '.aa-btn{border:1px solid #1e293b;background:#111827;color:#e2e8f0;border-radius:10px;padding:7px 11px;font-size:12px;font-weight:600;cursor:pointer}',
    '.aa-btn.primary{border-color:rgba(56,189,248,.6);background:linear-gradient(135deg,#0ea5e9,#6366f1);color:#03111f}',
    '.aa-btn:disabled{opacity:.5;cursor:not-allowed}',
    '.aa-output{white-space:pre-wrap;word-break:break-word;background:#070c18;border:1px solid #1e293b;border-radius:10px;padding:10px;font-size:11.5px;line-height:1.45;max-height:180px;overflow:auto;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}',
    '.aa-selected{font-size:11px;color:#94a3b8;margin-top:6px;line-height:1.4}',
    '.aa-close-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}',
    '.aa-badge{font-size:10px;color:#38bdf8;border:1px solid rgba(56,189,248,.4);border-radius:999px;padding:2px 7px}'
  ].join('\n');

  var style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = css;
  document.head.appendChild(style);

  var root = document.createElement('div');
  root.id = ROOT_ID;
  document.body.appendChild(root);

  var fab = document.createElement('button');
  fab.id = 'anything-ai-fab';
  fab.type = 'button';
  fab.setAttribute('aria-label', 'Open Anything-AI agents');
  var fabDot = document.createElement('span');
  fabDot.className = 'aa-dot';
  fab.appendChild(fabDot);
  fab.appendChild(document.createTextNode('Anything-AI'));
  root.appendChild(fab);

  var panel = document.createElement('section');
  panel.id = 'anything-ai-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Anything-AI agents');
  root.appendChild(panel);

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }

  function bridgeCall(fn, args, fallback) {
    if (!bridge) return fallback;
    try {
      return JSON.parse(fn.apply(bridge, args || []));
    } catch (e) {
      return { ok: false, error: String(e && e.message ? e.message : e) };
    }
  }

  function refreshStatus() {
    if (!bridge) {
      state.status = { ok: false, error: 'Native Anything-AI bridge is not available in this WebView.' };
      render();
      return;
    }
    state.status = bridgeCall(bridge.anythingGetStatus, [], { ok: false, error: 'status failed' });
    render();
  }

  function refreshCatalog(force) {
    if (!bridge) return;
    state.busy = true;
    render();
    state.catalog = bridgeCall(bridge.anythingGetCatalog, [!!force], { ok: false, error: 'catalog failed' });
    state.busy = false;
    render();
  }

  function selectEnv(kind) {
    state.env = kind;
    localStorage.setItem('anything_ai_env', kind);
    if (bridge) bridgeCall(bridge.anythingSetEnvironment, [kind], null);
    var d = bridge ? bridgeCall(bridge.anythingGetEnvironmentDiagnostics, [kind], null) : null;
    state.envDiag = d;
    render();
    if (kind === 'debian') refreshDebianStatus();
  }

  function scheduleDebianPoll() {
    if (state.debianTimer) {
      clearTimeout(state.debianTimer);
      state.debianTimer = null;
    }
    if (state.debianStatus && state.debianStatus.running) {
      state.debianTimer = setTimeout(function () {
        refreshDebianStatus();
      }, 1500);
    }
  }

  function refreshDebianStatus() {
    if (!bridge) return;
    state.debianStatus = bridgeCall(bridge.anythingGetDebianSetupStatus, [], { ok: false, error: 'status failed' });
    if (state.open) render();
    scheduleDebianPoll();
  }

  function startDebianSetup() {
    if (!bridge) return;
    state.debianStatus = bridgeCall(bridge.anythingStartDebianSetup, ['git,python,node,tools,agents'], {
      ok: false, error: 'could not start Debian setup'
    });
    if (state.open) render();
    scheduleDebianPoll();
  }

  function sendPrompt() {
    if (!bridge || !state.selected) return;
    if (!state.prompt.trim()) {
      state.output = 'Type a prompt first.';
      render();
      return;
    }
    var m = state.selected;
    state.busy = true;
    state.output = 'Running ' + m.backend + ' / ' + m.provider + ' / ' + m.model + '…';
    render();
    var res = bridgeCall(bridge.anythingRunPrompt, [m.backend, m.key, state.project, state.prompt], {
      ok: false, error: 'bridge call failed'
    });
    state.busy = false;
    if (res && res.ok) {
      state.output = res.text || '(empty response)';
      if (res.sessionId) state.lastSession = res.sessionId;
    } else {
      state.output = 'Error: ' + ((res && res.error) || 'unknown error');
    }
    render();
  }

  function statusClass(stateName) {
    if (stateName === 'ready' || stateName === 'server_configured' || stateName === 'signed_in_or_engine') return 'ok';
    if (stateName === 'server_not_running' || stateName === 'starting' || stateName === 'experimental' || stateName === 'incomplete') return 'warn';
    return 'off';
  }

  function render() {
    while (panel.firstChild) panel.removeChild(panel.firstChild);

    var head = el('div', 'aa-head');
    var brand = el('div', 'aa-brand');
    var mark = el('div', 'aa-mark', 'A');
    var titles = el('div');
    titles.appendChild(el('div', 'aa-title', 'Anything-AI'));
    titles.appendChild(el('div', 'aa-sub', 'One workspace · any agent · any model'));
    brand.appendChild(mark);
    brand.appendChild(titles);
    head.appendChild(brand);
    var closeBtn = el('button', 'aa-icon-btn', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close Anything-AI panel');
    closeBtn.addEventListener('click', function () { state.open = false; render(); });
    head.appendChild(closeBtn);
    panel.appendChild(head);

    var body = el('div', 'aa-body');

    if (!bridge) {
      var warn = el('div', 'aa-section');
      warn.appendChild(el('h4', null, 'Native bridge unavailable'));
      warn.appendChild(el('div', 'aa-note', 'Open Anything-AI inside the Android app WebView to connect to agent backends. Browser preview cannot execute environment commands.'));
      body.appendChild(warn);
      panel.appendChild(body);
      panel.className = state.open ? 'open' : '';
      return;
    }

    // Environment section
    var envSec = el('div', 'aa-section');
    envSec.appendChild(el('h4', null, 'Environment'));
    var envGrid = el('div', 'aa-env-grid');
    var envs = (state.status && state.status.environments) || [];
    var envKinds = [
      { kind: 'debian', title: 'Built-in Debian', sub: 'Managed by Anything-AI (no Termux required)' },
      { kind: 'termux', title: 'Existing Termux', sub: 'Uses your Termux installation and tools' }
    ];
    envKinds.forEach(function (spec) {
      var info = envs.filter(function (e) { return e.kind === spec.kind; })[0];
      var btn = el('button', 'aa-env' + (state.env === spec.kind ? ' active' : ''));
      btn.type = 'button';
      btn.appendChild(el('strong', null, spec.title));
      btn.appendChild(el('span', null, info ? info.message : spec.sub));
      btn.addEventListener('click', function () { selectEnv(spec.kind); });
      envGrid.appendChild(btn);
    });
    envSec.appendChild(envGrid);
    if (state.env === 'debian') {
      var ds = state.debianStatus;
      var info = el('div', 'aa-note');
      info.style.marginTop = '8px';
      if (ds && ds.ok) {
        info.textContent = (ds.installed ? 'Debian is installed. ' : '') +
          (ds.phase || 'Ready to install') +
          (typeof ds.progress === 'number' ? ' · ' + ds.progress + '%' : '') +
          (ds.running ? ' · working…' : '');
      } else {
        info.textContent = 'Built-in Debian downloads a checksum-verified ~35 MB rootfs, installs git/Python/Node.js and optional OpenCode + Claude Code CLIs.';
      }
      envSec.appendChild(info);
      if (ds && ds.running) {
        var bar = el('div');
        bar.style.cssText = 'height:5px;border-radius:99px;background:#1e293b;overflow:hidden;margin-top:8px';
        var fill = el('div');
        fill.style.cssText = 'height:100%;width:' + Math.max(0, Math.min(100, ds.progress || 0)) + '%;background:linear-gradient(90deg,#38bdf8,#8b5cf6)';
        bar.appendChild(fill);
        envSec.appendChild(bar);
      }
      var dRow = el('div', 'aa-row');
      dRow.style.marginTop = '8px';
      var installBtn = el('button', 'aa-btn primary', (ds && ds.running) ? 'Installing Debian…' : (ds && ds.installed ? 'Reinstall / verify Debian' : 'Install Debian (rootfs + tools)'));
      installBtn.type = 'button';
      installBtn.disabled = !!(ds && ds.running) || state.busy;
      installBtn.addEventListener('click', startDebianSetup);
      dRow.appendChild(installBtn);
      var dRefresh = el('button', 'aa-btn', 'Refresh Debian status');
      dRefresh.type = 'button';
      dRefresh.addEventListener('click', refreshDebianStatus);
      dRow.appendChild(dRefresh);
      envSec.appendChild(dRow);
      if (ds && ds.error) envSec.appendChild(el('div', 'aa-selected', 'Error: ' + ds.error));
      if (ds && ds.log) {
        var logBox = el('div', 'aa-output', ds.log);
        logBox.style.maxHeight = '110px';
        logBox.style.marginTop = '8px';
        envSec.appendChild(logBox);
      }
    }
    if (state.envDiag) {
      envSec.appendChild(el('div', 'aa-selected', 'Diagnostics: ' + JSON.stringify(state.envDiag).slice(0, 500)));
    }
    body.appendChild(envSec);

    // Backend status
    var bSec = el('div', 'aa-section');
    bSec.appendChild(el('h4', null, 'Agent engines'));
    var bList = el('div', 'aa-backends');
    var backends = (state.status && state.status.backends) || [];
    backends.forEach(function (b) {
      var row = el('div', 'aa-backend');
      var left = el('div');
      left.appendChild(el('div', null, b.displayName || b.id));
      left.appendChild(el('div', 'aa-note', (b.availability && b.availability.message) || ''));
      row.appendChild(left);
      var av = (b.availability && b.availability.state) || 'unknown';
      row.appendChild(el('span', 'aa-pill ' + statusClass(av), av));
      bList.appendChild(row);
    });
    bSec.appendChild(bList);
    var bRow = el('div', 'aa-row');
    bRow.style.marginTop = '8px';
    var refreshBtn = el('button', 'aa-btn', 'Refresh status');
    refreshBtn.type = 'button';
    refreshBtn.addEventListener('click', refreshStatus);
    bRow.appendChild(refreshBtn);
    var startOc = el('button', 'aa-btn', 'Start OpenCode server');
    startOc.type = 'button';
    startOc.disabled = state.busy;
    startOc.addEventListener('click', function () {
      var res = bridgeCall(bridge.anythingStartOpenCodeServer, [], null);
      state.output = JSON.stringify(res, null, 2);
      refreshStatus();
    });
    bRow.appendChild(startOc);
    bSec.appendChild(bRow);
    body.appendChild(bSec);

    // Model catalog
    var mSec = el('div', 'aa-section');
    var mHead = el('div', 'aa-row');
    mHead.style.justifyContent = 'space-between';
    mHead.appendChild(el('h4', null, 'Unified model catalog'));
    var mRefresh = el('button', 'aa-btn', state.busy ? 'Building…' : 'Refresh models');
    mRefresh.type = 'button';
    mRefresh.disabled = state.busy;
    mRefresh.addEventListener('click', function () { refreshCatalog(true); });
    mHead.appendChild(mRefresh);
    mSec.appendChild(mHead);
    var search = el('input', 'aa-search');
    search.placeholder = 'Search models, providers, engines…';
    search.value = state.query;
    search.addEventListener('input', function () {
      state.query = search.value;
      state.focusSearch = true;
      render();
    });
    if (state.focusSearch) {
      state.focusSearch = false;
      setTimeout(function () {
        try {
          search.focus();
          search.setSelectionRange(search.value.length, search.value.length);
        } catch (e) {}
      }, 0);
    }
    mSec.appendChild(search);

    var models = (state.catalog && state.catalog.models) || [];
    var q = state.query.trim().toLowerCase();
    var filtered = models.filter(function (m) {
      if (state.backendFilter !== 'all' && m.backend !== state.backendFilter) return false;
      if (!q) return true;
      return (m.displayName + ' ' + m.provider + ' ' + m.model + ' ' + m.backend).toLowerCase().indexOf(q) >= 0;
    });
    mSec.appendChild(el('div', 'aa-selected', models.length + ' models available · ' + filtered.length + ' shown' +
      (state.catalog && state.catalog.cached ? ' · cached' : '')));
    var list = el('div', 'aa-models');
    var lastBackend = null;
    filtered.forEach(function (m) {
      if (m.backend !== lastBackend) {
        mSec.className = mSec.className;
        list.appendChild(el('div', 'aa-group-title', m.backend));
        lastBackend = m.backend;
      }
      var item = el('button', 'aa-model' + (state.selected && state.selected.key === m.key ? ' selected' : ''));
      item.type = 'button';
      item.disabled = !m.available;
      var txt = el('div');
      txt.appendChild(el('span', null, m.displayName));
      txt.appendChild(el('small', null, m.backend + ' · ' + m.provider + ' · ' + m.model));
      item.appendChild(txt);
      var tags = el('div', 'aa-row');
      if (m.free) tags.appendChild(el('span', 'aa-tag free', 'free'));
      if (!m.available) tags.appendChild(el('span', 'aa-tag', 'unavailable'));
      item.appendChild(tags);
      item.addEventListener('click', function () { state.selected = m; render(); });
      list.appendChild(item);
    });
    if (!filtered.length) {
      list.appendChild(el('div', 'aa-note', state.catalog && state.catalog.errors && state.catalog.errors.length
        ? 'No models yet. ' + JSON.stringify(state.catalog.errors)
        : 'No models discovered yet. Set up an environment and refresh. Nothing is hardcoded.'));
    }
    mSec.appendChild(list);
    if (state.selected) {
      mSec.appendChild(el('div', 'aa-selected', 'Selected: ' + state.selected.displayName + ' (' + state.selected.key + ')'));
    }
    body.appendChild(mSec);

    // Prompt / route section
    var pSec = el('div', 'aa-section');
    pSec.appendChild(el('h4', null, 'Run a prompt'));
    var proj = el('input', 'aa-input');
    proj.placeholder = 'Project path (e.g. /storage/emulated/0/Documents/my-app)';
    proj.value = state.project;
    proj.addEventListener('input', function () { state.project = proj.value; localStorage.setItem('anything_ai_project', proj.value); });
    pSec.appendChild(proj);
    var ta = el('textarea', 'aa-textarea');
    ta.placeholder = 'Describe the coding task…';
    ta.value = state.prompt;
    ta.addEventListener('input', function () { state.prompt = ta.value; });
    pSec.appendChild(ta);
    var row = el('div', 'aa-row');
    row.style.marginTop = '8px';
    var send = el('button', 'aa-btn primary', state.busy ? 'Running…' : 'Send to selected agent');
    send.type = 'button';
    send.disabled = !state.selected || state.busy;
    send.addEventListener('click', sendPrompt);
    row.appendChild(send);
    var diagBtn = el('button', 'aa-btn', 'Diagnostics');
    diagBtn.type = 'button';
    diagBtn.addEventListener('click', function () {
      state.output = JSON.stringify(bridgeCall(bridge.anythingGetDiagnostics, [], null), null, 2);
      render();
    });
    row.appendChild(diagBtn);
    pSec.appendChild(row);
    if (state.output) {
      pSec.appendChild(el('div', 'aa-output', state.output));
    }
    body.appendChild(pSec);

    panel.appendChild(body);
    panel.className = state.open ? 'open' : '';
  }

  fab.addEventListener('click', function () {
    state.open = !state.open;
    render();
    if (state.open) {
      if (!state.status) refreshStatus();
      if (!state.catalog) refreshCatalog(false);
      if (state.env === 'debian' && !state.debianStatus) refreshDebianStatus();
    }
  });

  // Initial lightweight status load; catalog is loaded only when the panel opens.
  if (bridge) {
    refreshStatus();
  } else {
    render();
  }
})();
