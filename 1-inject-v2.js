(function () {
  if (window.__khaznaDesk) return;
  window.__khaznaDesk = true;
  var TPL = "<!doctype html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n<title>__TITLE__</title>\n<style>\n:root{\n  --bg:#070b14;--ink:#eaf1ff;--muted:#93a4c4;--line:rgba(255,255,255,.12);\n  --a1:#22d3ee;--a2:#6366f1;--glow:rgba(34,211,238,.35);\n}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nhtml,body{height:100%;margin:0;overflow:hidden;background:var(--bg);color:var(--ink);\n  font-family:system-ui,-apple-system,\"Segoe UI\",Tahoma,sans-serif;user-select:none}\nbody{display:flex;align-items:center;justify-content:center}\n.stage{position:fixed;inset:0;z-index:0;display:flex;align-items:center;justify-content:center;\n  background:radial-gradient(130% 90% at 50% -10%,#17253f 0%,#070b14 60%)}\nvideo{width:100%;height:100%;object-fit:contain;background:#000;display:block}\naudio{display:none}\n\n/* ---------- audio cover ---------- */\n.cover{display:none;position:relative;z-index:2;flex-direction:column;align-items:center;\n  gap:24px;padding:28px 28px 132px;width:100%}\nbody[data-kind=\"audio\"] .cover{display:flex}\nbody[data-kind=\"audio\"] video{display:none}\n.art{position:relative;width:min(74vw,300px);aspect-ratio:1/1;border-radius:34px;\n  background:linear-gradient(150deg,#1b2b4a 0%,#0e1830 55%,#122036 100%);\n  border:1px solid rgba(255,255,255,.09);\n  box-shadow:0 30px 60px -24px rgba(0,0,0,.9),0 0 0 1px rgba(255,255,255,.03) inset;\n  display:flex;align-items:center;justify-content:center;overflow:hidden}\n.art:before{content:\"\";position:absolute;inset:-40%;\n  background:conic-gradient(from 0deg,transparent 0deg,var(--glow) 90deg,transparent 180deg,var(--glow) 270deg,transparent 360deg);\n  opacity:.35;animation:spin 14s linear infinite}\n.art:after{content:\"\";position:absolute;inset:0;border-radius:34px;\n  background:radial-gradient(80% 60% at 30% 10%,rgba(255,255,255,.10),transparent 60%)}\n@keyframes spin{to{transform:rotate(360deg)}}\n.art .glyph{position:relative;font-size:96px;filter:drop-shadow(0 10px 24px rgba(0,0,0,.6))}\n.art .ring{position:absolute;inset:10px;border-radius:26px;border:1px solid rgba(255,255,255,.06)}\n.title{font-size:17px;font-weight:700;text-align:center;max-width:86vw;overflow:hidden;\n  text-overflow:ellipsis;white-space:nowrap}\n.sub{font-size:12.5px;color:var(--muted);margin-top:-16px;letter-spacing:.2px}\n.eq{display:flex;gap:4px;align-items:flex-end;height:20px;margin-top:-8px;opacity:0;transition:opacity .35s ease}\n.eq i{display:block;width:3px;height:5px;border-radius:2px;background:linear-gradient(180deg,var(--a1),var(--a2));opacity:.5}\nbody.playing .eq{opacity:1}\nbody.playing .eq i{opacity:1;animation:bar .9s ease-in-out infinite}\n.eq i:nth-child(2){animation-delay:.12s}.eq i:nth-child(3){animation-delay:.24s}\n.eq i:nth-child(4){animation-delay:.36s}.eq i:nth-child(5){animation-delay:.48s}\n@keyframes bar{0%,100%{height:5px}50%{height:18px}}\n\n/* ---------- controls ---------- */\n.ui{position:fixed;inset:0;z-index:5;display:flex;flex-direction:column;justify-content:space-between;\n  transition:opacity .25s ease}\nbody[data-kind=\"video\"] .ui{background:linear-gradient(180deg,rgba(4,8,16,.72) 0%,transparent 26%,transparent 58%,rgba(4,8,16,.86) 100%)}\nbody.hide-ui[data-kind=\"video\"] .ui{opacity:0;pointer-events:none}\n.top{padding:16px 18px;display:flex;align-items:center;gap:10px}\n.top .name{font-size:14px;font-weight:600;color:#dbe6ff;opacity:.92;overflow:hidden;\n  text-overflow:ellipsis;white-space:nowrap}\nbody[data-kind=\"audio\"] .top{display:none}\n.bigplay{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:88px;height:88px;\n  border-radius:50%;border:1px solid rgba(255,255,255,.18);color:#fff;font-size:30px;\n  background:rgba(12,20,36,.55);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);\n  box-shadow:0 18px 50px -12px rgba(0,0,0,.85),0 0 0 1px rgba(255,255,255,.05) inset;\n  display:flex;align-items:center;justify-content:center;transition:transform .16s ease,opacity .2s}\n.bigplay:active{transform:translate(-50%,-50%) scale(.94)}\nbody.playing .bigplay{opacity:0;pointer-events:none}\nbody[data-kind=\"audio\"] .bigplay{display:none}\n.bottom{padding:14px 16px calc(22px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px}\nbody[data-kind=\"audio\"] .bottom{background:linear-gradient(180deg,transparent,rgba(6,10,20,.9));\n  position:fixed;left:0;right:0;bottom:0}\n.seekwrap{position:relative;height:26px;display:flex;align-items:center;direction:ltr}\n.seekwrap .track,.seekwrap .buf,.seekwrap .fill{position:absolute;left:0;right:0;height:5px;border-radius:99px}\n.seekwrap .track{background:rgba(255,255,255,.14)}\n.seekwrap .buf{background:rgba(255,255,255,.22);width:0}\n.seekwrap .fill{background:linear-gradient(90deg,var(--a1),var(--a2));width:0;\n  box-shadow:0 0 16px rgba(34,211,238,.55)}\n.seekwrap input{position:absolute;left:0;right:0;width:100%;height:26px;margin:0;\n  -webkit-appearance:none;background:transparent}\n.seekwrap input::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;\n  background:#fff;box-shadow:0 0 0 5px rgba(34,211,238,.18),0 4px 12px rgba(0,0,0,.6)}\n.row{display:flex;align-items:center;gap:12px;direction:ltr}\n.time{font-size:14px;font-weight:600;color:#f4f8ff;font-variant-numeric:tabular-nums;min-width:42px;text-align:center;letter-spacing:.3px}\n.time.dur{color:#9db0cf;font-weight:500}\n.spacer{flex:1}\n.rnd{width:44px;height:44px;border-radius:50%;border:1px solid var(--line);color:#e8eefc;\n  background:rgba(255,255,255,.06);font-size:16px;display:flex;align-items:center;justify-content:center}\n.rnd:active{background:rgba(255,255,255,.14)}\n.rnd.main{width:62px;height:62px;font-size:22px;color:#06101f;border:0;\n  background:linear-gradient(135deg,var(--a1),var(--a2));\n  box-shadow:0 14px 34px -10px rgba(34,211,238,.75)}\n.chip{border:1px solid var(--line);background:rgba(255,255,255,.06);color:#cfe0ff;\n  border-radius:99px;padding:7px 12px;font-size:12px;font-weight:600}\n.chip:active{background:rgba(255,255,255,.16)}\nbody[data-kind=\"audio\"] #fs{display:none}\n.msg{position:fixed;left:0;right:0;bottom:110px;text-align:center;font-size:13px;color:#ffb4b4;\n  padding:0 24px;opacity:0;transition:opacity .2s}\nbody.err .msg{opacity:1}\n.spin{position:fixed;left:50%;top:50%;width:42px;height:42px;margin:-21px 0 0 -21px;border-radius:50%;\n  border:3px solid rgba(255,255,255,.14);border-top-color:var(--a1);animation:sp .8s linear infinite;display:none}\nbody.loading .spin{display:block}\n@keyframes sp{to{transform:rotate(360deg)}}\n</style>\n</head>\n<body data-kind=\"__KIND__\" class=\"loading\">\n<div class=\"stage\">__MEDIA__</div>\n\n<div class=\"cover\">\n  <div class=\"art\"><div class=\"ring\"></div><div class=\"glyph\">__GLYPH__</div></div>\n  <div class=\"title\">__TITLE__</div>\n  <div class=\"sub\">\u062e\u0632\u0646\u0629 \u00b7 \u0628\u064a\u0634\u062a\u063a\u0644 \u0645\u0646 \u0627\u0644\u0633\u062d\u0627\u0628\u0629</div>\n  <div class=\"eq\"><i></i><i></i><i></i><i></i><i></i></div>\n</div>\n\n<div class=\"ui\" id=\"ui\">\n  <div class=\"top\"><div class=\"name\">__TITLE__</div></div>\n  <button class=\"bigplay\" id=\"bigplay\" aria-label=\"\u062a\u0634\u063a\u064a\u0644\">\u25b6</button>\n  <div class=\"bottom\">\n    <div class=\"seekwrap\">\n      <div class=\"track\"></div><div class=\"buf\" id=\"buf\"></div><div class=\"fill\" id=\"fill\"></div>\n      <input id=\"seek\" type=\"range\" min=\"0\" max=\"1000\" value=\"0\" step=\"1\" aria-label=\"\u0627\u0644\u062a\u0642\u062f\u0645\">\n    </div>\n    <div class=\"row\">\n      <span class=\"time\" id=\"tcur\">0:00</span>\n      <button class=\"rnd\" id=\"b10\" aria-label=\"\u0631\u062c\u0648\u0639 \u0661\u0660 \u062b\u0648\u0627\u0646\">\u21ba</button>\n      <button class=\"rnd main\" id=\"play\" aria-label=\"\u062a\u0634\u063a\u064a\u0644\">\u25b6</button>\n      <button class=\"rnd\" id=\"f10\" aria-label=\"\u062a\u0642\u062f\u0645 \u0661\u0660 \u062b\u0648\u0627\u0646\">\u21bb</button>\n      <span class=\"time dur\" id=\"tdur\">0:00</span>\n      <span class=\"spacer\"></span>\n      <button class=\"chip\" id=\"speed\">\u0661\u00d7</button>\n      <button class=\"chip\" id=\"fs\" aria-label=\"\u0634\u0627\u0634\u0629 \u0643\u0627\u0645\u0644\u0629\">\u2922</button>\n    </div>\n  </div>\n</div>\n<div class=\"spin\"></div>\n<div class=\"msg\" id=\"msg\">\u0645\u0634 \u0642\u0627\u062f\u0631 \u0623\u0634\u063a\u0644 \u0627\u0644\u0645\u0644\u0641 \u062f\u0647.</div>\n\n<script>\n(function () {\n  var m = document.getElementById('media');\n  var body = document.body;\n  var playBtn = document.getElementById('play');\n  var bigBtn = document.getElementById('bigplay');\n  var seek = document.getElementById('seek');\n  var fill = document.getElementById('fill');\n  var buf = document.getElementById('buf');\n  var tcur = document.getElementById('tcur');\n  var tdur = document.getElementById('tdur');\n  var speedBtn = document.getElementById('speed');\n  var fsBtn = document.getElementById('fs');\n  var hideTimer = null;\n  var speeds = [1, 1.25, 1.5, 2];\n  var speedIdx = 0;\n\n  function digits(s) {\n    return String(s).replace(/[0-9]/g, function (d) { return '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'[+d]; });\n  }\n  function fmt(t) {\n    if (!isFinite(t) || t < 0) t = 0;\n    var mnt = Math.floor(t / 60), sec = Math.floor(t % 60);\n    return mnt + ':' + (sec < 10 ? '0' + sec : sec);\n  }\n  function icon() {\n    var playing = !m.paused && !m.ended;\n    playBtn.textContent = playing ? '\u275a\u275a' : '\u25b6';\n    bigBtn.textContent = playing ? '\u275a\u275a' : '\u25b6';\n    body.classList.toggle('playing', playing);\n  }\n  function progress() {\n    var d = m.duration || 0;\n    var p = d ? (m.currentTime / d) : 0;\n    fill.style.width = (p * 100) + '%';\n    if (document.activeElement !== seek) seek.value = Math.round(p * 1000);\n    tcur.textContent = fmt(m.currentTime);\n    if (d) tdur.textContent = fmt(d);\n    if (m.buffered && m.buffered.length) {\n      var e = m.buffered.end(m.buffered.length - 1);\n      buf.style.width = d ? Math.min(100, (e / d) * 100) + '%' : '0';\n    }\n  }\n  function showUi() {\n    body.classList.remove('hide-ui');\n    clearTimeout(hideTimer);\n    if (body.getAttribute('data-kind') === 'video' && !m.paused) {\n      hideTimer = setTimeout(function () { body.classList.add('hide-ui'); }, 3600);\n    }\n  }\n  function toggle() {\n    if (m.paused) {\n      m.play().catch(function () { body.classList.add('err'); });\n    } else {\n      m.pause();\n    }\n    showUi();\n  }\n\n  m.addEventListener('loadedmetadata', function () {\n    body.classList.remove('loading');\n    tdur.textContent = fmt(m.duration);\n    progress();\n  });\n  m.addEventListener('canplay', function () { body.classList.remove('loading'); });\n  m.addEventListener('waiting', function () { body.classList.add('loading'); });\n  m.addEventListener('playing', function () { body.classList.remove('loading'); });\n  m.addEventListener('timeupdate', progress);\n  m.addEventListener('progress', progress);\n  m.addEventListener('play', icon);\n  m.addEventListener('pause', icon);\n  m.addEventListener('ended', function () { icon(); showUi(); });\n  m.addEventListener('error', function () { body.classList.remove('loading'); body.classList.add('err'); });\n\n  playBtn.addEventListener('click', toggle);\n  bigBtn.addEventListener('click', toggle);\n  if (body.getAttribute('data-kind') === 'video') {\n    m.addEventListener('click', function (e) { e.stopPropagation(); toggle(); });\n  }\n  document.getElementById('b10').addEventListener('click', function () {\n    m.currentTime = Math.max(0, m.currentTime - 10); showUi();\n  });\n  document.getElementById('f10').addEventListener('click', function () {\n    m.currentTime = Math.min((m.duration || 0) - 0.4, m.currentTime + 10); showUi();\n  });\n  seek.addEventListener('input', function () {\n    var d = m.duration || 0;\n    if (d) m.currentTime = (seek.value / 1000) * d;\n    progress();\n  });\n  speedBtn.addEventListener('click', function () {\n    speedIdx = (speedIdx + 1) % speeds.length;\n    m.playbackRate = speeds[speedIdx];\n    speedBtn.textContent = digits(String(speeds[speedIdx]).replace('.', '\u066b')) + '\u00d7';\n    showUi();\n  });\n  fsBtn.addEventListener('click', function () {\n    if (m.webkitEnterFullscreen) m.webkitEnterFullscreen();\n    else if (m.requestFullscreen) m.requestFullscreen();\n    showUi();\n  });\n  document.addEventListener('touchstart', showUi, { passive: true });\n  document.addEventListener('mousemove', showUi);\n\n  if (body.getAttribute('data-kind') === 'video') {\n    var p = m.play();\n    if (p && p.catch) p.catch(function () { /* user taps play */ });\n  }\n  icon();\n  progress();\n})();\n</script>\n</body>\n</html>\n";
  var root = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function build(kind, url, title) {
    var media = kind === 'video'
      ? '<video id="media" playsinline preload="auto" autoplay src="' + esc(url) + '"></video>'
      : '<audio id="media" preload="auto" autoplay src="' + esc(url) + '"></audio>';
    var glyph = kind === 'video' ? '\u25b6' : '\u266b';
    var map = { MEDIA: media, TITLE: esc(title), GLYPH: glyph, KIND: kind };
    var html = TPL.replace(/__(MEDIA|TITLE|GLYPH|KIND)__/g, function (m0, k) { return map[k]; });
    try {
      var u = new URL(url);
      if (u.protocol === 'https:') html = html.replace('<head>', '<head><link rel="preconnect" href="https://' + u.host + '" crossorigin>');
    } catch (e) {}
    return html;
  }

  function close() {
    if (!root) return;
    root.remove();
    root = null;
    document.removeEventListener('keydown', onKey, true);
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  }

  async function premium(f) {
    var kind = (typeof window.kindOf === 'function') ? window.kindOf(f) : '';
    if (kind !== 'audio' && kind !== 'video') return false;
    var url = null;
    try {
      if (typeof window.signedFor === 'function') url = await window.signedFor(f.path, 3600);
    } catch (e) {}
    if (!url) return false;
    /* Ask the file what it is first. If this machine cannot decode it, hand it back to the
       site so it shows the same explanation card instead of a black full-screen player. */
    try {
      if (window.KhaznaMedia && typeof window.KhaznaMedia.probe === 'function') {
        var info = await window.KhaznaMedia.probe(url, f.size || 0);
        if (info) {
          if (info.kind === 'video' && (!info.containerOk || !info.videoOk)) return false;
          if (info.kind === 'audio' && !info.audioOk) return false;
        }
      }
    } catch (e) {}
    var box = document.createElement('div');
    box.id = '__khazna_player';
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#05070d';
    var fr = document.createElement('iframe');
    fr.setAttribute('allow', 'autoplay; fullscreen');
    fr.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:#05070d';
    fr.srcdoc = build(kind, url, f.name || '');
    var x = document.createElement('button');
    x.type = 'button';
    x.textContent = '\u2715';
    x.title = '\u0625\u063a\u0644\u0627\u0642';
    x.style.cssText = 'position:absolute;top:14px;left:14px;z-index:2;width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(12,20,36,.72);color:#e8eefc;font-size:18px;cursor:pointer';
    x.onclick = close;
    box.appendChild(fr);
    box.appendChild(x);
    document.body.appendChild(box);
    root = box;
    document.addEventListener('keydown', onKey, true);
    if (kind === 'video') {
      var ticks = 0;
      var timer = setInterval(function () {
        if (!root || root !== box) { clearInterval(timer); return; }
        ticks++;
        var v = null;
        try { v = fr.contentDocument ? fr.contentDocument.getElementById('media') : null; } catch (e) {}
        if (v && !v.paused && v.currentTime > 0.4 && v.videoWidth === 0) {
          clearInterval(timer);
          close();
          try { if (typeof orig === 'function') orig(f); } catch (e) {}
          return;
        }
        if (ticks > 30) clearInterval(timer);
      }, 500);
    }
    return true;
  }

  if (typeof window.preview === 'function' && !window.preview.__khaznaHooked) {
    var orig = window.preview;
    var wrapped = async function (f) {
      try {
        var ok = await premium(f);
        if (ok) return;
      } catch (e) {}
      return orig.apply(this, arguments);
    };
    wrapped.__khaznaHooked = true;
    window.preview = wrapped;
  }
})();
