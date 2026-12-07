/* Local ChatGPT conversation capture. No conversation API, telemetry or uploads. */
(() => {
  'use strict';
  if (document.getElementById('gpt-share-local')) return;

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Trusted-Types-safe DOM helpers (no innerHTML / raw HTML strings anywhere in UI).
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (value == null || value === false) continue;
      if (key === 'className') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'style') node.style.cssText = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
      else if (value === true) node.setAttribute(key, '');
      else node.setAttribute(key, String(value));
    }
    for (const child of children.flat()) {
      if (child == null || child === false) continue;
      node.append(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
    }
    return node;
  }

  function svgIcon(viewBox, specs, size = 16) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    for (const [tag, attrs] of specs) {
      const shape = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) shape.setAttribute(k, String(v));
      svg.append(shape);
    }
    return svg;
  }

  const ICONS = {
    image: (s = 16) => svgIcon('0 0 24 24', [
      ['rect', { x: 3, y: 3, width: 18, height: 18, rx: 3 }],
      ['circle', { cx: 8.5, cy: 8.5, r: 1.5 }],
      ['path', { d: 'm3 17 5-5 4 4 4-5.5 5 6.5' }]
    ], s),
    pick: (s = 16) => svgIcon('0 0 24 24', [
      ['path', { d: 'M4 9V5a1 1 0 0 1 1-1h4' }],
      ['path', { d: 'M15 4h4a1 1 0 0 1 1 1v4' }],
      ['path', { d: 'M20 15v4a1 1 0 0 1-1 1h-4' }],
      ['path', { d: 'M9 20H5a1 1 0 0 1-1-1v-4' }],
      ['path', { d: 'm11 11 7 2.5-3.2 1.3-1.3 3.2z' }]
    ], s),
    close: (s = 16) => svgIcon('0 0 24 24', [
      ['path', { d: 'M18 6 6 18' }],
      ['path', { d: 'm6 6 12 12' }]
    ], s),
    copy: (s = 14) => svgIcon('0 0 24 24', [
      ['rect', { x: 9, y: 9, width: 13, height: 13, rx: 2 }],
      ['path', { d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' }]
    ], s),
    download: (s = 14) => svgIcon('0 0 24 24', [
      ['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }],
      ['path', { d: 'm7 10 5 5 5-5' }],
      ['path', { d: 'M12 15V3' }]
    ], s),
    sliders: (s = 14) => svgIcon('0 0 24 24', [
      ['path', { d: 'M4 21v-7' }], ['path', { d: 'M4 10V3' }],
      ['path', { d: 'M12 21v-9' }], ['path', { d: 'M12 8V3' }],
      ['path', { d: 'M20 21v-5' }], ['path', { d: 'M20 12V3' }],
      ['path', { d: 'M2 14h4' }], ['path', { d: 'M10 8h4' }], ['path', { d: 'M18 16h4' }]
    ], s),
    refresh: (s = 13) => svgIcon('0 0 24 24', [
      ['path', { d: 'M21 12a9 9 0 1 1-2.64-6.36' }],
      ['path', { d: 'M21 3v6h-6' }]
    ], s),
    arrowLeft: (s = 14) => svgIcon('0 0 24 24', [
      ['path', { d: 'm15 18-6-6 6-6' }]
    ], s),
    spark: (s = 15) => svgIcon('0 0 24 24', [
      ['path', { d: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z' }]
    ], s)
  };

  let ttPolicy = null;
  function getTTPolicy() {
    if (ttPolicy !== null) return ttPolicy;
    try {
      ttPolicy = window.trustedTypes?.createPolicy?.('gpt-share-local', { createHTML: s => s }) || false;
    } catch {
      ttPolicy = false;
    }
    return ttPolicy;
  }

  function isPageDark() {
    const html = document.documentElement;
    if (html.classList.contains('dark') || html.getAttribute('data-theme') === 'dark' || document.body?.classList.contains('dark')) return true;
    if (html.classList.contains('light') || html.getAttribute('data-theme') === 'light') return false;
    const bg = getComputedStyle(document.body || html).backgroundColor || '';
    const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
    if (m && (m[4] === undefined || parseFloat(m[4]) > 0.2)) {
      const lum = (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) / 255;
      return lum < 0.45;
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches || false;
  }

  // Mount Shadow DOM on <html> so React body hydration/re-renders never destroy it.
  const host = document.createElement('div');
  host.id = 'gpt-share-local';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483600;pointer-events:none;';
  const ui = host.attachShadow({ mode: 'open' });
  (document.documentElement || document.body).append(host);

  const uiStyle = document.createElement('style');
  uiStyle.textContent = `
    :host{all:initial;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif;font-size:14px;-webkit-font-smoothing:antialiased}
    *{box-sizing:border-box}
    [hidden]{display:none!important}
    button,input,select{font:inherit;outline:none}
    button,input,select{pointer-events:auto}
    .shell{
      --bg:rgba(255,255,255,.94);
      --bg-solid:#ffffff;
      --surface:#f5f6f8;
      --surface-hover:#eceef2;
      --card:#ffffff;
      --border:rgba(15,23,42,.10);
      --border-strong:rgba(15,23,42,.18);
      --fg:#111318;
      --fg-muted:#606774;
      --fg-subtle:#8b93a1;
      --accent:#111318;
      --accent-hover:#2b303a;
      --accent-fg:#ffffff;
      --brand:#10a37f;
      --brand-soft:rgba(16,163,127,.11);
      --brand-border:rgba(16,163,127,.35);
      --user-soft:rgba(59,130,246,.10);
      --user-fg:#2563eb;
      --danger:#dc2626;
      --danger-soft:rgba(220,38,38,.09);
      --shadow-sm:0 2px 10px rgba(15,23,42,.08),0 0 0 1px var(--border);
      --shadow-lg:0 24px 64px rgba(15,23,42,.20),0 4px 16px rgba(15,23,42,.08),0 0 0 1px var(--border);
      --veil:rgba(15,23,42,.34);
      color:var(--fg);
    }
    .shell[data-ui="dark"]{
      --bg:rgba(26,27,31,.94);
      --bg-solid:#1a1b1f;
      --surface:#24262c;
      --surface-hover:#2e3139;
      --card:#202227;
      --border:rgba(255,255,255,.10);
      --border-strong:rgba(255,255,255,.18);
      --fg:#f3f4f6;
      --fg-muted:#a0a6b3;
      --fg-subtle:#717886;
      --accent:#f3f4f6;
      --accent-hover:#ffffff;
      --accent-fg:#111318;
      --brand:#19c395;
      --brand-soft:rgba(25,195,149,.16);
      --brand-border:rgba(25,195,149,.42);
      --user-soft:rgba(96,165,250,.16);
      --user-fg:#93c5fd;
      --danger:#f87171;
      --danger-soft:rgba(248,113,113,.14);
      --shadow-sm:0 4px 16px rgba(0,0,0,.38),0 0 0 1px var(--border);
      --shadow-lg:0 28px 72px rgba(0,0,0,.55),0 0 0 1px var(--border);
      --veil:rgba(0,0,0,.52);
    }
    button{
      display:inline-flex;align-items:center;justify-content:center;gap:6px;
      border:1px solid var(--border);background:var(--card);color:var(--fg);
      border-radius:10px;padding:8px 12px;cursor:pointer;font-weight:500;
      transition:background .15s ease,border-color .15s ease,transform .15s ease,opacity .15s ease,box-shadow .15s ease;
    }
    button:hover:not(:disabled){background:var(--surface-hover);border-color:var(--border-strong)}
    button:active:not(:disabled){transform:scale(.98)}
    button:focus-visible{box-shadow:0 0 0 2px var(--bg-solid),0 0 0 4px var(--brand)}
    button:disabled{opacity:.42;cursor:not-allowed}
    .primary{background:var(--accent);color:var(--accent-fg);border-color:transparent;font-weight:600}
    .primary:hover:not(:disabled){background:var(--accent-hover);border-color:transparent}
    .ghost{background:transparent;border-color:transparent;color:var(--fg-muted)}
    .ghost:hover:not(:disabled){background:var(--surface);color:var(--fg);border-color:transparent}

    /* Floating Dock */
    #dock{
      position:fixed;right:20px;bottom:92px;display:inline-flex;align-items:center;
      background:var(--bg);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);
      border-radius:999px;padding:4px;box-shadow:var(--shadow-sm);pointer-events:auto;
      transition:transform .2s cubic-bezier(.22,1,.36,1),opacity .2s ease;
    }
    #dock:hover{transform:translateY(-1px)}
    #dock[hidden]{display:none}
    #launch{
      border:0;background:transparent;color:var(--fg);border-radius:999px;
      padding:8px 13px;font-size:13px;font-weight:600;gap:7px;
    }
    #launch:hover:not(:disabled){background:var(--surface-hover)}
    #launch svg{color:var(--brand)}
    .dock-sep{width:1px;height:18px;background:var(--border);margin:0 2px}
    #pick-trigger{
      border:0;background:transparent;color:var(--fg-muted);border-radius:999px;
      width:34px;height:34px;padding:0;
    }
    #pick-trigger:hover:not(:disabled){background:var(--surface-hover);color:var(--fg)}

    /* Hover Quick-Action Pill (Shadow DOM overlay on assistant messages) */
    #hover-pill{
      position:fixed;display:none;align-items:center;gap:2px;padding:3px;
      background:var(--bg);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
      border-radius:10px;box-shadow:var(--shadow-sm);pointer-events:auto;z-index:2;
      transition:opacity .12s ease;
    }
    #hover-pill button{
      border:0;background:transparent;color:var(--fg);padding:5px 8px;
      border-radius:7px;font-size:12px;font-weight:500;gap:5px;
    }
    #hover-pill button:hover:not(:disabled){background:var(--surface-hover)}
    #hover-pill .hp-copy svg{color:var(--brand)}

    /* Modal Veil & Studio Panel */
    #veil{
      position:fixed;inset:0;background:var(--veil);backdrop-filter:blur(3px);
      -webkit-backdrop-filter:blur(3px);pointer-events:auto;display:none;
    }
    #panel{
      position:fixed;right:16px;top:16px;bottom:16px;
      width:min(520px,calc(100vw - 32px));
      background:var(--bg-solid);border-radius:20px;box-shadow:var(--shadow-lg);
      pointer-events:auto;display:none;overflow:hidden;flex-direction:column;
    }
    header{
      display:flex;align-items:center;justify-content:space-between;gap:12px;
      padding:18px 20px 14px;border-bottom:1px solid var(--border);
    }
    .head-title{display:flex;align-items:center;gap:10px;min-width:0}
    .head-icon{
      width:32px;height:32px;border-radius:10px;background:var(--brand-soft);color:var(--brand);
      display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;
    }
    .head-text{min-width:0}
    h2{margin:0;font-size:16px;font-weight:700;letter-spacing:-.02em;line-height:1.25}
    .subtitle{font-size:11.5px;color:var(--fg-muted);margin-top:2px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    .badge{
      display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border-radius:999px;
      background:var(--surface);color:var(--fg-muted);font-size:11px;font-weight:500;
    }
    .badge.ok{background:var(--brand-soft);color:var(--brand)}
    #close{width:32px;height:32px;padding:0;border-radius:999px;border:0;background:transparent;color:var(--fg-muted);font-size:18px;flex-shrink:0}
    #close:hover{background:var(--surface);color:var(--fg)}

    /* Options Studio Strip */
    .options{padding:14px 20px 10px;display:flex;flex-direction:column;gap:12px}
    .field{display:flex;flex-direction:column;gap:6px;font-size:12px;color:var(--fg-muted);font-weight:500}
    .field-row{display:flex;align-items:center;justify-content:space-between}
    .input-wrap{position:relative;display:flex;align-items:center}
    #title{
      width:100%;padding:9px 12px;border:1px solid var(--border);background:var(--surface);
      border-radius:10px;color:var(--fg);font-size:13px;transition:border-color .15s,background .15s;
    }
    #title:focus{border-color:var(--brand);background:var(--card)}
    .sr-select{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}

    /* Visual Theme Swatches */
    .swatches{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
    .swatch{
      flex-direction:column;gap:5px;padding:7px 6px;border-radius:11px;
      border:1.5px solid var(--border);background:var(--card);font-size:11.5px;color:var(--fg-muted);
    }
    .swatch:hover:not(:disabled){border-color:var(--border-strong);background:var(--surface)}
    .swatch[aria-pressed="true"]{border-color:var(--brand);background:var(--brand-soft);color:var(--fg);font-weight:600}
    .swatch-dot{width:100%;height:18px;border-radius:6px;border:1px solid rgba(128,128,128,.2)}
    .swatch-dot.light{background:linear-gradient(135deg,#ffffff 55%,#f1f3f6 100%)}
    .swatch-dot.paper{background:linear-gradient(135deg,#faf7f0 55%,#ebe3d5 100%)}
    .swatch-dot.dark{background:linear-gradient(135deg,#1d1f25 55%,#0e0f13 100%)}
    .swatch-dot.aurora{background:linear-gradient(135deg,#dbeafe 0%,#ede9fe 52%,#fce7f3 100%)}

    /* Segmented Length Pill */
    .segmented{
      display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:3px;
      background:var(--surface);border-radius:10px;border:1px solid var(--border);
    }
    .seg-btn{
      border:0;background:transparent;color:var(--fg-muted);border-radius:7px;
      padding:6px 8px;font-size:12px;font-weight:500;
    }
    .seg-btn:hover:not(:disabled){background:transparent;color:var(--fg)}
    .seg-btn[aria-pressed="true"]{background:var(--card);color:var(--fg);font-weight:600;box-shadow:0 1px 4px rgba(0,0,0,.08)}

    /* Selection Toolbar */
    .tools{
      display:flex;align-items:center;flex-wrap:wrap;gap:6px;
      padding:6px 20px 10px;border-bottom:1px solid var(--border);
    }
    .tools button{font-size:12px;padding:5px 10px;border-radius:8px;background:var(--surface);border-color:transparent;color:var(--fg)}
    .tools button:hover:not(:disabled){background:var(--surface-hover)}
    .tools button.accent-chip{background:var(--brand-soft);color:var(--brand)}
    .tools button.accent-chip:hover:not(:disabled){background:var(--brand-soft);border-color:var(--brand-border)}
    #count{
      font-size:11.5px;color:var(--fg-muted);margin-left:auto;font-weight:600;
      padding:3px 9px;border-radius:999px;background:var(--surface);
    }

    /* Status Bar */
    #status{
      padding:10px 20px 6px;color:var(--fg-muted);font-size:12px;line-height:1.55;
      white-space:pre-wrap;min-height:16px;
    }
    #status:empty{display:none}
    .error{color:var(--danger)!important}

    /* Message List */
    #list{
      margin:4px 20px 0;overflow:auto;flex:1;min-height:90px;
      display:flex;flex-direction:column;gap:8px;padding-bottom:8px;
    }
    .empty-state{
      padding:28px 18px;text-align:center;border:1.5px dashed var(--border-strong);
      border-radius:14px;color:var(--fg-muted);font-size:13px;line-height:1.7;
      display:flex;flex-direction:column;align-items:center;gap:10px;
    }
    .row{
      display:flex;gap:11px;align-items:flex-start;padding:11px 13px;
      border:1px solid var(--border);border-radius:12px;background:var(--card);
      cursor:pointer;transition:border-color .15s,background .15s;
    }
    .row:hover{border-color:var(--border-strong);background:var(--surface)}
    .row.is-selected{border-color:var(--brand-border);background:var(--brand-soft)}
    .row input{margin-top:3px;width:15px;height:15px;accent-color:var(--brand);cursor:pointer;flex-shrink:0}
    .row span{overflow:hidden;line-height:1.55;flex:1;min-width:0}
    .row b{
      display:inline-flex;align-items:center;font-size:11px;font-weight:700;
      padding:1px 7px;border-radius:6px;margin-bottom:4px;
      background:var(--brand-soft);color:var(--brand);
    }
    .row.is-user b{background:var(--user-soft);color:var(--user-fg)}
    .row small{
      display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;
      font-size:12.5px;color:var(--fg-muted);white-space:pre-wrap;
      overflow-wrap:anywhere;overflow:hidden;
    }

    /* Preview Area */
    #previews{overflow:auto;flex:1;display:none;padding:10px 20px 18px}
    .preview-bar{
      display:flex;align-items:center;gap:8px;flex-wrap:wrap;
      padding:10px 12px;margin-bottom:14px;border-radius:12px;
      background:var(--surface);border:1px solid var(--border);
    }
    .preview-bar .swatches{flex:1;min-width:210px;gap:6px}
    .preview-bar .swatch{padding:4px 5px;font-size:11px;gap:3px}
    .preview-bar .swatch-dot{height:12px}
    .preview{
      margin-bottom:18px;border:1px solid var(--border);border-radius:14px;
      padding:12px;background:var(--surface);
    }
    .preview-meta{
      display:flex;align-items:center;justify-content:space-between;
      font-size:11.5px;color:var(--fg-muted);margin-bottom:8px;font-weight:500;
    }
    .preview img{
      display:block;width:100%;border-radius:10px;background:#fff;
      box-shadow:0 2px 12px rgba(0,0,0,.08);
    }
    .actions{display:flex;gap:8px;margin-bottom:10px}
    .actions button{flex:1;font-size:12.5px;padding:7px 10px}

    /* Footer */
    footer{
      padding:14px 20px;display:flex;gap:8px;border-top:1px solid var(--border);
      background:var(--bg-solid);margin-top:8px;
    }
    footer .primary{flex:1;padding:10px 16px;font-size:13.5px}
    #cancel{display:none;color:var(--danger);border-color:var(--danger-soft);background:var(--danger-soft)}

    /* Toast */
    #toast{
      display:none;position:fixed;left:50%;bottom:26px;transform:translateX(-50%);
      max-width:calc(100vw - 32px);padding:11px 16px;border-radius:14px;
      background:#16181d;color:#f9fafb;border:1px solid rgba(255,255,255,.12);
      box-shadow:0 12px 36px rgba(0,0,0,.32);pointer-events:auto;
      font-size:13px;line-height:1.5;align-items:center;gap:8px;flex-wrap:wrap;
    }
    #toast button{
      padding:5px 10px;font-size:12px;border-radius:8px;
      background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.18);color:#fff;
    }
    #toast button:hover{background:rgba(255,255,255,.24)}

    /* Interactive Element Picker (Unbreakable Failsafe Mode) */
    #picker-hud{
      display:none;position:fixed;top:16px;left:50%;transform:translateX(-50%);
      background:var(--bg);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);
      border-radius:14px;padding:8px 12px;box-shadow:var(--shadow-lg);
      pointer-events:auto;align-items:center;gap:8px;flex-wrap:wrap;max-width:calc(100vw - 24px);
    }
    #picker-hud .hud-text{font-size:12.5px;font-weight:600;color:var(--fg);padding:0 4px}
    #picker-hud button{padding:6px 10px;font-size:12px;border-radius:8px}
    #picker-hover{
      display:none;position:fixed;pointer-events:none;
      border:2px solid var(--brand);background:rgba(16,163,127,.10);
      border-radius:8px;transition:all .06s ease-out;
    }
    #picker-hover-tag{
      position:absolute;top:-22px;left:-2px;padding:2px 7px;border-radius:6px;
      background:var(--brand);color:#fff;font-size:11px;font-weight:600;white-space:nowrap;
    }
    #picker-marks{position:fixed;inset:0;pointer-events:none}
    .picker-mark{
      position:fixed;border:2px solid var(--brand);background:rgba(16,163,127,.07);
      border-radius:8px;pointer-events:none;
    }
    .picker-mark-num{
      position:absolute;top:4px;right:4px;min-width:20px;height:20px;padding:0 6px;
      border-radius:999px;background:var(--brand);color:#fff;font-size:11px;font-weight:700;
      display:flex;align-items:center;justify-content:center;
    }

    @media(max-width:540px){
      #panel{inset:8px;width:calc(100vw - 16px);border-radius:16px}
      #dock{right:12px;bottom:84px}
      .swatches{grid-template-columns:repeat(2,1fr)}
    }
  `;

  // Build Shadow DOM UI via pure DOM APIs (zero innerHTML).
  const shell = el('div', { className: 'shell', 'data-ui': isPageDark() ? 'dark' : 'light' });

  const launchBtn = el('button', { id: 'launch', type: 'button', 'aria-label': '分享为图片' }, ICONS.image(16), '分享为图片');
  const pickTriggerBtn = el('button', { id: 'pick-trigger', type: 'button', title: '页面点选任意区域截图（前端改版也能用）', 'aria-label': '页面点选' }, ICONS.pick(15));
  const dock = el('div', { id: 'dock' }, launchBtn, el('span', { className: 'dock-sep', 'aria-hidden': 'true' }), pickTriggerBtn);

  const hoverCopyBtn = el('button', { type: 'button', className: 'hp-copy', title: '一键复制为图片' }, ICONS.image(14), '复制图片');
  const hoverStudioBtn = el('button', { type: 'button', className: 'hp-edit', title: '在面板中调整风格并导出' }, ICONS.sliders(13), '微调');
  const hoverPill = el('div', { id: 'hover-pill', role: 'toolbar', 'aria-label': '快捷分享图片' }, hoverCopyBtn, hoverStudioBtn);

  const veil = el('div', { id: 'veil' });
  const toastEl = el('div', { id: 'toast', role: 'status', 'aria-live': 'polite' });

  // Interactive Picker HUD & overlays
  const pickerHoverTag = el('span', { id: 'picker-hover-tag' });
  const pickerHoverBox = el('div', { id: 'picker-hover' }, pickerHoverTag);
  const pickerMarks = el('div', { id: 'picker-marks' });
  const pickerHudText = el('span', { className: 'hud-text', text: '页面点选：点击任意消息块（已选 0 块）' });
  const pickerExpandBtn = el('button', { type: 'button', id: 'picker-expand', title: '将最后点选的块扩大到父容器' }, '扩大一层 ↑');
  const pickerDoneBtn = el('button', { type: 'button', id: 'picker-done', className: 'primary' }, '完成选择');
  const pickerCancelBtn = el('button', { type: 'button', id: 'picker-cancel' }, '取消');
  const pickerHud = el('div', { id: 'picker-hud', role: 'toolbar', 'aria-label': '页面点选工具栏' },
    pickerHudText, pickerExpandBtn, pickerDoneBtn, pickerCancelBtn
  );

  // Studio Panel
  const closeBtn = el('button', { id: 'close', type: 'button', 'aria-label': '关闭' }, ICONS.close(16));
  const modeBadge = el('span', { id: 'mode-badge', className: 'badge ok', text: '本地处理 · 不上传' });
  const headerEl = el('header', {},
    el('div', { className: 'head-title' },
      el('div', { className: 'head-icon' }, ICONS.spark(16)),
      el('div', { className: 'head-text' },
        el('h2', { text: '分享对话为图片' }),
        el('div', { className: 'subtitle' }, modeBadge)
      )
    ),
    closeBtn
  );

  const titleInput = el('input', { id: 'title', maxlength: 160, placeholder: '输入分享卡片标题（留空则不显示标题）' });

  // Theme select (kept accessible & synced with visual swatch buttons)
  const THEMES = [
    { id: 'light', label: '纯净白' },
    { id: 'paper', label: '暖纸感' },
    { id: 'dark', label: '暗夜黑' },
    { id: 'aurora', label: '渐变画框' }
  ];
  const themeSelect = el('select', { id: 'theme', className: 'sr-select', 'aria-label': '外框配色' },
    ...THEMES.map(t => el('option', { value: t.id, text: t.label }))
  );
  const lengthSelect = el('select', { id: 'length', className: 'sr-select', 'aria-label': '图片长度' },
    el('option', { value: '4800', text: '自动分图 · 适合发微信' }),
    el('option', { value: '12000', text: '较长图片 · 适合保存' })
  );

  function buildSwatches() {
    return el('div', { className: 'swatches', role: 'group', 'aria-label': '选择卡片风格' },
      ...THEMES.map(t => el('button', {
        type: 'button',
        className: 'swatch',
        dataset: { themePick: t.id },
        'aria-pressed': t.id === 'light' ? 'true' : 'false'
      }, el('span', { className: `swatch-dot ${t.id}` }), t.label))
    );
  }

  const mainSwatches = buildSwatches();
  const segWechat = el('button', { type: 'button', className: 'seg-btn', dataset: { lenPick: '4800' }, 'aria-pressed': 'true', text: '自动分图 · 适合微信' });
  const segLong = el('button', { type: 'button', className: 'seg-btn', dataset: { lenPick: '12000' }, 'aria-pressed': 'false', text: '超长单图 · 适合收藏' });
  const lengthSegmented = el('div', { className: 'segmented', role: 'group', 'aria-label': '选择图片长度' }, segWechat, segLong);

  const optionsEl = el('div', { className: 'options' },
    el('label', { className: 'field' }, '卡片标题', el('div', { className: 'input-wrap' }, titleInput)),
    el('div', { className: 'field' },
      el('div', { className: 'field-row' }, el('span', { text: '卡片风格' }), themeSelect),
      mainSwatches
    ),
    el('div', { className: 'field' },
      el('div', { className: 'field-row' }, el('span', { text: '分段方式' }), lengthSelect),
      lengthSegmented
    )
  );

  const allBtn = el('button', { id: 'all', type: 'button', text: '全选' });
  const noneBtn = el('button', { id: 'none', type: 'button', text: '清空' });
  const aiBtn = el('button', { id: 'ai', type: 'button', text: '只选回答' });
  const pickBtn = el('button', { id: 'pick', type: 'button', className: 'accent-chip', title: '直接在页面上点击要分享的消息块' }, ICONS.pick(13), '页面点选');
  const reloadBtn = el('button', { id: 'reload', type: 'button' }, ICONS.refresh(13), '重新读取整段');
  const countEl = el('span', { id: 'count' });
  const toolsEl = el('div', { className: 'tools' }, allBtn, noneBtn, aiBtn, pickBtn, reloadBtn, countEl);

  const statusEl = el('div', { id: 'status', role: 'status', 'aria-live': 'polite' });
  const listEl = el('div', { id: 'list' });
  const previewsEl = el('div', { id: 'previews' });

  const backBtn = el('button', { id: 'back', type: 'button', hidden: true }, ICONS.arrowLeft(14), '返回选择');
  const cancelBtn = el('button', { id: 'cancel', type: 'button', text: '停止读取' });
  const saveAllBtn = el('button', { id: 'save-all', type: 'button', className: 'primary', hidden: true }, ICONS.download(14), '保存全部 PNG');
  const generateBtn = el('button', { id: 'generate', type: 'button', className: 'primary' }, '生成图片');
  const footerEl = el('footer', {}, backBtn, cancelBtn, saveAllBtn, generateBtn);

  const panelEl = el('section', { id: 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': '分享对话为图片' },
    headerEl, optionsEl, toolsEl, statusEl, listEl, previewsEl, footerEl
  );

  shell.append(dock, hoverPill, veil, panelEl, toastEl, pickerHoverBox, pickerMarks, pickerHud);
  ui.append(uiStyle, shell);

  const $ = id => ui.getElementById(id);
  let records = [], selected = new Set(), outputs = [], busy = false, stop = false, sourceURL = '';
  let lastFocus = null;
  let lastStrategy = '';
  const nodeKeys = new WeakMap();
  const nodeRoles = new WeakMap();
  const fiberIds = new WeakMap();
  let snapshots = new WeakMap();
  let nodeCounter = 0;
  let toastTimer;

  // Sync visual controls <-> <select> elements
  function setTheme(value) {
    if (!THEMES.some(t => t.id === value)) value = 'light';
    themeSelect.value = value;
    ui.querySelectorAll('[data-theme-pick]').forEach(btn => {
      btn.setAttribute('aria-pressed', btn.dataset.themePick === value ? 'true' : 'false');
    });
  }
  function setLength(value) {
    lengthSelect.value = String(value);
    ui.querySelectorAll('[data-len-pick]').forEach(btn => {
      btn.setAttribute('aria-pressed', btn.dataset.lenPick === String(value) ? 'true' : 'false');
    });
  }
  themeSelect.addEventListener('change', () => setTheme(themeSelect.value));
  lengthSelect.addEventListener('change', () => setLength(lengthSelect.value));
  ui.addEventListener('click', event => {
    const themeBtn = event.target.closest?.('[data-theme-pick]');
    if (themeBtn && !themeBtn.disabled) {
      setTheme(themeBtn.dataset.themePick);
      if (previewsEl.style.display === 'block' && !busy) generate(false);
      return;
    }
    const lenBtn = event.target.closest?.('[data-len-pick]');
    if (lenBtn && !lenBtn.disabled) setLength(lenBtn.dataset.lenPick);
  });

  function syncUITheme() {
    shell.setAttribute('data-ui', isPageDark() ? 'dark' : 'light');
  }

  function toast(text, retry = false, duration = 4500) {
    clearTimeout(toastTimer);
    toastEl.replaceChildren(document.createTextNode(text));
    toastEl.style.display = 'inline-flex';
    if (retry) {
      const copy = el('button', { type: 'button', text: '重试复制' });
      copy.onclick = async () => {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': outputs[0].blob })]);
          toast('图片已复制，可以直接粘贴。');
          clearOutputs();
        } catch {
          toast('复制失败，可保存 PNG 后发送。', true, 0);
        }
      };
      const saveButton = el('button', { type: 'button', text: '保存 PNG', onClick: () => save(0) });
      toastEl.append(copy, saveButton);
    }
    if (duration) toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, duration);
  }

  function status(text, error = false) {
    statusEl.textContent = text;
    statusEl.classList.toggle('error', error);
  }

  function setBusy(value, scanning = false) {
    busy = value;
    for (const id of ['generate', 'reload', 'all', 'none', 'ai', 'pick', 'title', 'theme', 'length']) {
      const ctrl = $(id);
      if (ctrl) ctrl.disabled = value;
    }
    ui.querySelectorAll('[data-theme-pick],[data-len-pick]').forEach(b => { b.disabled = value; });
    hoverCopyBtn.disabled = value;
    hoverStudioBtn.disabled = value;
    document.querySelectorAll('[data-gpt-share-single]').forEach(button => { button.disabled = value; });
    cancelBtn.style.display = value && scanning ? 'inline-flex' : 'none';
  }

  // =========================================================================
  // 4-Tier Resilient Message Discovery (DOM -> React Fiber -> Structural -> Picker)
  // =========================================================================
  function isActiveNode(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
    if (host.contains(node) || node.hidden || node.hasAttribute('inert')) return false;
    if (node.closest('[hidden], [inert], #gpt-share-local')) return false;
    return true;
  }

  function isContained(list, node) {
    return list.some(existing => existing === node || existing.contains(node) || node.contains(existing));
  }

  function addCandidate(found, node, role) {
    if (!isActiveNode(node) || !role) return;
    if (isContained(found, node)) return;
    if (!node.textContent?.trim() && !node.querySelector('img, svg, canvas')) return;
    nodeRoles.set(node, role);
    found.push(node);
  }

  // Tier 1: Explicit ChatGPT DOM attributes (legacy + modern + Dec 2026 startup-v2).
  function findMessagesTier1(root) {
    const found = [];
    const unitSelector = '[data-content-search-unit-key], [data-chatgpt-search-unit-key]';

    // 1a. Classic / active wrapper: data-message-author-role
    for (const node of root.querySelectorAll('[data-message-author-role="user"], [data-message-author-role="assistant"]')) {
      if (node.parentElement?.closest('[data-message-author-role]')) continue;
      addCandidate(found, node, node.getAttribute('data-message-author-role'));
    }

    // 1b. Dec 2026 assistant response container: [data-chatgpt-assistant-response]
    for (const node of root.querySelectorAll('[data-chatgpt-assistant-response]')) {
      addCandidate(found, node, 'assistant');
    }

    // 1c. User message bubbles (lifted to search unit when unambiguous)
    for (const bubble of root.querySelectorAll('[data-user-message-bubble]')) {
      const unit = bubble.closest(unitSelector);
      const target = unit && !unit.querySelector('[data-chatgpt-assistant-response], [data-conversation-role="assistant"], [data-markdown-text-style="assistant-message"]') ? unit : bubble;
      addCandidate(found, target, 'user');
    }

    // 1d. Assistant markers: [data-conversation-role="assistant"] and [data-markdown-text-style="assistant-message"]
    for (const marker of root.querySelectorAll('[data-conversation-role="assistant"]')) {
      const target = marker.closest('[data-chatgpt-assistant-response]') || marker.closest(unitSelector) || marker.parentElement;
      addCandidate(found, target, 'assistant');
    }
    for (const md of root.querySelectorAll('[data-markdown-text-style="assistant-message"]')) {
      const target = md.closest('[data-chatgpt-assistant-response]') || md.closest(unitSelector) || md;
      addCandidate(found, target, 'assistant');
    }

    // 1e. Explicit [data-turn="user"|"assistant"] containers
    for (const turn of root.querySelectorAll('[data-turn="user"], [data-turn="assistant"]')) {
      if (turn.parentElement?.closest('[data-turn="user"], [data-turn="assistant"]')) continue;
      addCandidate(found, turn, turn.getAttribute('data-turn'));
    }

    // 1f. Virtualization fallback: search units with :user / :assistant suffix
    for (const unit of root.querySelectorAll(unitSelector)) {
      const label = unit.getAttribute('data-content-search-unit-key') || unit.getAttribute('data-chatgpt-search-unit-key') || '';
      const role = /:user$/.test(label) ? 'user' : /:assistant$/.test(label) ? 'assistant' : null;
      if (role && unit.querySelector('[data-user-message-bubble], [data-markdown-text-style], [class*="MarkdownRoot-"], .markdown, p, pre')) {
        addCandidate(found, unit, role);
      }
    }

    return found;
  }

  // Tier 2: React Fiber introspection — survives total CSS & data-* attribute renames!
  function inspectFiber(node) {
    const key = Object.keys(node).find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$') || k.startsWith('__reactProps$'));
    if (!key) return null;
    if (key.startsWith('__reactProps$')) {
      const p = node[key];
      const hit = extractFiberRole(p);
      if (hit) return hit;
    }
    let fiber = key.startsWith('__reactProps$') ? null : node[key];
    for (let depth = 0; fiber && depth < 12; depth++, fiber = fiber.return) {
      const hit = extractFiberRole(fiber.memoizedProps || fiber.pendingProps);
      if (hit) return hit;
    }
    return null;
  }

  function extractFiberRole(props) {
    if (!props || typeof props !== 'object') return null;
    const item = props.item;
    if (item && typeof item === 'object') {
      if (item.type === 'user-message') return { role: 'user', id: item.messageId || item.id };
      if (item.type === 'assistant-message' || item.type === 'generated-image') {
        return { role: 'assistant', id: item.latestMessageId || item.messageId || item.chatGptMessageId || item.id };
      }
    }
    const msg = props.message || props.turn?.message;
    if (msg && typeof msg === 'object') {
      const r = msg.author?.role || msg.role;
      if (r === 'user' || r === 'assistant') return { role: r, id: msg.id || msg.messageId };
    }
    const r = props.authorRole || (props.messageId || props.conversationId || props.parts ? props.role : null);
    if (r === 'user' || r === 'assistant') return { role: r, id: props.messageId || props.turnId || props.id };
    return null;
  }

  function findMessagesTier2(root) {
    const found = [];
    const seenFiberIds = new Set();
    const candidates = root.querySelectorAll('article, section, [data-turn-key], [data-testid*="turn"], [role="article"]');
    const pool = candidates.length ? [...candidates] : [...root.querySelectorAll('div')].filter(d => d.children.length > 0 && d.textContent.trim().length > 0).slice(0, 400);
    for (const node of pool) {
      if (!isActiveNode(node) || isContained(found, node)) continue;
      const info = inspectFiber(node);
      if (!info) continue;
      if (info.id && seenFiberIds.has(`${info.role}:${info.id}`)) continue;
      if (info.id) {
        seenFiberIds.add(`${info.role}:${info.id}`);
        fiberIds.set(node, info.id);
      }
      addCandidate(found, node, info.role);
    }
    return found;
  }

  // Tier 3: Accessibility & structural heuristics — survives even a non-React rewrite!
  function findMessagesTier3(root) {
    const found = [];
    const blocks = [...root.querySelectorAll('article, [role="article"], section[data-turn-key], [data-testid^="conversation-turn-"]')];
    for (const block of blocks) {
      if (!isActiveNode(block) || isContained(found, block)) continue;
      const heading = block.querySelector('h1,h2,h3,h4,h5,h6,.sr-only');
      const hText = heading?.textContent?.trim() || '';
      let role = null;
      if (/^(you said|你说|user)[:：]?$/i.test(hText)) role = 'user';
      else if (/^(chatgpt said|chatgpt 说|assistant)[:：]?$/i.test(hText)) role = 'assistant';
      else if (block.querySelector('.markdown, .prose, [class*="markdown" i], pre code, table')) role = 'assistant';
      else if (block.querySelector('button[aria-label*="Edit" i], button[aria-label*="编辑"]')) role = 'user';
      else if (block.querySelector('button[aria-label*="Copy" i], button[aria-label*="复制"]')) role = 'assistant';
      else if (block.textContent.trim()) role = found.length % 2 === 0 ? 'user' : 'assistant';
      addCandidate(found, block, role);
    }
    return found;
  }

  function messages() {
    const roots = [
      document.querySelector('[data-rail-chat-transcript]'),
      document.querySelector('main'),
      document.body
    ].filter((r, idx, arr) => r && arr.indexOf(r) === idx);

    for (const root of roots) {
      let found = findMessagesTier1(root);
      if (found.length) {
        lastStrategy = 'DOM 语义识别';
        return found.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      }
    }
    for (const root of roots) {
      let found = findMessagesTier2(root);
      if (found.length) {
        lastStrategy = 'React 状态识别';
        return found.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      }
    }
    for (const root of roots) {
      let found = findMessagesTier3(root);
      if (found.length) {
        lastStrategy = '结构启发识别';
        return found.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      }
    }
    lastStrategy = '';
    return [];
  }

  const roleOf = node => nodeRoles.get(node) || node.getAttribute('data-message-author-role') || node.getAttribute('data-turn') || 'assistant';

  function keyOf(node) {
    const turn = node.closest('[data-testid^="conversation-turn-"]');
    const role = roleOf(node);
    const unit = node.closest('[data-content-search-unit-key], [data-chatgpt-search-unit-key]');
    const content = node.matches('[data-chatgpt-selection-message-id]') ? node : node.querySelector('[data-chatgpt-selection-message-id]');
    const userTurn = role === 'user' ? node.closest('[data-turn-key]')?.getAttribute('data-turn-key') : null;
    const searchIds = node.getAttribute('data-chatgpt-search-message-ids') || node.closest('[data-chatgpt-search-message-ids]')?.getAttribute('data-chatgpt-search-message-ids');
    const id = node.getAttribute('data-message-id')
      || fiberIds.get(node)
      || content?.getAttribute('data-chatgpt-selection-message-id')
      || userTurn
      || searchIds?.trim().split(/\s+/)[0];
    if (id) return `${role}:${id}`;
    if (turn) return `${turn.getAttribute('data-testid')}:${role}:${[...turn.querySelectorAll('[data-message-author-role]')].indexOf(node)}`;
    if (unit) return `${role}:${unit.getAttribute('data-content-search-unit-key') || unit.getAttribute('data-chatgpt-search-unit-key')}`;
    if (!nodeKeys.has(node)) nodeKeys.set(node, `node:${++nodeCounter}`);
    return nodeKeys.get(node);
  }

  // =========================================================================
  // High-Fidelity Message Cleaning & Style Snapshot (Preserves v1.0.12 fidelity)
  // =========================================================================
  const mathProps = ['display','position','top','left','right','bottom','width','height','min-width','vertical-align','font-family','font-size','font-style','font-weight','line-height','letter-spacing','margin-left','margin-right','margin-top','margin-bottom','padding-left','padding-right','border-top-width','border-top-style','border-bottom-width','border-bottom-style','transform','transform-origin','text-align','white-space'];
  const citationSelector = '[data-testid*="citation"], [data-testid*="source-pill"], [data-testid*="source-chip"], [data-citation-id], [data-type="citation"], .citation-link, [class*="Citation"], [class*="citation"]';

  function decorativeImage(img) {
    if (img.matches('[data-d-component="favicon"]') || img.closest('[data-d-component="favicon"]')) return true;
    const url = img.currentSrc || img.src || '';
    if (/\/(?:favicon(?:s)?(?:[/.?]|$)|s2\/favicons)|[?&](?:isFavicon|favicon)=/i.test(url)) return true;
    const rect = img.getBoundingClientRect();
    if (img.closest(citationSelector) && !(rect.width > 48 && rect.height > 48 || !rect.width && img.naturalWidth > 64 && img.naturalHeight > 64)) return true;
    return rect.width > 0 && rect.height > 0 && rect.width <= 32 && rect.height <= 32 &&
      (img.getAttribute('role') === 'presentation' || img.alt === '' || img.naturalWidth <= 64 && img.naturalHeight <= 64);
  }

  function sourceBadges(node) {
    const badges = new Set();
    const hasBodyImage = el => [...el.querySelectorAll('img')].some(img => !decorativeImage(img));
    node.querySelectorAll(citationSelector).forEach(el => {
      if (el.tagName !== 'IMG' && !hasBodyImage(el)) badges.add(el);
    });
    node.querySelectorAll('img').forEach(img => {
      if (!decorativeImage(img)) return;
      for (let el = img.parentElement; el && el !== node; el = el.parentElement) {
        if (el.matches('p,li,blockquote,pre,figure')) break;
        const control = el.matches('a,button,[role="button"],span[data-state],span.inline-flex[class*="rounded"]');
        if (control && el.textContent.trim().length <= 160 && !hasBodyImage(el)) {
          badges.add(el); break;
        }
      }
    });
    return badges;
  }

  function rasterImage(loaded) {
    const canvas = document.createElement('canvas');
    const factor = Math.min(1, 1600 / loaded.naturalWidth, 2400 / loaded.naturalHeight);
    canvas.width = Math.max(1, Math.round(loaded.naturalWidth * factor));
    canvas.height = Math.max(1, Math.round(loaded.naturalHeight * factor));
    canvas.getContext('2d').drawImage(loaded, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/png');
    canvas.width = 1; canvas.height = 1;
    return data;
  }

  const appearanceProps = ['display','visibility','box-sizing','flex-direction','flex-wrap','flex-grow','flex-shrink','flex-basis','justify-content','justify-items','justify-self','align-items','align-self','align-content','order','grid-column','grid-row','grid-auto-flow','column-gap','row-gap','padding-top','padding-right','padding-bottom','padding-left','margin-top','margin-right','margin-bottom','margin-left','border-top','border-right','border-bottom','border-left','border-radius','border-collapse','border-spacing','background-color','background-image','background-size','background-position','background-repeat','box-shadow','opacity','color','font-family','font-size','font-weight','font-style','line-height','letter-spacing','text-align','text-decoration','text-transform','white-space','vertical-align','list-style-type','list-style-position','word-break','overflow-wrap','object-fit','object-position'];

  function preserveAppearance(el, copy, root = false, css = getComputedStyle(el)) {
    for (const p of appearanceProps) copy.style.setProperty(p, css.getPropertyValue(p));
    for (const p of ['column-count','column-rule','grid-auto-rows','grid-auto-columns']) copy.style.setProperty(p, css.getPropertyValue(p));
    for (const p of ['grid-template-columns','grid-template-rows']) {
      const tracks = css.getPropertyValue(p);
      if (p.endsWith('columns') && /^(?:[\d.]+px\s*)+$/.test(tracks)) {
        copy.style.setProperty(p, tracks.replace(/([\d.]+)px/g, 'minmax(0,$1fr)'));
      } else if (!p.endsWith('rows') || tracks === 'none') copy.style.setProperty(p, tracks);
    }
    copy.style.maxWidth = '100%';
    copy.style.minWidth = '0';
    copy.style.boxSizing = 'border-box';
    const rect = el.getBoundingClientRect(), parent = el.parentElement;
    const parentCSS = parent && getComputedStyle(parent), parentRect = parent?.getBoundingClientRect();
    const parentWidth = parentRect && parentRect.width - parseFloat(parentCSS.paddingLeft || 0) - parseFloat(parentCSS.paddingRight || 0);
    if (root) { copy.style.width = '100%'; copy.style.margin = '0'; }
    else if (!/^(inline|contents)/.test(css.display) && !/^(table-row|table-cell)/.test(css.display) &&
      !/flex|grid/.test(parentCSS?.display || '') && rect.width > 0 && parentWidth > 0 && rect.width < parentWidth * .95) {
      copy.style.width = `${Math.min(100, rect.width / parentWidth * 100)}%`;
    }
    if (el.tagName === 'TABLE') { copy.style.width = '100%'; copy.style.tableLayout = 'fixed'; }
    if (/^(PRE|CODE)$/.test(el.tagName)) { copy.style.whiteSpace = 'pre-wrap'; copy.style.overflowWrap = 'anywhere'; }
    if (css.position === 'absolute') {
      copy.style.position = 'absolute';
      for (const p of ['top','right','bottom','left','z-index']) copy.style.setProperty(p, css.getPropertyValue(p));
      const containing = el.offsetParent;
      if (containing?.getBoundingClientRect().width > 0) {
        for (const p of ['left','right']) if (css.getPropertyValue(p).endsWith('px')) copy.style.setProperty(p, `${parseFloat(css.getPropertyValue(p)) / containing.clientWidth * 100}%`);
        copy.style.width = `${Math.min(100, rect.width / containing.clientWidth * 100)}%`;
      }
      copy.style.minHeight = rect.height > 0 ? `${rect.height}px` : css.height;
    } else if (css.position === 'relative') copy.style.position = 'relative';
    const positions = [...el.children].map(child => getComputedStyle(child));
    const hasText = [...el.childNodes].some(child => child.nodeType === Node.TEXT_NODE && child.textContent.trim());
    const hasFlow = hasText || positions.some(style => style.display !== 'none' && !['absolute','fixed'].includes(style.position));
    if (!root && !hasFlow && (positions.some(style => style.position === 'absolute') || !el.children.length)) {
      copy.style.height = rect.height > 0 ? `${rect.height}px` : css.height;
    }
  }

  function preservePseudo(el, copy) {
    if (el.namespaceURI !== 'http://www.w3.org/1999/xhtml') return;
    for (const which of ['::before','::after']) {
      const css = getComputedStyle(el, which), content = css.content;
      if (css.display === 'none' || !content || /^(none|normal)$/.test(content)) continue;
      if (!/^"(?:[^"\\]|\\.)*"$/.test(content)) continue;
      const pseudo = document.createElement('span');
      pseudo.dataset.gptSharePseudo = which.slice(2);
      try { pseudo.textContent = JSON.parse(content); } catch { pseudo.textContent = content.slice(1, -1); }
      preserveAppearance(el, pseudo, false, css);
      pseudo.style.width = css.width;
      pseudo.style.height = css.height;
      pseudo.style.minHeight = css.minHeight;
      for (const p of ['position','top','right','bottom','left','transform','transform-origin','z-index']) pseudo.style.setProperty(p, css.getPropertyValue(p));
      if (which === '::before') copy.prepend(pseudo); else copy.append(pseudo);
    }
  }

  function sourceLabel(el) {
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    if (!text) return document.createTextNode('');
    const badge = document.createElement('span');
    badge.dataset.gptShareSource = '';
    badge.textContent = text;
    badge.style.cssText = 'display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:180px;padding:1px 7px;margin:0 3px;border-radius:10px;background:#f0f2f4;color:#5d6771;font:11px/18px Arial,"PingFang SC",sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left';
    return badge;
  }

  function cardBackground(el) {
    for (let current = el; current; current = current.parentElement) {
      const bg = getComputedStyle(current).backgroundColor;
      if (bg !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(bg)) return bg;
    }
    return '#fff';
  }

  function exportSVG(svg, presentation) {
    const copy = svg.cloneNode(true);
    const originals = [svg, ...svg.querySelectorAll('*')];
    const clones = [copy, ...copy.querySelectorAll('*')];
    originals.forEach((el, i) => {
      const c = clones[i], css = getComputedStyle(el);
      for (const attr of [...c.attributes]) {
        if (/^on/i.test(attr.name) || /(?:href)$/i.test(attr.name) && !attr.value.startsWith('#')) c.removeAttribute(attr.name);
      }
      for (const p of ['color','fill','fill-opacity','fill-rule','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-dasharray','stroke-opacity','opacity','font-family','font-size','font-weight']) {
        c.style.setProperty(p, css.getPropertyValue(p));
      }
    });
    copy.querySelectorAll('script,style,foreignObject,iframe,image').forEach(el => el.remove());
    copy.setAttribute('xmlns', SVG_NS);
    const rect = svg.getBoundingClientRect();
    const width = rect.width || Number(svg.getAttribute('width')) || 24;
    const height = rect.height || Number(svg.getAttribute('height')) || 24;
    if (!copy.hasAttribute('viewBox')) copy.setAttribute('viewBox', `0 0 ${width} ${height}`);
    copy.setAttribute('width', width * 2);
    copy.setAttribute('height', height * 2);
    copy.style.width = `${width * 2}px`;
    copy.style.height = `${height * 2}px`;
    const img = document.createElement('img');
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
    img.alt = svg.getAttribute('aria-label') || '';
    img.style.cssText = presentation;
    img.style.width = `${width}px`;
    img.style.height = 'auto';
    img.style.maxWidth = '100%';
    img.style.verticalAlign = 'middle';
    img.style.flexShrink = '0';
    return img;
  }

  function cleanMessage(node) {
    const copy = node.cloneNode(true);
    const original = [node, ...node.querySelectorAll('*')];
    const cloned = [copy, ...copy.querySelectorAll('*')];
    const badges = sourceBadges(node);
    original.forEach((el, i) => {
      const c = cloned[i];
      if (c !== copy && !copy.contains(c)) return;
      if (badges.has(el)) { c.replaceWith(sourceLabel(el)); return; }
      c.removeAttribute('id');
      for (const attr of [...c.attributes]) if (/^on/i.test(attr.name)) c.removeAttribute(attr.name);
      c.removeAttribute('style');
      preserveAppearance(el, c, el === node);
      if (el.tagName.toLowerCase() === 'svg' && !el.closest('.katex')) {
        c.replaceWith(exportSVG(el, c.style.cssText)); return;
      }
      if (el.closest('.katex')) {
        const css = getComputedStyle(el);
        for (const p of mathProps) c.style.setProperty(p, css.getPropertyValue(p));
      }
      if (el.tagName === 'CANVAS') {
        try {
          const img = document.createElement('img');
          img.src = el.toDataURL();
          img.style.cssText = c.style.cssText;
          img.style.width = `${el.getBoundingClientRect().width}px`;
          img.style.height = 'auto';
          c.replaceWith(img);
        } catch {
          c.replaceWith(document.createTextNode('[画布无法读取]'));
        }
      }
      if (el.tagName === 'IMG') {
        if (decorativeImage(el)) { c.remove(); return; }
        c.src = el.currentSrc || el.src || el.getAttribute('data-src') || '';
        if (el.complete && el.naturalWidth) { try { c.src = rasterImage(el); } catch { /* fallback below */ } }
        for (const attr of ['srcset','loading','width','height','crossorigin','referrerpolicy']) c.removeAttribute(attr);
        const rect = el.getBoundingClientRect();
        c.style.width = rect.width > 0 ? `${rect.width}px` : 'auto';
        c.style.height = 'auto';
      }
      const hasImage = el.tagName === 'IMG' || el.querySelector('img');
      if (el.hidden || el.hasAttribute('inert') || el.getAttribute('aria-hidden') === 'true' && !hasImage && !el.closest('.katex')) c.remove();
      if (copy.contains(c)) preservePseudo(el, c);
    });
    copy.style.backgroundColor = cardBackground(node);
    copy.dataset.gptShareAppearance = '';
    // Respect OpenAI's own [data-markdown-copy="exclude"] boundary alongside legacy controls!
    copy.querySelectorAll('script,style,iframe,video,audio,form,input,textarea,select,.turn-action-controls,[data-markdown-copy="exclude"],[data-gpt-share-single],[data-gpt-share-ignore],.sr-only,.katex-mathml').forEach(el => el.remove());
    copy.querySelectorAll('picture source').forEach(el => el.remove());
    copy.querySelectorAll('button').forEach(el => {
      if (el.querySelector('img,p,table') || el.textContent.trim().length > 80) el.replaceWith(...el.childNodes);
      else el.remove();
    });
    copy.querySelectorAll('svg').forEach(el => { if (!el.closest('.katex')) el.remove(); });
    copy.querySelectorAll('a').forEach(el => {
      if (/^javascript:/i.test(el.getAttribute('href') || '')) el.removeAttribute('href');
    });
    copy.querySelectorAll('pre').forEach(pre => {
      const code = pre.querySelector('code');
      if (code) pre.replaceChildren(code);
    });
    if (roleOf(node) === 'user') copy.setAttribute('data-message-author-role', 'user');
    return copy;
  }

  function collect(prepend = false) {
    const nodes = messages();
    const keys = nodes.map(keyOf);
    let inserted = 0;
    nodes.forEach((node, i) => {
      const key = keys[i], role = roleOf(node);
      const raw = node.innerHTML;
      const old = records.findIndex(r => r.key === key);
      const cached = snapshots.get(node);
      if (old >= 0 && cached?.key === key && cached.raw === raw) return;
      const copy = cleanMessage(node);
      const record = { key, role, copy, text: copy.textContent.trim() || (copy.querySelector('img') ? '[图片]' : '') };
      if (!record.text) return;
      snapshots.set(node, { key, raw });
      if (old >= 0) { records[old] = record; return; }
      const next = keys.slice(i + 1).map(k => records.findIndex(r => r.key === k)).find(index => index >= 0);
      const prev = i ? records.findIndex(r => r.key === keys[i - 1]) : -1;
      records.splice(next !== undefined ? next : prev >= 0 ? prev + 1 : prepend ? inserted : records.length, 0, record);
      selected.add(key);
      inserted++;
    });
  }

  function scroller() {
    const node = messages()[0];
    for (let el = node?.parentElement; el && el !== document.body; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 20 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) return el;
    }
    return document.scrollingElement || document.documentElement;
  }

  function assertSource() {
    if (location.href !== sourceURL) throw new Error('对话页面已经切换，请在新对话中重新读取。');
  }

  function isStreaming() {
    return Boolean(document.querySelector(
      'button[data-testid="stop-button"], button[aria-label="Stop streaming"], button[aria-label="Stop generating"], button[aria-label="停止生成"], button[aria-label="停止流式传输"]'
    ));
  }

  async function scan() {
    if (busy) return;
    sourceURL = location.href; stop = false;
    records = []; snapshots = new WeakMap(); selected.clear(); clearOutputs(); showSelection();
    setBusy(true, true);
    const scroll = scroller(), oldTop = scroll.scrollTop;
    const reversed = getComputedStyle(scroll).flexDirection === 'column-reverse';
    const extent = () => Math.max(0, scroll.scrollHeight - scroll.clientHeight);
    const readTop = () => reversed ? extent() + scroll.scrollTop : scroll.scrollTop;
    const setTop = value => { scroll.scrollTop = reversed ? value - extent() : value; };
    const oldBehavior = scroll.style.scrollBehavior, oldSnap = scroll.style.scrollSnapType;
    scroll.style.scrollBehavior = 'auto'; scroll.style.scrollSnapType = 'none';
    let complete = false;
    const started = Date.now();
    try {
      collect();
      let topStable = 0, lastFirst = '';
      for (let i = 0; i < 20 && topStable < 3; i++) {
        assertSource(); if (stop) break;
        setTop(0); await wait(240); collect(true);
        const first = messages()[0]; const firstKey = first ? keyOf(first) : '';
        topStable = readTop() <= 2 && firstKey === lastFirst ? topStable + 1 : 0;
        lastFirst = firstKey;
      }
      if (topStable < 3 && !stop) throw new Error('历史消息仍在加载，暂时无法确认已读到开头，请稍后重新读取。');
      let bottomStable = 0, lastSignature = '';
      for (let i = 0; i < 600 && !stop; i++) {
        assertSource(); collect();
        status(`正在读取对话… 已找到 ${records.length} 条消息。\n页面会自动滚动，读取后恢复原位置。`);
        const bottom = extent();
        const signature = `${scroll.scrollHeight}:${records.length}:${messages().at(-1) ? keyOf(messages().at(-1)) : ''}`;
        if (readTop() >= bottom - 3) {
          bottomStable = signature === lastSignature ? bottomStable + 1 : 0;
          if (bottomStable >= 3) { complete = true; break; }
        } else bottomStable = 0;
        lastSignature = signature;
        setTop(Math.min(bottom, readTop() + Math.max(240, scroll.clientHeight * .7)));
        await wait(180);
        if (Date.now() - started > 90000) break;
      }
      if (!records.length) throw new Error('暂未自动识别到对话消息。可点击上方「页面点选」直接点击页面上的任意回复块生成图片。');
      if (sourceURL === location.href) {
        modeBadge.textContent = lastStrategy ? `本地处理 · ${lastStrategy}` : '本地处理 · 不上传';
        renderList();
        status(complete ? `已读取 ${records.length} 条消息。可全选，或只勾选要分享的内容。` : `读取已停止，目前找到 ${records.length} 条消息。尚未确认整段完整，可重新读取。`, !complete);
      }
    } catch (error) {
      renderList();
      status(error.message, true);
    } finally {
      if (sourceURL === location.href) scroll.scrollTop = oldTop;
      scroll.style.scrollBehavior = oldBehavior; scroll.style.scrollSnapType = oldSnap;
      setBusy(false); updateCount();
    }
  }

  function updateCount() {
    countEl.textContent = `${selected.size} / ${records.length} 条`;
    generateBtn.textContent = selected.size && records.length ? `生成图片` : '生成图片';
  }

  function renderList() {
    listEl.replaceChildren();
    if (!records.length) {
      const emptyPickBtn = el('button', { type: 'button', className: 'primary', onClick: () => startPicker() }, ICONS.pick(14), '开启页面点选');
      listEl.append(el('div', { className: 'empty-state' },
        el('div', { text: '未识别到消息时，或想截取页面任意区域，可直接手动点选。' }),
        emptyPickBtn
      ));
      updateCount();
      return;
    }
    records.forEach((record, i) => {
      const isChecked = selected.has(record.key);
      const label = el('label', { className: `row${record.role === 'user' ? ' is-user' : ''}${isChecked ? ' is-selected' : ''}` });
      const checkbox = el('input', { type: 'checkbox' });
      checkbox.checked = isChecked;
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selected.add(record.key); else selected.delete(record.key);
        label.classList.toggle('is-selected', checkbox.checked);
        updateCount();
      });
      const roleLabel = record.role === 'user' ? '你' : record.role === 'excerpt' ? '摘录' : 'ChatGPT';
      const span = el('span', {},
        el('b', { text: `${i + 1} · ${roleLabel}` }),
        el('small', { text: record.text.slice(0, 220) })
      );
      label.append(checkbox, span);
      listEl.append(label);
    });
    updateCount();
  }

  function clearOutputs() {
    for (const out of outputs) URL.revokeObjectURL(out.url);
    outputs = [];
    previewsEl.replaceChildren();
  }

  function showSelection() {
    listEl.style.display = 'flex';
    previewsEl.style.display = 'none';
    backBtn.hidden = true;
    saveAllBtn.hidden = true;
    generateBtn.hidden = false;
    optionsEl.style.display = 'flex';
    toolsEl.style.display = 'flex';
  }

  // =========================================================================
  // Export Card Renderer (4 Curated Themes + Trusted-Types-Safe Iframe)
  // =========================================================================
  const THEME_TOKENS = {
    light: {
      canvas: '#f4f5f7', sheetBg: '#ffffff', cardBg: '#ffffff', fg: '#16181d', muted: '#6b7280',
      border: '#e5e7eb', msgBg: '#ffffff', userBg: '#f4f6f9', roleColor: '#0f766e', userRoleColor: '#374151',
      codeBg: '#f3f4f6', quoteBorder: '#10a37f', link: '#0f766e', tableHead: '#f8fafc', framed: false
    },
    paper: {
      canvas: '#eee7da', sheetBg: '#faf7f0', cardBg: '#faf7f0', fg: '#26211b', muted: '#7c7062',
      border: '#e5dccb', msgBg: '#fdfbf7', userBg: '#f2ece0', roleColor: '#92400e', userRoleColor: '#574c40',
      codeBg: '#f1eadc', quoteBorder: '#b45309', link: '#9a3412', tableHead: '#f3ecdf', framed: false
    },
    dark: {
      canvas: '#0f1014', sheetBg: '#17181d', cardBg: '#17181d', fg: '#eceef2', muted: '#949ba8',
      border: '#2a2d36', msgBg: '#1d1f26', userBg: '#252833', roleColor: '#34d399', userRoleColor: '#93c5fd',
      codeBg: '#121318', quoteBorder: '#34d399', link: '#6ee7b7', tableHead: '#242731', framed: false
    },
    aurora: {
      canvas: 'linear-gradient(135deg, #dbeafe 0%, #ede9fe 52%, #fce7f3 100%)',
      sheetBg: '#eaf0ff', cardBg: '#ffffff', fg: '#16181d', muted: '#64748b',
      border: '#e6e8ef', msgBg: '#ffffff', userBg: '#f5f7fb', roleColor: '#0f766e', userRoleColor: '#4338ca',
      codeBg: '#f4f6f9', quoteBorder: '#6366f1', link: '#4f46e5', tableHead: '#f8fafc', framed: true
    }
  };

  function makeFrame(themeId) {
    const t = THEME_TOKENS[themeId] || THEME_TOKENS.light;
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-same-origin');
    frame.setAttribute('aria-hidden', 'true');
    frame.dataset.html2canvasIgnore = 'true';
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:760px;height:1000px;border:0;pointer-events:none;';
    document.body.append(frame);
    const d = frame.contentDocument;
    const htmlStr = '<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>';
    try {
      const policy = getTTPolicy();
      d.open();
      d.write(policy ? policy.createHTML(htmlStr) : htmlStr);
      d.close();
    } catch {
      // Strict Trusted Types fallback without document.write
      if (!d.head) d.documentElement.prepend(d.createElement('head'));
      if (!d.body) d.documentElement.append(d.createElement('body'));
    }
    const style = d.createElement('style');
    style.textContent = `*{box-sizing:border-box}
      html,body{margin:0;padding:0;background:${t.sheetBg};color:${t.fg};font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Hiragino Sans GB","Microsoft YaHei",Arial,sans-serif;font-size:16.5px;line-height:1.75}
      #sheet{width:760px;padding:${t.framed ? '28px' : '34px 36px 26px'};background:${t.framed ? t.canvas : t.sheetBg};overflow:hidden}
      .card{${t.framed ? `background:${t.cardBg};border-radius:20px;padding:30px 32px 24px;box-shadow:0 14px 40px rgba(15,23,42,.10),0 1px 3px rgba(15,23,42,.06);border:1px solid rgba(255,255,255,.75)` : ''}}
      h1{font-size:25px;font-weight:700;line-height:1.4;letter-spacing:-.02em;margin:0 0 8px;overflow-wrap:anywhere;color:${t.fg}}
      .meta,.foot{font-size:12px;color:${t.muted}}
      .head{margin-bottom:22px;border-bottom:1px solid ${t.border};padding-bottom:18px}
      .msg{padding:20px 22px;margin:14px 0;border:1px solid ${t.border};border-radius:14px;overflow:hidden;background:${t.msgBg};break-inside:avoid}
      .msg.user{background:${t.userBg}}
      .role{display:flex;align-items:center;gap:8px;font-size:12px;line-height:1.4;color:${t.roleColor};font-weight:700;margin-bottom:12px;letter-spacing:.01em}
      .msg.user .role{color:${t.userRoleColor}}
      .avatar{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:6px;font-size:11px;font-weight:800;color:#fff;background:${t.roleColor};flex-shrink:0}
      .msg.user .avatar{background:${t.userRoleColor}}
      .content{overflow-wrap:anywhere}
      .content div{max-height:none;overflow:visible}
      .content [data-gpt-share-appearance]{border-radius:8px}
      .content p{margin:0 0 13px}.content p:last-child{margin-bottom:0}
      .content h1,.content h2,.content h3,.content h4{font-weight:700;margin:20px 0 10px;line-height:1.45}
      .content h1{font-size:23px}.content h2{font-size:20px}.content h3{font-size:18px}
      .content ul,.content ol{padding-left:24px;margin:10px 0}.content li{margin:4px 0}
      .content blockquote{margin:14px 0;padding:4px 0 4px 14px;border-left:3px solid ${t.quoteBorder};color:${t.muted}}
      .content a{color:${t.link};text-decoration:underline}
      .content pre{background:${t.codeBg};border-radius:10px;padding:15px 16px;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;font-size:13.5px;line-height:1.6;margin:14px 0}
      .content code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:14px;white-space:pre-wrap}
      .content pre code{font-size:inherit}
      .content table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:14.5px;margin:14px 0}
      .content td,.content th{border:1px solid ${t.border};padding:9px 10px;overflow-wrap:anywhere}
      .content th{background:${t.tableHead};font-weight:600}
      .content img{display:block;max-width:100%;max-height:1800px;height:auto;margin:12px 0;object-fit:contain}
      .content hr{border:0;border-top:1px solid ${t.border};margin:18px 0}
      .content [data-message-author-role=user],.content .whitespace-pre-wrap{white-space:pre-wrap}
      .foot{display:flex;align-items:center;justify-content:space-between;padding-top:16px;margin-top:20px;border-top:1px solid ${t.border}}
      .gap{font-size:12px;text-align:center;color:${t.muted};margin:12px 0;padding:4px 0}
      .placeholder{padding:14px 16px;border:1px dashed ${t.muted};border-radius:10px;font-size:13px;color:${t.muted}}
      .katex-mathml{display:none}.katex{font-size:1.08em!important}.katex-display{display:block;text-align:center;margin:14px 0;overflow:hidden}`;
    d.head.append(style);
    const sheet = d.createElement('div');
    sheet.id = 'sheet';
    const card = d.createElement('div');
    card.className = 'card';
    sheet.append(card);
    d.body.append(sheet);
    for (const face of document.fonts) { try { d.fonts.add(face); } catch { /* fallback */ } }
    return { frame, d, sheet, container: card, bg: t.sheetBg };
  }

  async function embedImages(sheet) {
    let failed = 0;
    const pending = new Map();
    const embed = url => { if (!pending.has(url)) pending.set(url, embedImage(url)); return pending.get(url); };
    await Promise.all([...sheet.querySelectorAll('img')].map(async img => {
      const url = img.src;
      try {
        img.src = await embed(url); await img.decode();
      } catch {
        failed++;
        const placeholder = sheet.ownerDocument.createElement('div');
        placeholder.className = 'placeholder';
        placeholder.textContent = `[图片无法嵌入${img.alt ? `：${img.alt}` : '，原站未允许读取'}]`;
        img.replaceWith(placeholder);
      }
    }));
    await Promise.all([...sheet.querySelectorAll('[style]')].map(async el => {
      const bg = el.style.backgroundImage;
      if (!bg.includes('url(')) return;
      const urls = [...bg.matchAll(/url\((?:"([^"]*)"|'([^']*)'|([^)]*))\)/g)];
      let embedded = bg;
      try {
        for (const match of urls) embedded = embedded.replace(match[0], `url("${await embed((match[1] || match[2] || match[3]).trim())}")`);
        el.style.backgroundImage = embedded;
      } catch { failed++; el.style.backgroundImage = 'none'; }
    }));
    return failed;
  }

  async function loadImage(url, cors = false) {
    const loaded = new Image();
    if (cors) loaded.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { loaded.src = ''; reject(new Error('图片读取超时')); }, 8000);
      loaded.onload = () => { clearTimeout(timer); resolve(); };
      loaded.onerror = () => { clearTimeout(timer); reject(new Error('图片读取失败')); };
      loaded.src = url;
    });
    if (!loaded.naturalWidth || !loaded.naturalHeight) throw new Error('图片为空');
    return loaded;
  }

  function requestImageBlob(url) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== 'function') { reject(new Error('请更新油猴脚本以启用跨域配图读取')); return; }
      GM_xmlhttpRequest({
        method: 'GET', url, anonymous: true, responseType: 'blob', timeout: 12000,
        onload: response => {
          if (response.status < 200 || response.status >= 300 || !response.response || response.response.size > 25000000) {
            reject(new Error('图片响应无效')); return;
          }
          resolve(response.response);
        },
        onerror: () => reject(new Error('图片请求失败')),
        ontimeout: () => reject(new Error('图片请求超时')),
        onabort: () => reject(new Error('图片请求已取消'))
      });
    });
  }

  async function embedImage(url) {
    const parsed = new URL(url, location.href);
    if (!['https:', 'http:', 'data:', 'blob:'].includes(parsed.protocol)) throw new Error('不支持的图片地址');
    try {
      return rasterImage(await loadImage(url, /^https?:/.test(parsed.protocol)));
    } catch (error) {
      if (!/^https?:/.test(parsed.protocol)) throw error;
      let blob;
      if (parsed.origin === location.origin) {
        const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 10000);
        try {
          const response = await fetch(url, { credentials: 'same-origin', signal: controller.signal });
          if (!response.ok) throw new Error('图片请求失败');
          blob = await response.blob();
          if (blob.size > 25000000) throw new Error('图片过大');
        } finally { clearTimeout(timer); }
      } else blob = await requestImageBlob(url);
      const objectURL = URL.createObjectURL(blob);
      try { return rasterImage(await loadImage(objectURL)); }
      finally { URL.revokeObjectURL(objectURL); }
    }
  }

  function cutsFor(sheet, maxHeight) {
    const height = Math.ceil(sheet.getBoundingClientRect().height);
    const candidates = new Set([0, height]);
    const occupied = [];
    const rootTop = sheet.getBoundingClientRect().top;
    sheet.querySelectorAll('.msg,p,li,pre,tr,blockquote,h1,h2,h3,.gap').forEach(el => {
      const rect = el.getBoundingClientRect();
      candidates.add(Math.floor(rect.top - rootTop));
      candidates.add(Math.ceil(rect.bottom - rootTop));
    });
    const walker = sheet.ownerDocument.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim() || node.parentElement.closest('.katex')) continue;
      const range = sheet.ownerDocument.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.width < 1 || r.height < 1) continue;
        occupied.push([r.top - rootTop, r.bottom - rootTop]);
        candidates.add(Math.ceil(r.bottom - rootTop + 2));
      }
    }
    sheet.querySelectorAll('img,.katex').forEach(el => {
      const r = el.getBoundingClientRect();
      occupied.push([r.top - rootTop, r.bottom - rootTop]);
    });
    const sorted = [...candidates].filter(x => x >= 0 && x <= height && !occupied.some(([top, bottom]) => x > top && x < bottom)).sort((a, b) => a - b);
    const cuts = [0];
    while (cuts.at(-1) + maxHeight < height) {
      const start = cuts.at(-1), ceiling = start + maxHeight;
      const match = sorted.filter(x => x > start + maxHeight * .5 && x <= ceiling).at(-1);
      cuts.push(match || ceiling);
    }
    cuts.push(height);
    return cuts;
  }

  function fitExportHeight(sheet) {
    const candidates = [...sheet.querySelectorAll('[data-gpt-share-appearance], [data-gpt-share-appearance] *')].reverse();
    for (const el of candidates) {
      if (!el.style.height || !el.children.length || el.closest('.katex') || el.hasAttribute('data-gpt-share-source')) continue;
      if (el.scrollHeight > el.clientHeight + 1) el.style.height = `${Math.ceil(el.scrollHeight + el.offsetHeight - el.clientHeight)}px`;
    }
  }

  async function generate(direct = false) {
    direct = direct === true;
    if (busy && !direct) return;
    try { assertSource(); } catch (e) { if (direct) throw e; status(e.message, true); return; }
    const chosen = records.filter(r => selected.has(r.key));
    if (!chosen.length) { status('请至少勾选一条消息。', true); return; }
    if (isStreaming()) { status('回答还在生成，请等它结束后重新读取。', true); return; }
    setBusy(true); clearOutputs();
    let capture;
    try {
      status('正在排版和生成图片…');
      capture = makeFrame(themeSelect.value);
      const { d, sheet, container, bg } = capture;
      const header = d.createElement('div');
      header.className = 'head';
      if (titleInput.value.trim()) {
        const h = d.createElement('h1');
        h.textContent = titleInput.value.trim();
        header.append(h);
      }
      const dateStr = new Date().toISOString().slice(0, 10);
      const meta = d.createElement('div');
      meta.className = 'meta';
      meta.textContent = `ChatGPT 对话 · ${chosen.length} 条消息 · ${dateStr}`;
      header.append(meta);
      container.append(header);

      let previousIndex = -1;
      for (const record of chosen) {
        const index = records.indexOf(record);
        if (previousIndex >= 0 && index > previousIndex + 1) {
          const gap = d.createElement('div');
          gap.className = 'gap';
          gap.textContent = `··· 已省略 ${index - previousIndex - 1} 条消息 ···`;
          container.append(gap);
        }
        const msg = d.createElement('div');
        msg.className = `msg ${record.role}`;
        const role = d.createElement('div');
        role.className = 'role';
        const avatar = d.createElement('span');
        avatar.className = 'avatar';
        avatar.textContent = record.role === 'user' ? 'U' : record.role === 'excerpt' ? 'S' : 'G';
        const roleName = d.createElement('span');
        roleName.textContent = record.role === 'user' ? '你' : record.role === 'excerpt' ? '摘录内容' : 'ChatGPT';
        role.append(avatar, roleName);
        const body = d.createElement('div');
        body.className = 'content';
        const imported = d.importNode(record.copy, true);
        // When source palette has opposite luminance to the chosen outer card theme,
        // frame the embedded snapshot with breathing room so text never hugs its edge.
        const srcBg = imported.style.backgroundColor || '';
        const rgb = srcBg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (rgb) {
          const srcDark = (0.299 * +rgb[1] + 0.587 * +rgb[2] + 0.114 * +rgb[3]) / 255 < 0.45;
          const themeDark = themeSelect.value === 'dark';
          if (srcDark !== themeDark) {
            imported.style.padding = '14px 16px';
            imported.style.borderRadius = '10px';
          }
        }
        body.append(imported);
        msg.append(role, body);
        container.append(msg);
        previousIndex = index;
      }

      const foot = d.createElement('div');
      foot.className = 'foot';
      const footLeft = d.createElement('span');
      footLeft.textContent = 'ChatGPT · 对话分享';
      const footRight = d.createElement('span');
      footRight.textContent = dateStr;
      foot.append(footLeft, footRight);
      container.append(foot);

      const failedImages = await embedImages(sheet);
      await d.fonts.ready;
      await wait(100);
      fitExportHeight(sheet);
      const height = Math.ceil(sheet.scrollHeight);
      if (direct && height > 32000) throw new Error('这条回答过长，请用“分享为图片”分图保存。');
      const cuts = direct ? [0, height] : cutsFor(sheet, Number(lengthSelect.value));
      const scale = direct ? Math.min(2, 32760 / height, Math.sqrt(48000000 / (760 * height))) : 2;
      if (cuts.length > 41) throw new Error('所选内容超过 40 张图片，请减少选择后分批导出。');
      for (let i = 0; i < cuts.length - 1; i++) {
        assertSource();
        status(`正在生成第 ${i + 1} / ${cuts.length - 1} 张图片…`);
        const segH = cuts[i + 1] - cuts[i];
        const canvas = await renderCanvas(sheet, {
          backgroundColor: bg, scale, width: 760, height: segH, x: 0, y: cuts[i],
          scrollX: 0, scrollY: 0, windowWidth: 760, windowHeight: 1000, useCORS: true, logging: false, imageTimeout: 8000
        });
        const w = canvas.width, h = canvas.height;
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        canvas.width = 1; canvas.height = 1;
        if (!blob) throw new Error('图片生成失败，请减少消息数量后重试。');
        outputs.push({ blob, url: URL.createObjectURL(blob), width: w, height: h });
      }
      if (direct) return { blob: outputs[0].blob, failedImages };
      showPreviews();
      status(`已生成 ${outputs.length} 张高清图片。${failedImages ? `\n${failedImages} 张原图因无法读取已用提示框标明。` : ''}`);
    } catch (error) {
      clearOutputs();
      if (direct) throw error;
      showSelection();
      status(`生成失败：${error.message}`, true);
    } finally {
      capture?.frame.remove();
      if (!direct) setBusy(false);
    }
  }

  function filename(index) {
    const name = (titleInput.value || 'ChatGPT对话').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 70);
    return `${name}-${String(index + 1).padStart(2, '0')}.png`;
  }

  function save(index) {
    const a = document.createElement('a');
    a.href = outputs[index].url;
    a.download = filename(index);
    document.body.append(a);
    a.click();
    a.remove();
  }

  async function saveAll() {
    for (let i = 0; i < outputs.length; i++) {
      save(i);
      if (i < outputs.length - 1) await wait(220);
    }
  }

  async function copyImage(index) {
    try {
      if (!navigator.clipboard?.write || !globalThis.ClipboardItem) throw new Error('当前浏览器不允许复制图片');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': outputs[index].blob })]);
      status(`第 ${index + 1} 张图片已复制，可以粘贴给朋友。`);
    } catch {
      status('浏览器没有允许复制。可点击“保存 PNG”，或右键预览图片复制。', true);
    }
  }

  function showPreviews() {
    listEl.style.display = 'none';
    previewsEl.style.display = 'block';
    backBtn.hidden = false;
    saveAllBtn.hidden = outputs.length <= 1;
    generateBtn.hidden = true;
    optionsEl.style.display = 'none';
    toolsEl.style.display = 'none';
    previewsEl.replaceChildren();

    // Live style switcher inside preview so user can change themes in 1 click!
    const liveSwatches = buildSwatches();
    liveSwatches.querySelectorAll('[data-theme-pick]').forEach(btn => {
      btn.setAttribute('aria-pressed', btn.dataset.themePick === themeSelect.value ? 'true' : 'false');
    });
    previewsEl.append(el('div', { className: 'preview-bar' }, liveSwatches));

    outputs.forEach((out, i) => {
      const saveButton = el('button', { type: 'button', onClick: () => save(i) }, ICONS.download(14), `保存 PNG · ${i + 1}/${outputs.length}`);
      const copyButton = el('button', { type: 'button', className: 'primary', onClick: () => copyImage(i) }, ICONS.copy(14), '复制图片');
      const image = el('img', { src: out.url, alt: `对话分享图片 ${i + 1}` });
      const item = el('div', { className: 'preview' },
        el('div', { className: 'preview-meta' },
          el('span', { text: `第 ${i + 1} / ${outputs.length} 张` }),
          el('span', { text: `${out.width} × ${out.height} px` })
        ),
        el('div', { className: 'actions' }, saveButton, copyButton),
        image
      );
      previewsEl.append(item);
    });
  }

  function defaultTitle() {
    return document.title.replace(/\s*[-–|]\s*ChatGPT\s*$/i, '').replace(/^ChatGPT$/i, '');
  }

  function showPanel() {
    syncUITheme();
    lastFocus = document.activeElement;
    veil.style.display = 'block';
    panelEl.style.display = 'flex';
    dock.hidden = true;
    hoverPill.style.display = 'none';
    if (!titleInput.value) titleInput.value = defaultTitle();
    closeBtn.focus();
  }

  async function open() {
    if (busy) return;
    if (picking) stopPicker(false);
    clearTimeout(toastTimer);
    toastEl.style.display = 'none';
    titleInput.value = defaultTitle();
    showPanel();
    await scan();
  }

  function openSingleStudio(node) {
    if (busy || !node?.isConnected) return;
    const copy = cleanMessage(node);
    const text = copy.textContent.trim() || (copy.querySelector('img') ? '[图片]' : '');
    if (!text) return;
    sourceURL = location.href; stop = false;
    const key = keyOf(node);
    records = [{ key, role: roleOf(node), copy, text }];
    selected = new Set([key]);
    clearOutputs();
    titleInput.value = defaultTitle();
    showSelection();
    renderList();
    showPanel();
    status('已载入当前回答。可切换卡片风格，或点击「生成图片」预览与保存。');
  }

  async function openSingle(node) {
    if (busy || !node?.isConnected) return;
    const copy = cleanMessage(node);
    const text = copy.textContent.trim() || (copy.querySelector('img') ? '[图片]' : '');
    if (!text) return;
    sourceURL = location.href; stop = false;
    const key = keyOf(node);
    records = [{ key, role: roleOf(node), copy, text }];
    selected = new Set([key]);
    clearOutputs();
    renderList();
    titleInput.value = defaultTitle();
    if (isStreaming()) { toast('回答还在生成，请等它结束后再复制。'); return; }
    if (!navigator.clipboard?.write || !globalThis.ClipboardItem) { toast('浏览器不支持复制图片，请用“分享为图片”保存。'); return; }
    setBusy(true);
    toast('正在生成并复制图片…', false, 0);
    const rendering = Promise.resolve().then(() => generate(true));
    const png = rendering.then(result => result.blob);
    png.catch(() => {});
    let writing;
    try { writing = navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); }
    catch (error) { writing = Promise.reject(error); }
    const [rendered, copied] = await Promise.allSettled([rendering, writing]);
    setBusy(false);
    if (rendered.status === 'rejected' || !rendered.value) {
      toast(`生成失败：${rendered.reason?.message || '请稍后重试。'}`, false, 7000);
      clearOutputs();
    } else if (copied.status === 'rejected') {
      toast('图片已生成，但浏览器未允许复制。', true, 0);
    } else {
      toast(`图片已复制，可以直接粘贴。${rendered.value.failedImages ? `（${rendered.value.failedImages} 张原图无法读取，已标明。）` : ''}`);
      clearOutputs();
    }
  }

  function close() {
    if (busy) { stop = true; status('正在停止读取…'); return; }
    veil.style.display = 'none';
    panelEl.style.display = 'none';
    dock.hidden = false;
    clearOutputs();
    records = [];
    selected.clear();
    lastFocus?.focus();
  }

  // =========================================================================
  // Tier 4: Interactive Page Picker ("页面点选" — 100% Immune to DOM Changes!)
  // =========================================================================
  let picking = false;
  let pickedNodes = [];
  let hoveredPickNode = null;

  function renderPickerMarks() {
    pickerMarks.replaceChildren();
    pickedNodes = pickedNodes.filter(n => n.isConnected);
    pickedNodes.forEach((node, idx) => {
      const r = node.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const mark = el('div', {
        className: 'picker-mark',
        style: `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;`
      }, el('span', { className: 'picker-mark-num', text: String(idx + 1) }));
      pickerMarks.append(mark);
    });
    pickerHudText.textContent = `页面点选：点击任意消息块（已选 ${pickedNodes.length} 块）`;
    pickerExpandBtn.disabled = pickedNodes.length === 0;
    pickerDoneBtn.disabled = pickedNodes.length === 0;
    pickerDoneBtn.textContent = pickedNodes.length ? `完成选择 (${pickedNodes.length})` : '完成选择';
  }

  function onPickerMove(event) {
    if (!picking) return;
    const target = event.target;
    if (!target || host.contains(target) || target === document.documentElement || target === document.body) {
      pickerHoverBox.style.display = 'none';
      hoveredPickNode = null;
      return;
    }
    // Snap tiny inline elements (span/b/em/code/a) up to their nearest block container for nicer UX
    let block = target;
    while (block.parentElement && block.parentElement !== document.body && /^(SPAN|STRONG|B|EM|I|CODE|A|SMALL|MARK|PATH|SVG)$/.test(block.tagName)) {
      block = block.parentElement;
    }
    hoveredPickNode = block;
    const r = block.getBoundingClientRect();
    pickerHoverBox.style.display = 'block';
    pickerHoverBox.style.left = `${r.left}px`;
    pickerHoverBox.style.top = `${r.top}px`;
    pickerHoverBox.style.width = `${r.width}px`;
    pickerHoverBox.style.height = `${r.height}px`;
    pickerHoverTag.textContent = `${block.tagName.toLowerCase()} · ${Math.round(r.width)}×${Math.round(r.height)}`;
  }

  function onPickerClick(event) {
    if (!picking) return;
    if (host.contains(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    const target = hoveredPickNode || event.target;
    if (!target || target === document.body || target === document.documentElement) return;
    const existingIdx = pickedNodes.indexOf(target);
    if (existingIdx >= 0) {
      pickedNodes.splice(existingIdx, 1);
    } else {
      pickedNodes = pickedNodes.filter(n => !target.contains(n) && !n.contains(target));
      pickedNodes.push(target);
    }
    renderPickerMarks();
  }

  function onPickerKey(event) {
    if (!picking) return;
    if (event.key === 'Escape') { event.preventDefault(); stopPicker(false); }
  }

  function startPicker() {
    if (busy) return;
    syncUITheme();
    picking = true;
    pickedNodes = [];
    hoveredPickNode = null;
    veil.style.display = 'none';
    panelEl.style.display = 'none';
    dock.hidden = true;
    hoverPill.style.display = 'none';
    pickerHud.style.display = 'inline-flex';
    renderPickerMarks();
    document.addEventListener('mousemove', onPickerMove, true);
    document.addEventListener('click', onPickerClick, true);
    document.addEventListener('keydown', onPickerKey, true);
    window.addEventListener('scroll', renderPickerMarks, true);
    window.addEventListener('resize', renderPickerMarks);
  }

  function stopPicker(commit) {
    picking = false;
    pickerHud.style.display = 'none';
    pickerHoverBox.style.display = 'none';
    pickerMarks.replaceChildren();
    document.removeEventListener('mousemove', onPickerMove, true);
    document.removeEventListener('click', onPickerClick, true);
    document.removeEventListener('keydown', onPickerKey, true);
    window.removeEventListener('scroll', renderPickerMarks, true);
    window.removeEventListener('resize', renderPickerMarks);

    if (!commit || !pickedNodes.length) {
      dock.hidden = false;
      return;
    }
    sourceURL = location.href;
    records = [];
    selected.clear();
    clearOutputs();
    const ordered = [...pickedNodes].filter(n => n.isConnected).sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    ordered.forEach((node, idx) => {
      const detectedRole = nodeRoles.get(node) || node.getAttribute('data-message-author-role') || node.getAttribute('data-turn') || (node.matches('[data-user-message-bubble]') ? 'user' : 'excerpt');
      const copy = cleanMessage(node);
      const text = copy.textContent.trim() || (copy.querySelector('img') ? '[图片]' : `区块 ${idx + 1}`);
      const key = `picked:${idx}:${++nodeCounter}`;
      records.push({ key, role: detectedRole, copy, text });
      selected.add(key);
    });
    titleInput.value = titleInput.value || defaultTitle();
    modeBadge.textContent = '本地处理 · 手动点选';
    showSelection();
    renderList();
    showPanel();
    status(`已点选 ${records.length} 个页面区块，点击「生成图片」即可导出。`);
  }

  pickerExpandBtn.onclick = () => {
    const last = pickedNodes.at(-1);
    if (!last?.parentElement || last.parentElement === document.body || last.parentElement === document.documentElement) return;
    pickedNodes[pickedNodes.length - 1] = last.parentElement;
    renderPickerMarks();
  };
  pickerDoneBtn.onclick = () => stopPicker(true);
  pickerCancelBtn.onclick = () => stopPicker(false);

  // Wire Panel & Dock Events
  launchBtn.onclick = open;
  pickTriggerBtn.onclick = startPicker;
  pickBtn.onclick = startPicker;
  closeBtn.onclick = close;
  veil.onclick = close;
  reloadBtn.onclick = scan;
  cancelBtn.onclick = () => { stop = true; };
  allBtn.onclick = () => { selected = new Set(records.map(r => r.key)); renderList(); };
  noneBtn.onclick = () => { selected.clear(); renderList(); };
  aiBtn.onclick = () => { selected = new Set(records.filter(r => r.role === 'assistant').map(r => r.key)); renderList(); };
  generateBtn.onclick = () => generate(false);
  saveAllBtn.onclick = saveAll;
  backBtn.onclick = () => { showSelection(); status(`已读取 ${records.length} 条消息。`); };

  ui.addEventListener('keydown', event => {
    if (event.key === 'Escape') close();
    if (event.key !== 'Tab' || panelEl.style.display !== 'flex') return;
    const controls = [...panelEl.querySelectorAll('button,input,select')].filter(el => !el.disabled && !el.hidden && !el.classList.contains('sr-select') && el.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && ui.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && ui.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('分享当前对话为图片', open);
    GM_registerMenuCommand('页面点选区域生成图片', startPicker);
  }

  // =========================================================================
  // Dual-Channel Quick Copy: Native Action Bar + Shadow-DOM Floating Hover Pill
  // =========================================================================
  const singleStyle = document.createElement('style');
  singleStyle.id = 'gpt-share-single-style';
  singleStyle.textContent = `
    button[data-gpt-share-single]{display:inline-flex;align-items:center;justify-content:center;gap:5px;flex-shrink:0;width:32px;height:32px;min-width:32px;padding:6px;border:0;border-radius:8px;background:transparent;color:inherit;opacity:.68;cursor:pointer;font:500 12px/20px system-ui,-apple-system,"PingFang SC",sans-serif;vertical-align:middle;transition:opacity .15s,background .15s}
    button[data-gpt-share-single]:hover{opacity:1;background:color-mix(in srgb,currentColor 8%,transparent)}
    button[data-gpt-share-single]:focus-visible{opacity:1;outline:2px solid #10a37f;outline-offset:2px}
    button[data-gpt-share-single] svg{width:17px;height:17px;flex-shrink:0}
  `;
  (document.head || document.documentElement).append(singleStyle);

  const singleButtons = new WeakMap();

  function isUserOnlyActionBar(bar) {
    return Boolean(bar.querySelector('button[aria-label="复制消息"], button[aria-label="Copy message"], button[aria-label="编辑消息"], button[aria-label="Edit message"]'));
  }

  function actionBar(node, allAssistants = []) {
    for (let scope = node, i = 0; scope && scope.tagName !== 'MAIN' && scope !== document.body && !scope.hasAttribute?.('data-rail-chat-transcript') && i < 10; scope = scope.parentElement, i++) {
      // Only stop climbing when this ancestor spans multiple distinct assistant replies
      // (a single turn can carry multiple assistant attributes like data-chatgpt-assistant-response + data-conversation-role).
      if (allAssistants.length) {
        let count = 0;
        for (const m of allAssistants) if (scope === m || scope.contains(m)) if (++count > 1) break;
        if (count > 1) break;
      }

      // 1. Classic testid copy button
      const copy = [...scope.querySelectorAll('[data-testid="copy-turn-action-button"]')].find(isActiveNode);
      if (copy) return copy.parentElement;

      // 2. .turn-action-controls (supports Dec 2026 nested [data-markdown-copy="exclude"] flex row!)
      const bars = [...scope.querySelectorAll('.turn-action-controls')].filter(b => isActiveNode(b) && !isUserOnlyActionBar(b));
      const controls = bars.find(bar => bar.querySelector('button[aria-label="复制"], button[aria-label="Copy"], button[aria-label="更多操作"], button[aria-label="More actions"]')) || bars[0];
      if (controls) {
        const innerRow = [...controls.querySelectorAll('[data-markdown-copy="exclude"]')].find(row => isActiveNode(row) && row.querySelector('button'));
        if (innerRow) return innerRow;
        return controls;
      }

      // 3. Dec 2026+ fallback if .turn-action-controls is removed: [data-markdown-copy="exclude"] toolbar with action buttons
      const excluded = [...scope.querySelectorAll('[data-markdown-copy="exclude"]')].filter(b => isActiveNode(b) && !isUserOnlyActionBar(b));
      const excludedBar = excluded.find(b => b.querySelector('button[aria-label*="Copy" i], button[aria-label*="复制"], button[aria-label*="More" i], button[aria-label*="更多"]'))
        || excluded.find(b => b.querySelectorAll('button').length >= 2);
      if (excludedBar) {
        const nested = [...excludedBar.querySelectorAll('[data-markdown-copy="exclude"]')].find(row => isActiveNode(row) && row.querySelector('button'));
        return nested || excludedBar;
      }

      // 4. Generic toolbar heuristic: a non-<pre> copy button row
      const genericCopy = [...scope.querySelectorAll('button[aria-label="Copy"], button[aria-label="复制"], button[aria-label="Copy response"], button[aria-label="复制回复"]')]
        .find(b => isActiveNode(b) && !b.closest('pre') && !isUserOnlyActionBar(b.parentElement));
      if (genericCopy?.parentElement) {
        // Walk up one level if copy button is wrapped in a single-button tooltip span
        const p = genericCopy.parentElement;
        return p.children.length === 1 && p.parentElement?.querySelectorAll('button').length >= 2 ? p.parentElement : p;
      }
    }
    return node;
  }

  function addSingleButtons() {
    // Self-heal host & style if React hydration removed them
    if (!host.isConnected) (document.documentElement || document.body)?.append(host);
    if (!singleStyle.isConnected) (document.head || document.documentElement)?.append(singleStyle);
    syncUITheme();

    const allNodes = messages();
    const allAssistants = allNodes.filter(n => roleOf(n) === 'assistant');
    for (const node of allAssistants) {
      const bar = actionBar(node, allAssistants);
      const existing = singleButtons.get(node);
      if (existing?.isConnected && existing.parentElement === bar) continue;
      existing?.remove();
      const button = el('button', {
        type: 'button',
        dataset: { gptShareSingle: '' },
        title: '将这条回答复制为图片',
        'aria-label': '将这条回答复制为图片',
        disabled: busy
      }, ICONS.image(17));
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        openSingle(node);
      });
      singleButtons.set(node, button);
      bar.append(button);
    }
  }

  // Channel B: Shadow-DOM Floating Hover Pill (zero mutation of ChatGPT's DOM!)
  let activeHoverNode = null;
  let hoverHideTimer;
  let hoverRaf = 0;

  function stickyHeaderBottom() {
    const header = document.querySelector('header, [role="banner"]');
    if (header) {
      const r = header.getBoundingClientRect();
      if (r.top <= 4 && r.height > 20 && r.height < 120) return Math.ceil(r.bottom);
    }
    return 64;
  }

  function positionHoverPill(node) {
    if (!node?.isConnected || panelEl.style.display === 'flex' || picking) {
      hoverPill.style.display = 'none';
      return;
    }
    const r = node.getBoundingClientRect();
    if (r.width < 80 || r.height < 24 || r.bottom < 40 || r.top > window.innerHeight - 40) {
      hoverPill.style.display = 'none';
      return;
    }
    const minTop = stickyHeaderBottom() + 8;
    const top = Math.max(minTop, Math.min(r.top + 6, window.innerHeight - 52, r.bottom - 38));
    const right = Math.max(16, window.innerWidth - Math.min(window.innerWidth - 16, r.right - 6));
    hoverPill.style.top = `${top}px`;
    hoverPill.style.right = `${right}px`;
    hoverPill.style.display = 'inline-flex';
  }

  function findAssistantAt(target) {
    if (!target || host.contains(target)) return null;
    for (const node of messages()) {
      if (roleOf(node) === 'assistant' && (node === target || node.contains(target))) return node;
    }
    return null;
  }

  document.addEventListener('pointermove', event => {
    if (panelEl.style.display === 'flex' || picking) return;
    if (hoverRaf) return;
    hoverRaf = requestAnimationFrame(() => {
      hoverRaf = 0;
      if (host.contains(event.target)) { clearTimeout(hoverHideTimer); return; }
      const hit = findAssistantAt(event.target);
      if (hit) {
        clearTimeout(hoverHideTimer);
        activeHoverNode = hit;
        positionHoverPill(hit);
      } else if (activeHoverNode) {
        clearTimeout(hoverHideTimer);
        hoverHideTimer = setTimeout(() => {
          activeHoverNode = null;
          hoverPill.style.display = 'none';
        }, 260);
      }
    });
  }, { passive: true });

  hoverPill.addEventListener('pointerenter', () => clearTimeout(hoverHideTimer));
  hoverPill.addEventListener('pointerleave', () => {
    hoverHideTimer = setTimeout(() => { activeHoverNode = null; hoverPill.style.display = 'none'; }, 240);
  });
  window.addEventListener('scroll', () => {
    if (activeHoverNode && hoverPill.style.display === 'inline-flex') positionHoverPill(activeHoverNode);
  }, { passive: true, capture: true });

  hoverCopyBtn.onclick = () => { if (activeHoverNode) openSingle(activeHoverNode); };
  hoverStudioBtn.onclick = () => { if (activeHoverNode) openSingleStudio(activeHoverNode); };

  // MutationObserver for SPA navigation, dynamic turns, theme toggles, and self-healing mount
  let singleTimer;
  const owned = node => node.nodeType === Node.ELEMENT_NODE && (node === host || node === singleStyle || node.matches('[data-gpt-share-single]'));
  new MutationObserver(changes => {
    if (!changes.some(change => {
      if (change.type === 'attributes') return true;
      return !host.contains(change.target) && !change.target.closest?.('[data-gpt-share-single]') &&
        [...change.addedNodes, ...change.removedNodes].some(node => !owned(node));
    })) return;
    clearTimeout(singleTimer);
    singleTimer = setTimeout(addSingleButtons, 150);
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-theme'] });

  addSingleButtons();
})();
