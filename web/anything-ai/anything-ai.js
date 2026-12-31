/* Anything-AI built-in workspace shell.
 * Replaces the small overlay with a full-screen, first-class application UI that wraps
 * the existing Antigravity WebView workspace as one of its built-in views.
 * All status/model/environment data comes from AndroidBridge (native adapters).
 */
(function () {
  'use strict';
  if (window.__anythingAiLoaded) return;
  window.__anythingAiLoaded = true;

  var STYLE_ID = 'anything-ai-style';
  var APP_ID = 'aa-app';
  var bridge = (window.Android && typeof window.Android.anythingGetStatus === 'function') ? window.Android : null;

  function readLS(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeLS(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }
  function loadChat() {
    try {
      var raw = localStorage.getItem('anything_ai_chat_v1');
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.slice(-200) : [];
    } catch (e) { return []; }
  }

  var state = {
    booted: false,
    step: readLS('anything_ai_onboarded', '0') === '1' ? 'workspace' : 'welcome',
    view: 'chat',
    env: readLS('anything_ai_env', 'debian'),
    status: null,
    statusLoading: false,
    catalog: null,
    catalogLoading: false,
    debian: null,
    debianTimer: null,
    envDiag: null,
    envDiagLoading: false,
    sheet: null,
    modelQuery: '',
    modelFocus: false,
    selectedKey: readLS('anything_ai_model', ''),
    project: readLS('anything_ai_project', ''),
    prompt: '',
    busy: false,
    pendingModel: null,
    messages: loadChat(),
    diagnostics: null,
    toast: ''
  };

  var backendNames = {};
  function backendLabel(id) {
    return backendNames[id] || id;
  }

  function call(name, args, fallback) {
    if (!bridge || typeof bridge[name] !== 'function') return fallback;
    try {
      var raw = bridge[name].apply(bridge, args || []);
      return typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (e) {
      return { ok: false, error: String(e && e.message ? e.message : e) };
    }
  }

  // ---------------------------------------------------------------------------
  // Styles
  // ---------------------------------------------------------------------------
  var css = [
    ':root{--aa-bg:#0b0e14;--aa-panel:#111620;--aa-panel-2:#0e131c;--aa-border:#222b3a;--aa-border-soft:#1a2230;--aa-text:#e6ebf2;--aa-muted:#8b97a8;--aa-faint:#5f6b7d;--aa-accent:#4c9aff;--aa-accent-soft:rgba(76,154,255,.14);--aa-success:#3fb950;--aa-warn:#d29922;--aa-danger:#f85149;--aa-radius:12px;}',
    '*{box-sizing:border-box;}',
    'html,body{margin:0;padding:0;background:var(--aa-bg);color:var(--aa-text);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;}',
    '#root{display:none !important;}',
    'html.aa-agy-open #root{display:block !important;width:100vw;height:100vh;}',
    'html.aa-agy-open #' + APP_ID + '{display:none !important;}',
    '#aa-boot{position:fixed;inset:0;z-index:99999;background:var(--aa-bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:var(--aa-text);}',
    '#aa-boot img{width:64px;height:64px;border-radius:16px;}',
    '.aa-boot-name{font-size:20px;font-weight:700;letter-spacing:.01em;}',
    '.aa-boot-sub{font-size:13px;color:var(--aa-muted);}',
    '#' + APP_ID + '{position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;background:var(--aa-bg);color:var(--aa-text);overflow:hidden;}',
    '.aa-onboard{position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;}',
    '.aa-onboard-inner{width:100%;max-width:980px;margin:0 auto;padding:28px 24px 48px;flex:1;display:flex;flex-direction:column;}',
    '.aa-onboard-top{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:36px;}',
    '.aa-brand{display:flex;align-items:center;gap:10px;min-width:0;}',
    '.aa-brand img{width:36px;height:36px;border-radius:10px;flex:none;}',
    '.aa-brand-name{font-size:16px;font-weight:700;letter-spacing:.01em;}',
    '.aa-brand-sub{font-size:12px;color:var(--aa-muted);margin-top:1px;}',
    '.aa-step-label{font-size:12px;color:var(--aa-muted);white-space:nowrap;}',
    '.aa-onboard-hero{margin-top:8px;max-width:720px;}',
    '.aa-onboard-title{font-size:34px;line-height:1.15;font-weight:750;letter-spacing:-.02em;margin:0 0 12px;}',
    '.aa-onboard-desc{font-size:15px;line-height:1.55;color:var(--aa-muted);margin:0 0 26px;max-width:640px;}',
    '.aa-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:26px;}',
    '.aa-card{background:var(--aa-panel);border:1px solid var(--aa-border);border-radius:var(--aa-radius);padding:16px;}',
    '.aa-card-title{font-size:14px;font-weight:650;margin:0 0 6px;}',
    '.aa-card-text{font-size:12.5px;line-height:1.5;color:var(--aa-muted);margin:0;}',
    '.aa-choice-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-bottom:22px;}',
    '.aa-choice{display:flex;align-items:flex-start;gap:12px;text-align:left;background:var(--aa-panel);border:1px solid var(--aa-border);border-radius:var(--aa-radius);padding:18px;color:var(--aa-text);cursor:pointer;font:inherit;transition:border-color .15s,background .15s;}',
    '.aa-choice:hover{border-color:#31405a;}',
    '.aa-choice.active{border-color:var(--aa-accent);background:var(--aa-accent-soft);}',
    '.aa-radio{width:18px;height:18px;border-radius:50%;border:1.5px solid var(--aa-faint);flex:none;margin-top:2px;position:relative;}',
    '.aa-choice.active .aa-radio{border-color:var(--aa-accent);}',
    '.aa-choice.active .aa-radio:after{content:"";position:absolute;inset:3px;border-radius:50%;background:var(--aa-accent);}',
    '.aa-choice-title{font-size:15px;font-weight:650;margin:0 0 4px;}',
    '.aa-choice-text{font-size:12.5px;line-height:1.5;color:var(--aa-muted);margin:0;}',
    '.aa-choice-meta{font-size:11.5px;line-height:1.45;color:var(--aa-faint);margin-top:8px;}',
    '.aa-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;}',
    '.aa-actions.spread{justify-content:space-between;}',
    '.aa-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid var(--aa-border);background:var(--aa-panel);color:var(--aa-text);border-radius:9px;padding:9px 14px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;line-height:1.2;min-height:38px;transition:background .15s,border-color .15s;}',
    '.aa-btn:hover{background:#182131;border-color:#2c3a50;}',
    '.aa-btn:focus-visible,.aa-nav-btn:focus-visible,.aa-choice:focus-visible,.aa-model-row:focus-visible,.aa-icon-btn:focus-visible{outline:2px solid var(--aa-accent);outline-offset:2px;}',
    '.aa-btn.primary{background:var(--aa-accent);border-color:var(--aa-accent);color:#07111f;}',
    '.aa-btn.primary:hover{background:#66a9ff;border-color:#66a9ff;}',
    '.aa-btn.danger{color:#ffb4ae;border-color:rgba(248,81,73,.45);background:rgba(248,81,73,.08);}',
    '.aa-btn.ghost{background:transparent;}',
    '.aa-btn:disabled{opacity:.5;cursor:not-allowed;}',
    '.aa-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:9px;border:1px solid var(--aa-border);background:var(--aa-panel);color:var(--aa-text);cursor:pointer;}',
    '.aa-icon-btn:hover{background:#182131;}',
    '.aa-svg{width:17px;height:17px;flex:none;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;}',
    '.aa-note{font-size:12.5px;line-height:1.5;color:var(--aa-muted);}',
    '.aa-note strong{color:var(--aa-text);font-weight:650;}',
    '.aa-warn{color:#f1c96b;}',
    '.aa-danger{color:#ff9d97;}',
    '.aa-success{color:#7ee787;}',
    '.aa-status-dot{width:8px;height:8px;border-radius:50%;background:var(--aa-faint);flex:none;display:inline-block;}',
    '.aa-status-dot.ok{background:var(--aa-success);}',
    '.aa-status-dot.warn{background:var(--aa-warn);}',
    '.aa-status-dot.err{background:var(--aa-danger);}',
    '.aa-pill{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--aa-border);border-radius:999px;padding:3px 9px;font-size:11.5px;color:var(--aa-muted);white-space:nowrap;}',
    '.aa-pill.ok{border-color:rgba(63,185,80,.4);color:#8ce39a;background:rgba(63,185,80,.08);}',
    '.aa-pill.warn{border-color:rgba(210,153,34,.45);color:#e6bf68;background:rgba(210,153,34,.08);}',
    '.aa-pill.err{border-color:rgba(248,81,73,.4);color:#ffa8a2;background:rgba(248,81,73,.08);}',
    '.aa-panel{background:var(--aa-panel);border:1px solid var(--aa-border);border-radius:var(--aa-radius);}',
    '.aa-panel-pad{padding:18px;}',
    '.aa-panel-title{font-size:14px;font-weight:650;margin:0 0 4px;}',
    '.aa-panel-desc{font-size:12.5px;line-height:1.5;color:var(--aa-muted);margin:0 0 14px;}',
    '.aa-progress{height:6px;border-radius:99px;background:#1a2230;overflow:hidden;margin:12px 0 6px;}',
    '.aa-progress-fill{height:100%;background:var(--aa-accent);border-radius:99px;transition:width .25s;}',
    '.aa-log{background:#080b11;border:1px solid var(--aa-border-soft);border-radius:9px;padding:10px 12px;font:11.5px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#b9c4d3;white-space:pre-wrap;word-break:break-word;max-height:180px;overflow:auto;margin-top:10px;}',
    '.aa-checks{display:flex;flex-direction:column;gap:8px;margin-bottom:18px;}',
    '.aa-check{display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border:1px solid var(--aa-border-soft);border-radius:10px;background:var(--aa-panel-2);}',
    '.aa-check-title{font-size:13px;font-weight:600;}',
    '.aa-check-sub{font-size:12px;color:var(--aa-muted);margin-top:2px;line-height:1.45;}',
    '.aa-steps{display:flex;gap:6px;margin-bottom:24px;}',
    '.aa-step-seg{height:3px;flex:1;border-radius:99px;background:#1a2230;}',
    '.aa-step-seg.on{background:var(--aa-accent);}',
    '.aa-workspace{position:absolute;inset:0;display:flex;overflow:hidden;background:var(--aa-bg);}',
    '.aa-sidebar{width:248px;flex:none;background:#0d1118;border-right:1px solid var(--aa-border-soft);display:flex;flex-direction:column;padding:14px 10px 12px;}',
    '.aa-side-brand{display:flex;align-items:center;gap:10px;padding:4px 8px 16px;}',
    '.aa-side-brand img{width:30px;height:30px;border-radius:8px;}',
    '.aa-side-brand-name{font-size:14px;font-weight:700;}',
    '.aa-nav{display:flex;flex-direction:column;gap:2px;flex:1;overflow:auto;}',
    '.aa-nav-btn{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;color:#b8c2d1;text-align:left;padding:9px 10px;border-radius:8px;font:inherit;font-size:13px;font-weight:550;cursor:pointer;}',
    '.aa-nav-btn:hover{background:#151c28;color:var(--aa-text);}',
    '.aa-nav-btn.active{background:var(--aa-accent-soft);color:#cfe3ff;}',
    '.aa-nav-btn.active .aa-svg{stroke:var(--aa-accent);}',
    '.aa-side-foot{border-top:1px solid var(--aa-border-soft);padding:12px 6px 0;margin-top:10px;}',
    '.aa-side-env{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--aa-muted);margin-bottom:8px;}',
    '.aa-main{flex:1;min-width:0;display:flex;flex-direction:column;overflow:hidden;}',
    '.aa-topbar{height:54px;flex:none;border-bottom:1px solid var(--aa-border-soft);display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 18px;background:#0c1017;}',
    '.aa-topbar-title{font-size:14px;font-weight:650;}',
    '.aa-topbar-right{display:flex;align-items:center;gap:8px;min-width:0;}',
    '.aa-content{flex:1;min-height:0;overflow:auto;position:relative;}',
    '.aa-page{max-width:1040px;margin:0 auto;padding:22px 20px 40px;}',
    '.aa-page-title{font-size:20px;font-weight:700;letter-spacing:-.01em;margin:0 0 4px;}',
    '.aa-page-desc{font-size:13px;color:var(--aa-muted);line-height:1.5;margin:0 0 18px;max-width:720px;}',
    // Chat
    '.aa-chat{position:absolute;inset:0;display:flex;flex-direction:column;}',
    '.aa-chat-scroll{flex:1;min-height:0;overflow:auto;padding:20px 18px 12px;}',
    '.aa-chat-inner{max-width:860px;margin:0 auto;display:flex;flex-direction:column;gap:14px;}',
    '.aa-empty{margin:8vh auto 0;max-width:620px;text-align:center;padding:0 8px;}',
    '.aa-empty img{width:54px;height:54px;border-radius:14px;margin-bottom:14px;}',
    '.aa-empty h2{font-size:22px;font-weight:700;letter-spacing:-.01em;margin:0 0 6px;}',
    '.aa-empty p{font-size:13.5px;line-height:1.55;color:var(--aa-muted);margin:0 0 20px;}',
    '.aa-suggestions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;text-align:left;}',
    '.aa-suggestion{border:1px solid var(--aa-border);background:var(--aa-panel);border-radius:11px;padding:12px 14px;color:var(--aa-text);font:inherit;font-size:12.5px;line-height:1.45;text-align:left;cursor:pointer;}',
    '.aa-suggestion:hover{border-color:#33445f;background:#131a26;}',
    '.aa-suggestion strong{display:block;font-size:12.5px;font-weight:650;margin-bottom:2px;}',
    '.aa-suggestion span{color:var(--aa-muted);}',
    '.aa-msg{display:flex;flex-direction:column;gap:5px;max-width:100%;}',
    '.aa-msg.user{align-items:flex-end;}',
    '.aa-msg-meta{font-size:11.5px;color:var(--aa-faint);display:flex;align-items:center;gap:6px;padding:0 4px;}',
    '.aa-msg-body{font-size:13.5px;line-height:1.55;white-space:pre-wrap;word-break:break-word;padding:11px 14px;border-radius:11px;border:1px solid var(--aa-border-soft);background:var(--aa-panel);max-width:100%;}',
    '.aa-msg.user .aa-msg-body{background:#182233;border-color:#263752;max-width:78%;}',
    '.aa-msg.assistant .aa-msg-body{width:100%;}',
    '.aa-msg.error .aa-msg-body{border-color:rgba(248,81,73,.4);background:rgba(248,81,73,.06);color:#ffc4bf;}',
    '.aa-composer-wrap{flex:none;padding:8px 18px 16px;background:linear-gradient(180deg,rgba(11,14,20,0),var(--aa-bg) 26%);}',
    '.aa-composer{max-width:860px;margin:0 auto;background:var(--aa-panel);border:1px solid var(--aa-border);border-radius:14px;padding:10px 12px 9px;}',
    '.aa-composer:focus-within{border-color:#3a4d6c;}',
    '.aa-composer textarea{width:100%;min-height:46px;max-height:180px;resize:none;border:0;outline:0;background:transparent;color:var(--aa-text);font:inherit;font-size:13.5px;line-height:1.5;padding:4px 2px;}',
    '.aa-composer textarea::placeholder,.aa-input::placeholder{color:var(--aa-faint);}',
    '.aa-composer-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;flex-wrap:wrap;}',
    '.aa-model-btn{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--aa-border);background:var(--aa-panel-2);color:var(--aa-text);border-radius:8px;padding:6px 9px;font:inherit;font-size:12px;cursor:pointer;max-width:360px;min-width:0;}',
    '.aa-model-btn:hover{border-color:#33445f;}',
    '.aa-model-btn-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '.aa-model-btn small{color:var(--aa-muted);font-size:11px;white-space:nowrap;}',
    '.aa-composer-right{display:flex;align-items:center;gap:8px;}',
    '.aa-send{width:34px;height:34px;border-radius:9px;border:0;background:var(--aa-accent);color:#07111f;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;}',
    '.aa-send:hover{background:#66a9ff;}',
    '.aa-send:disabled{opacity:.45;cursor:not-allowed;}',
    '.aa-input{width:100%;background:var(--aa-panel-2);border:1px solid var(--aa-border);border-radius:9px;color:var(--aa-text);padding:9px 11px;font:inherit;font-size:13px;outline:0;}',
    '.aa-input:focus{border-color:var(--aa-accent);}',
    '.aa-search{position:relative;margin-bottom:12px;}',
    '.aa-search .aa-input{padding-left:34px;}',
    '.aa-search .aa-svg{position:absolute;left:11px;top:10px;color:var(--aa-faint);}',
    // Grids
    '.aa-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}',
    '.aa-agent-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:8px;}',
    '.aa-agent-name{font-size:14px;font-weight:650;margin:0;}',
    '.aa-agent-desc{font-size:12px;line-height:1.45;color:var(--aa-muted);margin-top:3px;}',
    '.aa-caps{display:flex;gap:5px;flex-wrap:wrap;margin-top:10px;}',
    '.aa-cap{font-size:10.5px;border:1px solid var(--aa-border-soft);border-radius:6px;padding:2px 6px;color:var(--aa-muted);}',
    '.aa-group{margin-bottom:18px;}',
    '.aa-group-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 8px;}',
    '.aa-group-title{font-size:13px;font-weight:650;margin:0;}',
    '.aa-model-list{display:flex;flex-direction:column;gap:4px;}',
    '.aa-model-row{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;border:1px solid transparent;background:var(--aa-panel-2);border-radius:9px;padding:9px 11px;color:var(--aa-text);font:inherit;text-align:left;cursor:pointer;}',
    '.aa-model-row:hover{border-color:var(--aa-border);background:#141c29;}',
    '.aa-model-row.selected{border-color:rgba(76,154,255,.55);background:var(--aa-accent-soft);}',
    '.aa-model-row:disabled{opacity:.5;cursor:not-allowed;}',
    '.aa-model-name{font-size:12.5px;font-weight:550;}',
    '.aa-model-sub{font-size:11px;color:var(--aa-muted);margin-top:1px;}',
    '.aa-tag{font-size:10.5px;border:1px solid var(--aa-border);border-radius:6px;padding:2px 6px;color:var(--aa-muted);white-space:nowrap;}',
    '.aa-tag.free{border-color:rgba(63,185,80,.4);color:#8ce39a;}',
    // Sheet (full-height side sheet, not a tiny popup)
    '.aa-sheet-backdrop{position:absolute;inset:0;z-index:20;background:rgba(3,6,10,.62);display:flex;justify-content:flex-end;}',
    '.aa-sheet{width:min(520px,100%);height:100%;background:#0e131c;border-left:1px solid var(--aa-border);display:flex;flex-direction:column;}',
    '.aa-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;border-bottom:1px solid var(--aa-border-soft);}',
    '.aa-sheet-title{font-size:15px;font-weight:650;margin:0;}',
    '.aa-sheet-body{flex:1;min-height:0;overflow:auto;padding:14px 18px 24px;}',
    // AGY return bar
    '#aa-agy-return{display:none;position:fixed;top:10px;left:10px;z-index:2147483647;border:1px solid var(--aa-border);background:#0f141ee6;color:var(--aa-text);border-radius:9px;padding:8px 12px;font:600 13px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;cursor:pointer;backdrop-filter:blur(8px);}',
    'html.aa-agy-open #aa-agy-return{display:inline-flex;align-items:center;gap:6px;}',
    // Toast
    '.aa-toast{position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:2147483646;background:#161e2c;border:1px solid var(--aa-border);color:var(--aa-text);padding:8px 14px;border-radius:9px;font-size:12.5px;box-shadow:0 12px 30px rgba(0,0,0,.4);}',
    '@media (max-width:900px){.aa-cards{grid-template-columns:1fr;}.aa-choice-grid{grid-template-columns:1fr;}.aa-grid{grid-template-columns:1fr;}.aa-onboard-title{font-size:27px;}.aa-suggestions{grid-template-columns:1fr;}}',
    '@media (max-width:820px){.aa-sidebar{position:absolute;left:0;right:0;bottom:0;top:auto;width:100%;height:60px;flex-direction:row;align-items:center;border-right:0;border-top:1px solid var(--aa-border-soft);padding:6px 8px;z-index:10;}.aa-side-brand,.aa-side-foot{display:none;}.aa-nav{flex-direction:row;overflow-x:auto;gap:2px;align-items:center;}.aa-nav-btn{flex-direction:column;gap:4px;font-size:10.5px;padding:6px 10px;min-width:62px;justify-content:center;}.aa-main{padding-bottom:60px;}.aa-topbar{height:50px;padding:0 14px;}.aa-page{padding:18px 14px 32px;}.aa-chat-scroll{padding:14px 12px 8px;}.aa-composer-wrap{padding:6px 10px 10px;}.aa-msg.user .aa-msg-body{max-width:90%;}.aa-sheet{width:100%;border-left:0;}}'
  ].join('\n');

  function installStyle() {
    var style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = css;
  }

  // ---------------------------------------------------------------------------
  // DOM helpers
  // ---------------------------------------------------------------------------
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }
  var ICONS = {
    chat: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
    agents: ['M12 2a4 4 0 0 0-4 4v1H6a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1v1a4 4 0 0 0 8 0v-1h1a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2V6a4 4 0 0 0-4-4z', 'M9 13h.01M15 13h.01'],
    env: ['M4 17l6-6-6-6', 'M12 19h8'],
    integrations: ['M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M3 9v10a2 2 0 0 0 2 2h4m-6-6h18m-6-6v14a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9'],
    settings: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'],
    agy: ['M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z', 'M12 12l8-4.5M12 12v9M12 12L4 7.5'],
    send: ['M22 2L11 13', 'M22 2l-7 20-4-9-9-4 20-7z'],
    refresh: ['M23 4v6h-6', 'M1 20v-6h6', 'M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15'],
    search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.35-4.35'],
    close: ['M18 6L6 18', 'M6 6l12 12'],
    chevron: ['M9 18l6-6-6-6'],
    plus: ['M12 5v14', 'M5 12h14'],
    check: ['M20 6L9 17l-5-5'],
    warn: ['M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z', 'M12 9v4', 'M12 17h.01'],
    trash: ['M3 6h18', 'M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2', 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6'],
    back: ['M19 12H5', 'M12 19l-7-7 7-7']
  };
  function icon(name) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'aa-svg');
    svg.setAttribute('aria-hidden', 'true');
    var paths = ICONS[name] || ICONS.chat;
    for (var i = 0; i < paths.length; i++) {
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', paths[i]);
      svg.appendChild(p);
    }
    return svg;
  }
  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }
  function statusClass(stateName) {
    if (!stateName) return '';
    var s = String(stateName);
    if (s === 'ready' || s === 'ok' || s === 'active' || s === 'detected' || s === 'installed') return 'ok';
    if (s === 'installing' || s === 'starting' || s === 'server_not_running' || s === 'experimental' || s === 'incomplete' || s === 'installed_not_ready') return 'warn';
    if (s === 'failed' || s === 'error') return 'err';
    return '';
  }
  function statusLabel(stateName) {
    if (!stateName) return 'unknown';
    return String(stateName).replace(/_/g, ' ');
  }
  function formatPathText(p) {
    return p ? p : 'No project selected';
  }
  function pickModel() {
    if (!state.catalog || !Array.isArray(state.catalog.models)) return null;
    var models = state.catalog.models;
    for (var i = 0; i < models.length; i++) {
      if (models[i].key === state.selectedKey && models[i].available) return models[i];
    }
    for (var j = 0; j < models.length; j++) {
      if (models[j].available) {
        state.selectedKey = models[j].key;
        writeLS('anything_ai_model', state.selectedKey);
        return models[j];
      }
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // Data loading
  // ---------------------------------------------------------------------------
  function refreshStatus() {
    state.statusLoading = true;
    state.status = call('anythingGetStatus', [], { ok: false, error: 'Native status bridge unavailable' });
    state.statusLoading = false;
    backendNames = {};
    if (state.status && Array.isArray(state.status.backends)) {
      for (var i = 0; i < state.status.backends.length; i++) {
        var b = state.status.backends[i];
        backendNames[b.id] = b.displayName || b.id;
      }
    }
  }
  function refreshCatalog(force) {
    state.catalogLoading = true;
    state.catalog = call('anythingGetCatalog', [!!force], { ok: false, error: 'Catalog bridge unavailable', models: [] });
    state.catalogLoading = false;
    pickModel();
  }
  function refreshDebian() {
    if (!bridge) return;
    var wasRunning = !!(state.debian && state.debian.running);
    var wasInstalled = !!(state.debian && state.debian.installed);
    state.debian = call('anythingGetDebianSetupStatus', [], { ok: false, error: 'Debian status bridge unavailable' });
    if (state.debian && state.debian.ok) {
      if (!state.debian.running && wasRunning) {
        refreshStatus();
      }
      if (state.debian.installed && !wasInstalled) {
        refreshStatus();
        refreshCatalog(true);
      }
    }
    if (state.debian && state.debian.running) {
      clearTimeout(state.debianTimer);
      state.debianTimer = setTimeout(function () {
        refreshDebian();
        renderIfNeededForProgress();
      }, 1200);
    }
    render();
  }
  function renderIfNeededForProgress() {
    // Re-render only if the progress surfaces are currently visible to avoid interrupting typing.
    if (state.step === 'prepare' || state.step === 'verify' || state.view === 'environment') render();
  }
  function startDebian() {
    state.debian = call('anythingStartDebianSetup', ['git'], { ok: false, error: 'Could not start Debian setup' });
    render();
    clearTimeout(state.debianTimer);
    state.debianTimer = setTimeout(function () { refreshDebian(); renderIfNeededForProgress(); }, 900);
  }
  function refreshEnvDiagnostics() {
    state.envDiagLoading = true;
    state.envDiag = call('anythingGetEnvironmentDiagnostics', [state.env], { ok: false, error: 'Diagnostics unavailable' });
    state.envDiagLoading = false;
    render();
  }
  function selectEnvironment(kind) {
    state.env = kind;
    writeLS('anything_ai_env', kind);
    call('anythingSetEnvironment', [kind], null);
    state.envDiag = null;
    if (kind === 'debian' && !state.debian) refreshDebian();
    render();
  }
  function refreshAll() {
    refreshStatus();
    refreshCatalog(true);
    if (state.env === 'debian') refreshDebian();
    else render();
  }

  // ---------------------------------------------------------------------------
  // Chat helpers
  // ---------------------------------------------------------------------------
  function saveChat() {
    try {
      localStorage.setItem('anything_ai_chat_v1', JSON.stringify(state.messages.slice(-200)));
    } catch (e) {}
  }
  function scrollChatToEnd() {
    var scroller = document.querySelector('.aa-chat-scroll');
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }
  function sendMessage(textOverride) {
    var text = (textOverride !== undefined ? textOverride : state.prompt).trim();
    if (!text || state.busy) return;
    var model = pickModel();
    if (!model) {
      openModelSheet();
      return;
    }
    state.messages.push({
      role: 'user',
      text: text,
      ts: Date.now()
    });
    state.prompt = '';
    state.busy = true;
    state.pendingModel = model;
    saveChat();
    render();
    var project = state.project;
    setTimeout(function () {
      var res = call('anythingRunPrompt', [model.backend, model.key, project, text], {
        ok: false,
        error: 'The native bridge did not return a response.'
      });
      state.busy = false;
      if (res && res.ok) {
        state.messages.push({
          role: 'assistant',
          text: res.text || '(empty response)',
          backend: model.backend,
          model: model.displayName,
          sessionId: res.sessionId || '',
          ts: Date.now()
        });
      } else {
        state.messages.push({
          role: 'assistant',
          error: true,
          text: (res && res.error) ? res.error : 'Request failed',
          backend: model.backend,
          model: model.displayName,
          ts: Date.now()
        });
      }
      state.pendingModel = null;
      saveChat();
      render();
      setTimeout(scrollChatToEnd, 0);
    }, 40);
  }
  function clearChat() {
    state.messages = [];
    saveChat();
    render();
  }
  function openModelSheet() {
    state.sheet = 'model';
    state.modelQuery = '';
    state.modelFocus = true;
    if (!state.catalog && !state.catalogLoading) {
      state.catalogLoading = true;
      render();
      setTimeout(function () {
        refreshCatalog(false);
        render();
      }, 20);
    } else {
      render();
    }
  }
  function closeSheet() {
    state.sheet = null;
    render();
  }
  function selectModel(model) {
    state.selectedKey = model.key;
    writeLS('anything_ai_model', model.key);
    state.sheet = null;
    render();
  }

  // ---------------------------------------------------------------------------
  // AGY workspace
  // ---------------------------------------------------------------------------
  function openAgyWorkspace() {
    state.step = 'workspace';
    document.documentElement.classList.add('aa-agy-open');
    render();
    setTimeout(function () {
      try { window.dispatchEvent(new Event('resize')); } catch (e) {}
    }, 60);
  }
  function closeAgyWorkspace() {
    document.documentElement.classList.remove('aa-agy-open');
    state.view = 'chat';
    render();
    setTimeout(function () { try { window.dispatchEvent(new Event('resize')); } catch (e) {} }, 30);
  }

  // ---------------------------------------------------------------------------
  // Render pieces
  // ---------------------------------------------------------------------------
  var appEl = null;
  var toastTimer = null;
  function toast(msg) {
    state.toast = msg;
    var existing = document.getElementById('aa-toast');
    if (existing) existing.remove();
    var t = el('div', 'aa-toast', msg);
    t.id = 'aa-toast';
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (t.parentNode) t.parentNode.removeChild(t);
    }, 2600);
  }

  function brandBlock(subtitle) {
    var wrap = el('div', 'aa-brand');
    var img = el('img');
    img.src = './anything-ai/icon.png';
    img.alt = '';
    var text = el('div');
    text.appendChild(el('div', 'aa-brand-name', 'Anything-AI'));
    if (subtitle) text.appendChild(el('div', 'aa-brand-sub', subtitle));
    wrap.appendChild(img);
    wrap.appendChild(text);
    return wrap;
  }

  function stepProgress(stepNumber) {
    var row = el('div', 'aa-steps');
    for (var i = 1; i <= 4; i++) row.appendChild(el('div', 'aa-step-seg' + (i <= stepNumber ? ' on' : '')));
    return row;
  }

  function renderOnboarding(root) {
    var stepIndex = { welcome: 0, environment: 1, prepare: 2, verify: 3 }[state.step];
    if (stepIndex === undefined) stepIndex = 0;
    var wrap = el('div', 'aa-onboard');
    var inner = el('div', 'aa-onboard-inner');
    var top = el('div', 'aa-onboard-top');
    top.appendChild(brandBlock(''));
    top.appendChild(el('div', 'aa-step-label', state.step === 'welcome' ? 'Setup' : 'Step ' + (stepIndex + 1) + ' of 4'));
    inner.appendChild(top);
    if (state.step !== 'welcome') inner.appendChild(stepProgress(stepIndex + 1));

    if (state.step === 'welcome') {
      var hero = el('div', 'aa-onboard-hero');
      hero.appendChild(el('h1', 'aa-onboard-title', 'One workspace for your coding agents.'));
      hero.appendChild(el('p', 'aa-onboard-desc', 'Anything-AI brings Antigravity, OpenCode and Claude Code into one Android workspace with a single project, a shared chat, and one live model catalog. Nothing is pre-authenticated and no account is required to start.'));
      var cards = el('div', 'aa-cards');
      [
        ['Choose an environment', 'Run agents inside a managed Debian container or connect your existing Termux installation. Only the bare essentials are downloaded.'],
        ['One unified workspace', 'Projects, chat, files, terminal and the Antigravity workspace live inside one app instead of separate chat apps.'],
        ['Live model catalog', 'Model lists are discovered from each installed agent engine at runtime. Nothing is hardcoded and availability is reported honestly.']
      ].forEach(function (item) {
        var c = el('div', 'aa-card');
        c.appendChild(el('h3', 'aa-card-title', item[0]));
        c.appendChild(el('p', 'aa-card-text', item[1]));
        cards.appendChild(c);
      });
      hero.appendChild(cards);
      var actions = el('div', 'aa-actions');
      var start = el('button', 'aa-btn primary', 'Get started');
      start.type = 'button';
      start.addEventListener('click', function () { state.step = 'environment'; render(); });
      actions.appendChild(start);
      var agyBtn = el('button', 'aa-btn', 'Open Antigravity workspace');
      agyBtn.type = 'button';
      agyBtn.addEventListener('click', openAgyWorkspace);
      actions.appendChild(agyBtn);
      hero.appendChild(actions);
      inner.appendChild(hero);
    } else if (state.step === 'environment') {
      var h2 = el('div', 'aa-onboard-hero');
      h2.appendChild(el('h1', 'aa-onboard-title', 'Where should your agents run?'));
      h2.appendChild(el('p', 'aa-onboard-desc', 'You can switch later in Settings. Anything-AI never requires both environments.'));
      var grid = el('div', 'aa-choice-grid');
      var envs = (state.status && state.status.environments) || [];
      function envInfo(kind) {
        for (var i = 0; i < envs.length; i++) if (envs[i].kind === kind) return envs[i];
        return null;
      }
      function addChoice(kind, title, desc, meta) {
        var info = envInfo(kind);
        var btn = el('button', 'aa-choice' + (state.env === kind ? ' active' : ''));
        btn.type = 'button';
        btn.appendChild(el('span', 'aa-radio'));
        var body = el('div');
        body.appendChild(el('div', 'aa-choice-title', title));
        body.appendChild(el('p', 'aa-choice-text', desc));
        var metaEl = el('div', 'aa-choice-meta', meta + (info && info.message ? '\n' + info.message : ''));
        body.appendChild(metaEl);
        btn.appendChild(body);
        btn.addEventListener('click', function () { selectEnvironment(kind); });
        grid.appendChild(btn);
      }
      addChoice('debian', 'Built-in Debian', 'Anything-AI downloads a verified Debian rootfs and runs it with proot inside app-private storage. No Termux install needed.', 'Downloads: Debian rootfs (~35 MB) plus sudo, ca-certificates, curl and git. Nothing else is installed automatically.');
      addChoice('termux', 'Existing Termux', 'Uses the Termux app already installed on this device through its RUN_COMMAND service.', 'Requires Termux, RUN_COMMAND permission and allow-external-apps=true. Anything-AI never modifies Termux packages or settings.');
      h2.appendChild(grid);
      var actions2 = el('div', 'aa-actions spread');
      var back = el('button', 'aa-btn ghost', 'Back');
      back.type = 'button';
      back.addEventListener('click', function () { state.step = 'welcome'; render(); });
      actions2.appendChild(back);
      var right = el('div', 'aa-actions');
      right.style.marginTop = '0';
      var cont = el('button', 'aa-btn primary', 'Continue');
      cont.type = 'button';
      cont.addEventListener('click', function () {
        state.step = 'prepare';
        if (state.env === 'debian' && !state.debian) refreshDebian(); else render();
      });
      right.appendChild(cont);
      actions2.appendChild(right);
      h2.appendChild(actions2);
      inner.appendChild(h2);
    } else if (state.step === 'prepare') {
      renderPrepare(inner);
    } else if (state.step === 'verify') {
      renderVerify(inner);
    }
    wrap.appendChild(inner);
    root.appendChild(wrap);
  }

  function renderPrepare(inner) {
    var hero = el('div', 'aa-onboard-hero');
    hero.appendChild(el('h1', 'aa-onboard-title', state.env === 'debian' ? 'Set up Built-in Debian' : 'Connect Existing Termux'));
    if (state.env === 'debian') {
      hero.appendChild(el('p', 'aa-onboard-desc', 'Anything-AI downloads the pinned Debian Trixie rootfs, verifies its SHA-256, extracts it with the bundled proot runtime, and installs only the small bootstrap packages needed to run coding agents.'));
      var panel = el('div', 'aa-panel aa-panel-pad');
      panel.appendChild(el('h3', 'aa-panel-title', 'Base system'));
      panel.appendChild(el('p', 'aa-panel-desc', 'Downloaded once: Debian rootfs (~35 MB), then sudo, passwd, ca-certificates, curl and git. No Node.js, Python, OpenCode, Claude Code or other agents are downloaded automatically.'));
      var ds = state.debian;
      if (ds && ds.ok) {
        var dotCls = ds.installed ? 'ok' : (ds.running ? 'warn' : (ds.failed ? 'err' : ''));
        var statusRow = el('div', 'aa-actions');
        statusRow.appendChild(el('span', 'aa-status-dot ' + dotCls));
        statusRow.appendChild(el('span', 'aa-note', (ds.installed ? 'Debian environment is ready. ' : '') + (ds.phase || '') + (typeof ds.progress === 'number' ? ' · ' + ds.progress + '%' : '')));
        panel.appendChild(statusRow);
        if (ds.running) {
          var bar = el('div', 'aa-progress');
          var fill = el('div', 'aa-progress-fill');
          fill.style.width = Math.max(0, Math.min(100, ds.progress || 0)) + '%';
          bar.appendChild(fill);
          panel.appendChild(bar);
        }
        if (ds.error) panel.appendChild(el('div', 'aa-note aa-danger', 'Error: ' + ds.error));
        if (ds.log) panel.appendChild(el('div', 'aa-log', ds.log));
        var row = el('div', 'aa-actions');
        var install = el('button', 'aa-btn primary', ds.running ? 'Installing…' : (ds.installed ? 'Verify / repair base' : 'Install Debian base'));
        install.type = 'button';
        install.disabled = !!ds.running;
        install.addEventListener('click', startDebian);
        row.appendChild(install);
        var refresh = el('button', 'aa-btn', 'Refresh status');
        refresh.type = 'button';
        refresh.addEventListener('click', refreshDebian);
        row.appendChild(refresh);
        panel.appendChild(row);
      } else {
        var row0 = el('div', 'aa-actions');
        var loadBtn = el('button', 'aa-btn primary', 'Install Debian base');
        loadBtn.type = 'button';
        loadBtn.addEventListener('click', startDebian);
        row0.appendChild(loadBtn);
        panel.appendChild(row0);
      }
      hero.appendChild(panel);
    } else {
      hero.appendChild(el('p', 'aa-onboard-desc', 'Anything-AI uses Termux as-is. It does not install packages or change Termux settings. Download and install Node.js, OpenCode or Claude Code yourself only if you want those agents in Termux.'));
      var termuxPanel = el('div', 'aa-panel aa-panel-pad');
      termuxPanel.appendChild(el('h3', 'aa-panel-title', 'Termux checklist'));
      var info = null;
      var envs = (state.status && state.status.environments) || [];
      for (var i = 0; i < envs.length; i++) if (envs[i].kind === 'termux') info = envs[i];
      termuxPanel.appendChild(el('p', 'aa-panel-desc', (info && info.message) || 'Termux was not detected on this device.'));
      var steps = el('div', 'aa-checks');
      [
        ['1. Install Termux', 'Use the F-Droid or GitHub build of Termux.'],
        ['2. Allow external commands', 'Add allow-external-apps=true to ~/.termux/termux.properties and run termux-reload-settings.'],
        ['3. Grant permission', 'Allow com.termux.permission.RUN_COMMAND when Android asks Anything-AI, or grant it from App info.'],
        ['4. Verify', 'Run the check below. Anything-AI tests command execution with a read-only probe.']
      ].forEach(function (s) {
        var c = el('div', 'aa-check');
        var d = el('div');
        d.appendChild(el('div', 'aa-check-title', s[0]));
        d.appendChild(el('div', 'aa-check-sub', s[1]));
        c.appendChild(d);
        steps.appendChild(c);
      });
      termuxPanel.appendChild(steps);
      var tRow = el('div', 'aa-actions');
      var checkBtn = el('button', 'aa-btn primary', state.envDiagLoading ? 'Checking…' : 'Check Termux');
      checkBtn.type = 'button';
      checkBtn.disabled = state.envDiagLoading;
      checkBtn.addEventListener('click', refreshEnvDiagnostics);
      tRow.appendChild(checkBtn);
      var termuxDiag = state.envDiag;
      if (termuxDiag) {
        var probe = termuxDiag.probe;
        var ok = !!(probe && probe.ok);
        tRow.appendChild(el('span', 'aa-pill ' + (ok ? 'ok' : 'warn'), ok ? 'Termux command works' : 'Command check failed'));
      }
      termuxPanel.appendChild(tRow);
      if (state.envDiag && state.envDiag.probe && !state.envDiag.probe.ok) {
        termuxPanel.appendChild(el('div', 'aa-log', JSON.stringify(state.envDiag.probe, null, 2)));
      }
      hero.appendChild(termuxPanel);
    }
    var actions = el('div', 'aa-actions spread');
    var back = el('button', 'aa-btn ghost', 'Back');
    back.type = 'button';
    back.addEventListener('click', function () { state.step = 'environment'; render(); });
    actions.appendChild(back);
    var right = el('div', 'aa-actions');
    right.style.marginTop = '0';
    var readyForEnv = state.env === 'debian'
      ? !!(state.debian && state.debian.ok && state.debian.installed)
      : !!(state.envDiag && state.envDiag.probe && state.envDiag.probe.ok);
    var cont = el('button', 'aa-btn primary', 'Verify environment');
    cont.type = 'button';
    cont.disabled = !readyForEnv;
    if (!readyForEnv) cont.title = state.env === 'debian' ? 'Install the Debian base first' : 'Run the Termux check first';
    cont.addEventListener('click', function () {
      state.step = 'verify';
      refreshStatus();
      if (state.env === 'termux' && !state.envDiag) {
        state.envDiag = call('anythingGetEnvironmentDiagnostics', [state.env], { ok: false, error: 'Diagnostics unavailable' });
      }
      render();
    });
    right.appendChild(cont);
    actions.appendChild(right);
    hero.appendChild(actions);
    inner.appendChild(hero);
  }

  function renderVerify(inner) {
    var hero = el('div', 'aa-onboard-hero');
    hero.appendChild(el('h1', 'aa-onboard-title', 'Verify your setup'));
    hero.appendChild(el('p', 'aa-onboard-desc', 'These checks come from the native bridge. Anything-AI does not report an engine as ready unless its own diagnostics succeeded.'));
    var checks = el('div', 'aa-checks');
    var status = state.status || {};
    var envs = status.environments || [];
    var envInfo = null;
    for (var i = 0; i < envs.length; i++) if (envs[i].kind === state.env) envInfo = envs[i];
    var envReady = !!(envInfo && envInfo.ready);
    function addCheck(title, sub, stateName) {
      var c = el('div', 'aa-check');
      c.appendChild(el('span', 'aa-status-dot ' + statusClass(stateName)));
      var d = el('div');
      d.appendChild(el('div', 'aa-check-title', title));
      d.appendChild(el('div', 'aa-check-sub', sub || ''));
      c.appendChild(d);
      checks.appendChild(c);
    }
    addCheck(state.env === 'debian' ? 'Debian environment' : 'Termux environment',
      envInfo ? envInfo.message : 'No native status available', envInfo ? envInfo.state : 'unknown');
    if (state.env === 'termux' && state.envDiag && state.envDiag.probe) {
      addCheck('Termux command execution', 'Read-only probe through RUN_COMMAND', state.envDiag.probe.ok ? 'ready' : 'failed');
    }
    var backends = status.backends || [];
    for (var b = 0; b < backends.length; b++) {
      var be = backends[b];
      if (!be.enabled) continue;
      var av = be.availability || {};
      addCheck(be.displayName + ' engine', av.message || '', av.state || 'unknown');
    }
    hero.appendChild(checks);
    var actions = el('div', 'aa-actions spread');
    var back = el('button', 'aa-btn ghost', 'Back');
    back.type = 'button';
    back.addEventListener('click', function () { state.step = 'prepare'; render(); });
    actions.appendChild(back);
    var right = el('div', 'aa-actions');
    right.style.marginTop = '0';
    var recheck = el('button', 'aa-btn', 'Re-run checks');
    recheck.type = 'button';
    recheck.addEventListener('click', function () { refreshStatus(); render(); });
    right.appendChild(recheck);
    var enter = el('button', 'aa-btn primary', 'Enter Anything-AI');
    enter.type = 'button';
    enter.disabled = !envReady;
    if (!envReady) enter.title = 'Finish the environment setup first';
    enter.addEventListener('click', function () {
      writeLS('anything_ai_onboarded', '1');
      state.step = 'workspace';
      render();
      if (!state.catalog) {
        setTimeout(function () { refreshCatalog(false); render(); }, 30);
      }
    });
    right.appendChild(enter);
    actions.appendChild(right);
    hero.appendChild(actions);
    if (!envReady) hero.appendChild(el('div', 'aa-note aa-warn', 'The chosen environment is not ready yet. Go back and finish or switch environments.'));
    inner.appendChild(hero);
  }

  function navItems() {
    return [
      ['chat', 'Chat', 'chat'],
      ['agents', 'Agents', 'agents'],
      ['environment', 'Environment', 'env'],
      ['integrations', 'Integrations', 'integrations'],
      ['settings', 'Settings', 'settings']
    ];
  }
  function switchView(view) {
    state.view = view;
    state.sheet = null;
    render();
    if (view === 'environment' && state.env === 'debian' && !state.debian) refreshDebian();
    if (view === 'integrations' && !state.catalog && !state.catalogLoading) {
      state.catalogLoading = true;
      render();
      setTimeout(function () { refreshCatalog(false); render(); }, 20);
    }
  }

  function renderWorkspace(root) {
    var ws = el('div', 'aa-workspace');
    var side = el('aside', 'aa-sidebar');
    side.appendChild(brandBlock('Coding workspace'));
    var nav = el('nav', 'aa-nav');
    nav.setAttribute('aria-label', 'Main navigation');
    navItems().forEach(function (item) {
      var btn = el('button', 'aa-nav-btn' + (state.view === item[0] ? ' active' : ''));
      btn.type = 'button';
      btn.appendChild(icon(item[2]));
      btn.appendChild(el('span', null, item[1]));
      btn.addEventListener('click', function () { switchView(item[0]); });
      nav.appendChild(btn);
    });
    side.appendChild(nav);
    var foot = el('div', 'aa-side-foot');
    var envRow = el('div', 'aa-side-env');
    var envs = (state.status && state.status.environments) || [];
    var curEnv = null;
    for (var i = 0; i < envs.length; i++) if (envs[i].kind === state.env) curEnv = envs[i];
    envRow.appendChild(el('span', 'aa-status-dot ' + (curEnv && curEnv.ready ? 'ok' : 'warn')));
    envRow.appendChild(el('span', null, state.env === 'debian' ? 'Built-in Debian' : 'Existing Termux'));
    foot.appendChild(envRow);
    var agyBtn = el('button', 'aa-btn ghost');
    agyBtn.type = 'button';
    agyBtn.style.width = '100%';
    agyBtn.appendChild(icon('agy'));
    agyBtn.appendChild(el('span', null, 'Antigravity workspace'));
    agyBtn.addEventListener('click', openAgyWorkspace);
    foot.appendChild(agyBtn);
    side.appendChild(foot);
    ws.appendChild(side);

    var main = el('main', 'aa-main');
    var top = el('header', 'aa-topbar');
    var titleMap = { chat: 'Chat', agents: 'Agents', environment: 'Environment', integrations: 'Integrations', settings: 'Settings' };
    top.appendChild(el('div', 'aa-topbar-title', titleMap[state.view] || 'Anything-AI'));
    var rightTop = el('div', 'aa-topbar-right');
    var envPill = el('span', 'aa-pill ' + (curEnv && curEnv.ready ? 'ok' : 'warn'));
    envPill.appendChild(el('span', 'aa-status-dot ' + (curEnv && curEnv.ready ? 'ok' : 'warn')));
    envPill.appendChild(el('span', null, state.env === 'debian' ? 'Debian' : 'Termux'));
    rightTop.appendChild(envPill);
    var refreshBtn = el('button', 'aa-icon-btn');
    refreshBtn.type = 'button';
    refreshBtn.title = 'Refresh status and models';
    refreshBtn.setAttribute('aria-label', 'Refresh status and models');
    refreshBtn.appendChild(icon('refresh'));
    refreshBtn.addEventListener('click', refreshAll);
    rightTop.appendChild(refreshBtn);
    top.appendChild(rightTop);
    main.appendChild(top);

    var content = el('div', 'aa-content');
    if (state.view === 'chat') renderChatView(content);
    else if (state.view === 'agents') renderAgentsView(content);
    else if (state.view === 'environment') renderEnvironmentView(content);
    else if (state.view === 'integrations') renderIntegrationsView(content);
    else if (state.view === 'settings') renderSettingsView(content);
    main.appendChild(content);
    ws.appendChild(main);
    root.appendChild(ws);

    if (state.sheet === 'model') renderModelSheet(ws);
  }

  function renderChatView(content) {
    var chat = el('div', 'aa-chat');
    var scroller = el('div', 'aa-chat-scroll');
    var inner = el('div', 'aa-chat-inner');
    if (!state.messages.length && !state.busy) {
      var empty = el('div', 'aa-empty');
      var img = el('img');
      img.src = './anything-ai/icon.png';
      img.alt = '';
      empty.appendChild(img);
      empty.appendChild(el('h2', null, 'Start a coding session'));
      empty.appendChild(el('p', null, 'Pick a live model from any connected engine, describe the task, and Anything-AI routes the turn to that engine in your selected project.'));
      var suggestions = el('div', 'aa-suggestions');
      [
        ['Explain this project', 'Summarize the structure and point out the most important files.'],
        ['Find a bug', 'Inspect recent changes and propose a minimal fix with tests.'],
        ['Plan a feature', 'Break the implementation into ordered steps before editing.'],
        ['Run the tests', 'Run the existing test suite and fix any failures.']
      ].forEach(function (s) {
        var btn = el('button', 'aa-suggestion');
        btn.type = 'button';
        btn.appendChild(el('strong', null, s[0]));
        btn.appendChild(el('span', null, s[1]));
        btn.addEventListener('click', function () { state.prompt = s[1]; syncComposerValue(); sendMessage(s[1]); });
        suggestions.appendChild(btn);
      });
      empty.appendChild(suggestions);
      inner.appendChild(empty);
    } else {
      for (var i = 0; i < state.messages.length; i++) {
        var m = state.messages[i];
        var msg = el('div', 'aa-msg ' + (m.role === 'user' ? 'user' : 'assistant') + (m.error ? ' error' : ''));
        var meta = el('div', 'aa-msg-meta');
        if (m.role === 'assistant') {
          meta.textContent = (m.model || 'Assistant') + (m.backend ? ' · ' + backendLabel(m.backend) : '');
        } else {
          meta.textContent = 'You';
        }
        msg.appendChild(meta);
        msg.appendChild(el('div', 'aa-msg-body', m.text));
        inner.appendChild(msg);
      }
      if (state.busy && state.pendingModel) {
        var pending = el('div', 'aa-msg assistant');
        var pmeta = el('div', 'aa-msg-meta', (state.pendingModel.displayName || state.pendingModel.model) + ' · ' + backendLabel(state.pendingModel.backend));
        pending.appendChild(pmeta);
        var pbody = el('div', 'aa-msg-body', 'Running agent request…');
        pending.appendChild(pbody);
        inner.appendChild(pending);
      }
    }
    scroller.appendChild(inner);
    chat.appendChild(scroller);

    var composerWrap = el('div', 'aa-composer-wrap');
    var composer = el('div', 'aa-composer');
    var ta = el('textarea');
    ta.placeholder = 'Describe the task for your coding agent…';
    ta.value = state.prompt;
    ta.setAttribute('aria-label', 'Message');
    ta.addEventListener('input', function () {
      state.prompt = ta.value;
      ta.style.height = 'auto';
      ta.style.height = Math.min(180, Math.max(46, ta.scrollHeight)) + 'px';
    });
    ta.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault();
        sendMessage();
      }
    });
    composer.appendChild(ta);

    var bar = el('div', 'aa-composer-bar');
    var modelBtn = el('button', 'aa-model-btn');
    modelBtn.type = 'button';
    modelBtn.title = 'Choose model';
    modelBtn.appendChild(icon('agents'));
    var selected = pickModel();
    var mText = el('span', 'aa-model-btn-text', selected ? selected.displayName : (state.catalogLoading ? 'Loading models…' : 'Choose a model'));
    modelBtn.appendChild(mText);
    if (selected) modelBtn.appendChild(el('small', null, backendLabel(selected.backend)));
    modelBtn.addEventListener('click', openModelSheet);
    bar.appendChild(modelBtn);

    var right = el('div', 'aa-composer-right');
    var projBtn = el('button', 'aa-btn ghost');
    projBtn.type = 'button';
    projBtn.style.minHeight = '32px';
    projBtn.style.padding = '5px 9px';
    projBtn.style.fontSize = '11.5px';
    projBtn.style.maxWidth = '260px';
    projBtn.style.overflow = 'hidden';
    projBtn.style.textOverflow = 'ellipsis';
    projBtn.style.whiteSpace = 'nowrap';
    projBtn.textContent = state.project || 'Set project path';
    projBtn.title = state.project || 'Set project path';
    projBtn.addEventListener('click', function () {
      state.view = 'settings';
      render();
    });
    right.appendChild(projBtn);
    var send = el('button', 'aa-send');
    send.type = 'button';
    send.disabled = state.busy || !state.prompt.trim();
    send.title = 'Send message';
    send.setAttribute('aria-label', 'Send message');
    send.appendChild(icon('send'));
    send.addEventListener('click', function () { sendMessage(); });
    ta.addEventListener('input', function () {
      state.prompt = ta.value;
      send.disabled = state.busy || !state.prompt.trim();
    });
    right.appendChild(send);
    bar.appendChild(right);
    composer.appendChild(bar);
    composerWrap.appendChild(composer);
    chat.appendChild(composerWrap);
    content.appendChild(chat);
    setTimeout(scrollChatToEnd, 0);
    if (!state.catalog && !state.catalogLoading) {
      state.catalogLoading = true;
      setTimeout(function () {
        refreshCatalog(false);
        if (state.view === 'chat') render();
      }, 40);
    }
  }

  function syncComposerValue() {
    var ta = document.querySelector('.aa-composer textarea');
    if (ta) ta.value = state.prompt;
  }

  function renderAgentsView(content) {
    var page = el('div', 'aa-page');
    page.appendChild(el('h1', 'aa-page-title', 'Agents'));
    page.appendChild(el('p', 'aa-page-desc', 'Every agent engine behind Anything-AI. Status, availability and capabilities are reported live by the native adapters; unavailable tools are never shown as ready.'));
    var actions = el('div', 'aa-actions');
    actions.style.marginBottom = '16px';
    var refresh = el('button', 'aa-btn', 'Refresh status');
    refresh.type = 'button';
    refresh.addEventListener('click', function () { refreshStatus(); render(); });
    refresh.appendChild(icon('refresh'));
    actions.appendChild(refresh);
    var diag = el('button', 'aa-btn');
    diag.type = 'button';
    diag.textContent = 'Run diagnostics';
    diag.addEventListener('click', function () {
      state.diagnostics = call('anythingGetDiagnostics', [], { ok: false, error: 'Diagnostics unavailable' });
      render();
    });
    actions.appendChild(diag);
    var oc = el('button', 'aa-btn');
    oc.type = 'button';
    oc.textContent = 'Start OpenCode server';
    oc.addEventListener('click', function () {
      var r = call('anythingStartOpenCodeServer', [], { ok: false, error: 'Start failed' });
      toast(r && r.ok ? 'OpenCode server start requested' : ('OpenCode start failed: ' + ((r && r.error) || 'unknown')));
      refreshStatus();
      render();
    });
    actions.appendChild(oc);
    page.appendChild(actions);
    var grid = el('div', 'aa-grid');
    var backends = (state.status && state.status.backends) || [];
    backends.forEach(function (b) {
      var card = el('div', 'aa-panel aa-panel-pad');
      var head = el('div', 'aa-agent-head');
      var titleWrap = el('div');
      titleWrap.appendChild(el('h3', 'aa-agent-name', b.displayName || b.id));
      titleWrap.appendChild(el('div', 'aa-agent-desc', (b.availability && b.availability.message) || ''));
      head.appendChild(titleWrap);
      var av = (b.availability && b.availability.state) || 'unknown';
      head.appendChild(el('span', 'aa-pill ' + statusClass(av), statusLabel(av)));
      card.appendChild(head);
      var caps = el('div', 'aa-caps');
      var capsObj = b.capabilities || {};
      Object.keys(capsObj).forEach(function (key) {
        if (capsObj[key]) caps.appendChild(el('span', 'aa-cap', key));
      });
      if (!Object.keys(capsObj).length) caps.appendChild(el('span', 'aa-cap', 'no capability data'));
      card.appendChild(caps);
      grid.appendChild(card);
    });
    if (!backends.length) grid.appendChild(el('div', 'aa-note', 'No agent status available. Tap Refresh status.'));
    page.appendChild(grid);
    if (state.diagnostics) {
      var d = el('div', 'aa-panel aa-panel-pad');
      d.style.marginTop = '14px';
      d.appendChild(el('h3', 'aa-panel-title', 'Diagnostics'));
      d.appendChild(el('div', 'aa-log', JSON.stringify(state.diagnostics, null, 2)));
      page.appendChild(d);
    }
    content.appendChild(page);
  }

  function renderEnvironmentView(content) {
    var page = el('div', 'aa-page');
    page.appendChild(el('h1', 'aa-page-title', 'Environment'));
    page.appendChild(el('p', 'aa-page-desc', 'Choose where agent CLIs run. Only the bare essentials are downloaded: a verified Debian rootfs plus sudo, passwd, ca-certificates, curl and git. Anything-AI never auto-installs Python, Node.js, OpenCode, Claude Code or other tools.'));
    var envGrid = el('div', 'aa-choice-grid');
    var envs = (state.status && state.status.environments) || [];
    function info(kind) {
      for (var i = 0; i < envs.length; i++) if (envs[i].kind === kind) return envs[i];
      return null;
    }
    ['debian', 'termux'].forEach(function (kind) {
      var nfo = info(kind);
      var card = el('div', 'aa-panel aa-panel-pad');
      card.style.borderColor = state.env === kind ? 'var(--aa-accent)' : '';
      var head = el('div', 'aa-agent-head');
      var tw = el('div');
      tw.appendChild(el('h3', 'aa-agent-name', kind === 'debian' ? 'Built-in Debian' : 'Existing Termux'));
      tw.appendChild(el('div', 'aa-agent-desc', kind === 'debian' ? 'Managed proot Debian container in app-private storage.' : 'Use your existing Termux installation via RUN_COMMAND.'));
      head.appendChild(tw);
      var av = nfo ? nfo.state : 'unknown';
      head.appendChild(el('span', 'aa-pill ' + statusClass(av), statusLabel(av)));
      card.appendChild(head);
      card.appendChild(el('p', 'aa-panel-desc', nfo ? nfo.message : 'No status available.'));
      var btnRow = el('div', 'aa-actions');
      if (state.env !== kind) {
        var use = el('button', 'aa-btn' + (kind === 'debian' ? ' primary' : ''), kind === 'debian' ? 'Use Built-in Debian' : 'Use Existing Termux');
        use.type = 'button';
        use.addEventListener('click', function () { selectEnvironment(kind); });
        btnRow.appendChild(use);
      } else {
        btnRow.appendChild(el('span', 'aa-pill ok', 'Selected environment'));
      }
      if (kind === 'termux') {
        var check = el('button', 'aa-btn', 'Check Termux');
        check.type = 'button';
        check.addEventListener('click', refreshEnvDiagnostics);
        btnRow.appendChild(check);
      }
      card.appendChild(btnRow);
      envGrid.appendChild(card);
    });
    page.appendChild(envGrid);

    if (state.env === 'debian') {
      var panel = el('div', 'aa-panel aa-panel-pad');
      panel.style.marginTop = '16px';
      panel.appendChild(el('h3', 'aa-panel-title', 'Debian base setup'));
      panel.appendChild(el('p', 'aa-panel-desc', 'Debian Trixie rootfs is downloaded once (~35 MB), SHA-256 verified and extracted by the bundled Termux proot runtime. Package install is limited to sudo, passwd, ca-certificates, curl and git.'));
      var ds = state.debian;
      if (ds && ds.ok) {
        var row = el('div', 'aa-actions');
        row.appendChild(el('span', 'aa-status-dot ' + (ds.installed ? 'ok' : (ds.running ? 'warn' : (ds.failed ? 'err' : '')))));
        row.appendChild(el('span', 'aa-note', (ds.installed ? 'Installed. ' : '') + (ds.phase || 'Idle') + (typeof ds.progress === 'number' ? ' · ' + ds.progress + '%' : '')));
        panel.appendChild(row);
        if (ds.running) {
          var bar = el('div', 'aa-progress');
          var fill = el('div', 'aa-progress-fill');
          fill.style.width = Math.max(0, Math.min(100, ds.progress || 0)) + '%';
          bar.appendChild(fill);
          panel.appendChild(bar);
        }
        if (ds.error) panel.appendChild(el('div', 'aa-note aa-danger', 'Error: ' + ds.error));
        if (ds.log) panel.appendChild(el('div', 'aa-log', ds.log));
        var row2 = el('div', 'aa-actions');
        var install = el('button', 'aa-btn primary', ds.running ? 'Installing…' : (ds.installed ? 'Verify / repair base' : 'Install Debian base'));
        install.type = 'button';
        install.disabled = !!ds.running;
        install.addEventListener('click', startDebian);
        row2.appendChild(install);
        var ref = el('button', 'aa-btn', 'Refresh');
        ref.type = 'button';
        ref.addEventListener('click', refreshDebian);
        row2.appendChild(ref);
        panel.appendChild(row2);
      } else {
        var row3 = el('div', 'aa-actions');
        var install0 = el('button', 'aa-btn primary', 'Install Debian base');
        install0.type = 'button';
        install0.addEventListener('click', startDebian);
        row3.appendChild(install0);
        var ref0 = el('button', 'aa-btn', 'Refresh');
        ref0.type = 'button';
        ref0.addEventListener('click', refreshDebian);
        row3.appendChild(ref0);
        panel.appendChild(row3);
      }
      page.appendChild(panel);
    } else {
      var tpanel = el('div', 'aa-panel aa-panel-pad');
      tpanel.style.marginTop = '16px';
      tpanel.appendChild(el('h3', 'aa-panel-title', 'Termux status'));
      tpanel.appendChild(el('p', 'aa-panel-desc', 'Anything-AI only runs commands through Termux RUN_COMMAND. It does not install or upgrade packages in Termux. Enable allow-external-apps=true in ~/.termux/termux.properties and grant com.termux.permission.RUN_COMMAND.'));
      if (state.envDiag) tpanel.appendChild(el('div', 'aa-log', JSON.stringify(state.envDiag, null, 2)));
      page.appendChild(tpanel);
    }
    content.appendChild(page);
  }

  function renderIntegrationsView(content) {
    var page = el('div', 'aa-page');
    page.appendChild(el('h1', 'aa-page-title', 'Integrations'));
    page.appendChild(el('p', 'aa-page-desc', 'Provider connections stay in each engine\'s own configuration. This view shows the live model catalog from those engines; no API keys are shown or stored by Anything-AI.'));
    var head = el('div', 'aa-actions');
    head.style.marginBottom = '14px';
    var ref = el('button', 'aa-btn');
    ref.type = 'button';
    ref.appendChild(icon('refresh'));
    ref.appendChild(el('span', null, state.catalogLoading ? 'Refreshing…' : 'Refresh model catalog'));
    ref.disabled = !!state.catalogLoading;
    ref.addEventListener('click', function () {
      state.catalogLoading = true;
      render();
      setTimeout(function () { refreshCatalog(true); render(); }, 30);
    });
    head.appendChild(ref);
    if (state.catalog && state.catalog.fetchedAtMs) {
      head.appendChild(el('span', 'aa-note', 'Updated ' + new Date(state.catalog.fetchedAtMs).toLocaleTimeString()));
    }
    page.appendChild(head);
    var catalog = state.catalog;
    if (!catalog) {
      page.appendChild(el('div', 'aa-note', state.catalogLoading ? 'Loading model catalog…' : 'No catalog loaded yet. Tap Refresh model catalog.'));
      content.appendChild(page);
      return;
    }
    if (!catalog.ok) {
      page.appendChild(el('div', 'aa-note aa-danger', 'Catalog unavailable: ' + (catalog.error || 'unknown error')));
      content.appendChild(page);
      return;
    }
    var models = catalog.models || [];
    if (!models.length) {
      page.appendChild(el('div', 'aa-panel aa-panel-pad'));
      page.lastChild.appendChild(el('h3', 'aa-panel-title', 'No models discovered yet'));
      page.lastChild.appendChild(el('p', 'aa-panel-desc', 'Start the relevant agent in the selected environment (for example `opencode serve --port 4096 --hostname 127.0.0.1`) and refresh. Anything-AI does not hardcode model names.'));
    }
    var groups = {};
    models.forEach(function (m) {
      var key = m.backend + '\n' + m.provider;
      if (!groups[key]) groups[key] = { backend: m.backend, provider: m.provider, items: [] };
      groups[key].items.push(m);
    });
    Object.keys(groups).sort().forEach(function (key) {
      var g = groups[key];
      var group = el('div', 'aa-group');
      var gh = el('div', 'aa-group-head');
      gh.appendChild(el('h3', 'aa-group-title', (backendLabel(g.backend) || g.backend) + ' · ' + g.provider));
      gh.appendChild(el('span', 'aa-note', g.items.length + ' model' + (g.items.length === 1 ? '' : 's')));
      group.appendChild(gh);
      var list = el('div', 'aa-model-list');
      g.items.forEach(function (m) {
        var row = el('div', 'aa-model-row');
        row.style.cursor = 'default';
        var left = el('div');
        left.appendChild(el('div', 'aa-model-name', m.displayName));
        left.appendChild(el('div', 'aa-model-sub', m.model + (m.variant ? ' · ' + m.variant : '') + ' · ' + m.authState));
        row.appendChild(left);
        var tags = el('div', 'aa-actions');
        tags.style.marginTop = '0';
        if (m.free) tags.appendChild(el('span', 'aa-tag free', 'free'));
        if (!m.available) tags.appendChild(el('span', 'aa-tag', 'unavailable'));
        row.appendChild(tags);
        list.appendChild(row);
      });
      group.appendChild(list);
      page.appendChild(group);
    });
    if (catalog.errors && catalog.errors.length) {
      var errBox = el('div', 'aa-panel aa-panel-pad');
      errBox.appendChild(el('h3', 'aa-panel-title', 'Engine errors'));
      errBox.appendChild(el('div', 'aa-log', JSON.stringify(catalog.errors, null, 2)));
      page.appendChild(errBox);
    }
    content.appendChild(page);
  }

  function renderSettingsView(content) {
    var page = el('div', 'aa-page');
    page.appendChild(el('h1', 'aa-page-title', 'Settings'));
    page.appendChild(el('p', 'aa-page-desc', 'Workspace preferences and diagnostics. Nothing here uploads data or modifies your environment automatically.'));
    var projPanel = el('div', 'aa-panel aa-panel-pad');
    projPanel.style.marginBottom = '14px';
    projPanel.appendChild(el('h3', 'aa-panel-title', 'Project path'));
    projPanel.appendChild(el('p', 'aa-panel-desc', 'Project folder used as the working directory when an agent runs. Use a path accessible to the selected environment (for example /storage/emulated/0/Documents/my-app or a Termux-accessible path).'));
    var input = el('input', 'aa-input');
    input.type = 'text';
    input.placeholder = '/storage/emulated/0/Documents/my-app';
    input.value = state.project;
    input.addEventListener('input', function () {
      state.project = input.value;
      writeLS('anything_ai_project', state.project);
    });
    projPanel.appendChild(input);
    page.appendChild(projPanel);

    var chatPanel = el('div', 'aa-panel aa-panel-pad');
    chatPanel.style.marginBottom = '14px';
    chatPanel.appendChild(el('h3', 'aa-panel-title', 'Conversation'));
    chatPanel.appendChild(el('p', 'aa-panel-desc', 'Chat history is stored locally on this device for the Anything-AI webview.'));
    var cRow = el('div', 'aa-actions');
    var clear = el('button', 'aa-btn danger');
    clear.type = 'button';
    clear.appendChild(icon('trash'));
    clear.appendChild(el('span', null, 'Clear local chat'));
    clear.addEventListener('click', clearChat);
    cRow.appendChild(clear);
    chatPanel.appendChild(cRow);
    page.appendChild(chatPanel);

    var envPanel = el('div', 'aa-panel aa-panel-pad');
    envPanel.style.marginBottom = '14px';
    envPanel.appendChild(el('h3', 'aa-panel-title', 'Setup'));
    envPanel.appendChild(el('p', 'aa-panel-desc', 'Re-run environment selection and verification without deleting projects or chat history.'));
    var sRow = el('div', 'aa-actions');
    var re = el('button', 'aa-btn');
    re.type = 'button';
    re.textContent = 'Restart setup wizard';
    re.addEventListener('click', function () {
      writeLS('anything_ai_onboarded', '0');
      state.step = 'welcome';
      render();
    });
    sRow.appendChild(re);
    var diag = el('button', 'aa-btn');
    diag.type = 'button';
    diag.textContent = 'Show diagnostics';
    diag.addEventListener('click', function () {
      state.diagnostics = call('anythingGetDiagnostics', [], { ok: false, error: 'Diagnostics unavailable' });
      render();
    });
    sRow.appendChild(diag);
    envPanel.appendChild(sRow);
    if (state.diagnostics) envPanel.appendChild(el('div', 'aa-log', JSON.stringify(state.diagnostics, null, 2)));
    page.appendChild(envPanel);

    var about = el('div', 'aa-panel aa-panel-pad');
    about.appendChild(el('h3', 'aa-panel-title', 'About'));
    about.appendChild(el('p', 'aa-panel-desc', 'Anything-AI · ' + ((state.status && state.status.version) || '') + ' · Apache-2.0. Antigravity, OpenCode and Claude Code are independent projects and trademarks of their respective owners.'));
    page.appendChild(about);
    content.appendChild(page);
  }

  function renderModelSheet(ws) {
    var backdrop = el('div', 'aa-sheet-backdrop');
    backdrop.addEventListener('click', function (ev) { if (ev.target === backdrop) closeSheet(); });
    var sheet = el('div', 'aa-sheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', 'Choose a model');
    var head = el('div', 'aa-sheet-head');
    var titles = el('div');
    titles.appendChild(el('h3', 'aa-sheet-title', 'Choose a model'));
    titles.appendChild(el('div', 'aa-note', 'Grouped by agent engine and provider. Only live catalog entries are shown.'));
    head.appendChild(titles);
    var close = el('button', 'aa-icon-btn');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close model picker');
    close.appendChild(icon('close'));
    close.addEventListener('click', closeSheet);
    head.appendChild(close);
    sheet.appendChild(head);
    var body = el('div', 'aa-sheet-body');
    var searchWrap = el('div', 'aa-search');
    searchWrap.appendChild(icon('search'));
    var search = el('input', 'aa-input');
    search.placeholder = 'Search models, providers or engines';
    search.value = state.modelQuery;
    search.addEventListener('input', function () {
      state.modelQuery = search.value;
      state.modelFocus = true;
      render();
    });
    searchWrap.appendChild(search);
    body.appendChild(searchWrap);
    if (state.modelFocus) {
      state.modelFocus = false;
      setTimeout(function () {
        var s = document.querySelector('.aa-sheet .aa-search .aa-input');
        if (s) { try { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } catch (e) {} }
      }, 0);
    }
    if (!state.catalog) {
      body.appendChild(el('div', 'aa-note', state.catalogLoading ? 'Loading catalog…' : 'No catalog loaded.'));
    } else if (!state.catalog.ok) {
      body.appendChild(el('div', 'aa-note aa-danger', 'Catalog error: ' + (state.catalog.error || 'unknown')));
    } else {
      var q = (state.modelQuery || '').trim().toLowerCase();
      var models = (state.catalog.models || []).filter(function (m) {
        if (!q) return true;
        return (String(m.displayName) + ' ' + m.provider + ' ' + m.model + ' ' + m.backend).toLowerCase().indexOf(q) >= 0;
      });
      if (!models.length) {
        body.appendChild(el('div', 'aa-note', (state.catalog.models || []).length ? 'No models match your search.' : 'No models discovered yet. Start an agent engine in the selected environment, then refresh.'));
      }
      var grouped = {};
      models.forEach(function (m) {
        var g = m.backend + '\n' + m.provider;
        if (!grouped[g]) grouped[g] = { backend: m.backend, provider: m.provider, items: [] };
        grouped[g].items.push(m);
      });
      Object.keys(grouped).sort().forEach(function (key) {
        var g = grouped[key];
        var group = el('div', 'aa-group');
        var gh = el('div', 'aa-group-head');
        gh.appendChild(el('h3', 'aa-group-title', (backendLabel(g.backend) || g.backend) + ' · ' + g.provider));
        group.appendChild(gh);
        var list = el('div', 'aa-model-list');
        g.items.forEach(function (m) {
          var row = el('button', 'aa-model-row' + (m.key === state.selectedKey ? ' selected' : ''));
          row.type = 'button';
          row.disabled = !m.available;
          var left = el('div');
          left.appendChild(el('div', 'aa-model-name', m.displayName));
          left.appendChild(el('div', 'aa-model-sub', m.model + (m.variant ? ' · ' + m.variant : '')));
          row.appendChild(left);
          var tags = el('div', 'aa-actions');
          tags.style.marginTop = '0';
          if (m.free) tags.appendChild(el('span', 'aa-tag free', 'free'));
          if (!m.available) tags.appendChild(el('span', 'aa-tag', 'unavailable'));
          row.appendChild(tags);
          row.addEventListener('click', function () { selectModel(m); });
          list.appendChild(row);
        });
        group.appendChild(list);
        body.appendChild(group);
      });
    }
    var refreshRow = el('div', 'aa-actions');
    var ref = el('button', 'aa-btn');
    ref.type = 'button';
    ref.appendChild(icon('refresh'));
    ref.appendChild(el('span', null, state.catalogLoading ? 'Refreshing…' : 'Refresh catalog'));
    ref.disabled = !!state.catalogLoading;
    ref.addEventListener('click', function () {
      state.catalogLoading = true;
      render();
      setTimeout(function () { refreshCatalog(true); render(); }, 30);
    });
    refreshRow.appendChild(ref);
    body.appendChild(refreshRow);
    sheet.appendChild(body);
    backdrop.appendChild(sheet);
    ws.appendChild(backdrop);
  }

  // ---------------------------------------------------------------------------
  // Main render
  // ---------------------------------------------------------------------------
  function render() {
    installStyle();
    if (!appEl) {
      appEl = document.createElement('div');
      appEl.id = APP_ID;
      document.body.appendChild(appEl);
    }
    clear(appEl);
    if (!bridge) {
      var wrap = el('div', 'aa-onboard');
      var inner = el('div', 'aa-onboard-inner');
      var top = el('div', 'aa-onboard-top');
      top.appendChild(brandBlock(''));
      inner.appendChild(top);
      var hero = el('div', 'aa-onboard-hero');
      hero.appendChild(el('h1', 'aa-onboard-title', 'Open Anything-AI in the Android app'));
      hero.appendChild(el('p', 'aa-onboard-desc', 'This workspace talks to native agent adapters through the Android WebView bridge. Previewing the page in a desktop browser cannot run environments or agents.'));
      inner.appendChild(hero);
      wrap.appendChild(inner);
      appEl.appendChild(wrap);
      return;
    }
    if (state.step === 'workspace') {
      renderWorkspace(appEl);
    } else {
      renderOnboarding(appEl);
    }
  }

  function ensureAgyReturnButton() {
    if (document.getElementById('aa-agy-return')) return;
    var btn = document.createElement('button');
    btn.id = 'aa-agy-return';
    btn.type = 'button';
    btn.textContent = '← Anything-AI';
    btn.addEventListener('click', closeAgyWorkspace);
    document.body.appendChild(btn);
  }

  function boot() {
    installStyle();
    ensureAgyReturnButton();
    var bootEl = document.getElementById('aa-boot');
    if (bootEl && bootEl.parentNode) bootEl.parentNode.removeChild(bootEl);
    if (!bridge) {
      state.booted = true;
      state.step = 'workspace';
      render();
      return;
    }
    // Keep the boot screen visible for one frame while the native bridge answers.
    setTimeout(function () {
      if (state.env === 'termux' || state.env === 'debian') {
        call('anythingSetEnvironment', [state.env], null);
      }
      refreshStatus();
      if (state.env === 'debian') {
        state.debian = call('anythingGetDebianSetupStatus', [], null);
      }
      if (state.step === 'workspace') {
        refreshCatalog(false);
      }
      state.booted = true;
      render();
      if (state.debian && state.debian.running) {
        clearTimeout(state.debianTimer);
        state.debianTimer = setTimeout(function () { refreshDebian(); renderIfNeededForProgress(); }, 1200);
      }
      if (state.step === 'workspace' && !state.catalog) {
        setTimeout(function () { refreshCatalog(true); render(); }, 60);
      }
    }, 30);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
