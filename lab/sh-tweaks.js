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
  // New projects get a square stage (480 × 480), like the old Flash games. Games saved with another size keep it.
  function isBlankProject(v) {
    var t = v.runtime.targets.filter(function (x) { return x.isOriginal; });
    if (t.length !== 2) return false;
    var sprite = t[1];
    if (Object.keys(sprite.blocks._blocks || {}).length || Object.keys(t[0].blocks._blocks || {}).length) return false;
    if (sprite.comments && Object.keys(sprite.comments).length) return false;
    return sprite.getName() === 'Sprite1';
  }
  function squareStage() {
    var v = vm();
    if (!v || !v.setStageSize || !v.runtime) return;
    if (v.runtime.stageWidth === v.runtime.stageHeight) return;
    if (isBlankProject(v)) v.setStageSize(480, 480);
  }
  var hooked = null;
  function hookVm() {
    var v = vm();
    if (!v || hooked === v) return;
    hooked = v;
    var later = function () { [50, 400, 1200, 2500].forEach(function (ms) { setTimeout(squareStage, ms); }); };
    v.on('PROJECT_LOADED', later);
    later();
  }
  new MutationObserver(function () { addButton(); hookVm(); }).observe(document.documentElement, { childList: true, subtree: true });
  addButton();
})();
