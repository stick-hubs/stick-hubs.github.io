/* Stick Hubs tweaks for BluePixel: square stage corners (Stick Empires style) and a green Run button. */
(function () {
  var css = document.createElement('style');
  css.textContent =
    '[class*="stage_stage_"],[class*="stage_stage-wrapper"],[class*="stage_stage-overlay"],[class*="stage_stage-overlay-content"],' +
    '[class*="stage_stage_"] canvas,[class*="stage-wrapper_stage-canvas-wrapper"],[class*="stage-wrapper_stage-wrapper"] canvas,' +
    '[class*="stage_green-flag-overlay"],[class*="stage-header_stage-header-wrapper"] ~ * canvas{border-radius:0!important}' +
    '.sh-run{display:inline-flex;align-items:center;gap:6px;height:2rem;padding:0 14px;margin-right:6px;border:1px solid #2e8b2e;border-radius:4px;' +
    'background:linear-gradient(#5ed65e,#2fa82f);color:#fff;font:800 14px/1 Helvetica,Arial,sans-serif;letter-spacing:.3px;cursor:pointer;' +
    'text-shadow:0 1px 0 rgba(0,0,0,.25);box-shadow:inset 0 1px 0 rgba(255,255,255,.45)}' +
    '.sh-run:hover{background:linear-gradient(#6fe26f,#36b536)}.sh-run:active{background:linear-gradient(#2fa82f,#5ed65e)}' +
    '.sh-run.sh-on{background:linear-gradient(#ffd24d,#f0a800);border-color:#b07a00}' +
    '[class*="green-flag_green-flag_"]{display:none!important}';
  document.head.appendChild(css);

  function vm() { return window.vm; }
  function addButton() {
    var flag = document.querySelector('[class*="green-flag_green-flag_"]');
    if (!flag || flag.parentNode.querySelector('.sh-run')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'sh-run'; b.title = 'Run the game';
    b.innerHTML = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1 L11 6 L2 11 Z" fill="#fff"/></svg>Run';
    b.addEventListener('click', function () { var v = vm(); if (v) { v.start && v.start(); v.greenFlag(); } });
    flag.parentNode.insertBefore(b, flag);
    var v = vm();
    if (v && v.runtime && !v.__shRun) {
      v.__shRun = true;
      v.runtime.on('PROJECT_RUN_START', function () { document.querySelectorAll('.sh-run').forEach(function (x) { x.classList.add('sh-on'); x.lastChild.textContent = 'Running'; }); });
      v.runtime.on('PROJECT_RUN_STOP', function () { document.querySelectorAll('.sh-run').forEach(function (x) { x.classList.remove('sh-on'); x.lastChild.textContent = 'Run'; }); });
    }
  }
  // a square box around the game screen (the game keeps its shape, with dark bars above and below, like the old Flash games)
  function squareBox() {
    var stage = document.querySelector('[class*="stage_stage_"]:not([class*="stage_stage-"])');
    if (!stage || document.fullscreenElement || /full-screen|fullscreen/i.test(stage.className)) { if (stage) stage.style.padding = ''; return; }
    var canvas = stage.querySelector('canvas');
    if (!canvas) return;
    var w = canvas.offsetWidth, h = canvas.offsetHeight;
    if (!w || !h) return;
    var pad = Math.max(0, Math.round((w - h) / 2));
    if (stage.__shPad === pad) return;
    stage.__shPad = pad;
    stage.style.boxSizing = 'content-box';
    stage.style.paddingTop = stage.style.paddingBottom = pad + 'px';
    stage.style.background = '#111';
  }
  new MutationObserver(function () { addButton(); squareBox(); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
  window.addEventListener('resize', squareBox);
  addButton();
})();
