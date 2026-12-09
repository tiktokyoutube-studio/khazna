/* Khazna desktop shim.
   The site's player is the fast path and carries the format guard, so the desktop keeps it.
   What the desktop adds: when the guard says this machine cannot decode a file, offer to
   convert it here, on this device, and play the converted copy. Nothing is uploaded. */
(function () {
  if (window.__khaznaDesk) return;
  window.__khaznaDesk = true;

  var lastFile = null;
  var running = null;

  function style(el, css) { el.style.cssText = css; return el; }

  function mkBtn(label, primary) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    style(b, primary
      ? 'font:inherit;font-size:13px;padding:9px 18px;border-radius:10px;border:0;background:linear-gradient(135deg,#22d3ee,#6366f1);color:#06101f;font-weight:700;cursor:pointer'
      : 'font:inherit;font-size:13px;padding:9px 16px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#e8eefc;cursor:pointer');
    return b;
  }

  function signedUrl(f) {
    return new Promise(function (resolve) {
      try {
        if (typeof window.signedFor === 'function') return resolve(window.signedFor(f.path, 3600));
      } catch (e) {}
      resolve(null);
    });
  }

  function kindOf(f) {
    try { if (typeof window.kindOf === 'function') return window.kindOf(f); } catch (e) {}
    return 'video';
  }

  function playConverted(url, info) {
    var body = document.getElementById('vbody');
    if (!body) return;
    body.innerHTML = '';
    var wrap = document.createElement('div');
    style(wrap, 'display:flex;flex-direction:column;align-items:center;gap:8px;width:100%');
    var v = document.createElement('video');
    v.controls = true;
    v.autoplay = true;
    v.playsInline = true;
    v.src = url;
    style(v, 'max-width:100%;max-height:76vh;background:#000;border-radius:12px');
    wrap.appendChild(v);
    var cap = document.createElement('div');
    cap.textContent = 'نسخة محوّلة على جهازك · ' + (info && info.encoder ? info.encoder.replace('h264_', '').toUpperCase() : 'H.264');
    style(cap, 'font-size:11.5px;color:#7f90ae;direction:ltr');
    wrap.appendChild(cap);
    body.appendChild(wrap);
  }

  function addConvertButton() {
    if (!window.khaznaConvert || !window.khaznaConvert.available) return;
    var card = document.querySelector('#vbody .kz-card');
    if (!card || !lastFile || card.querySelector('.kz-conv')) return;
    var row = card.lastElementChild;
    if (!row) return;
    var b = mkBtn('حوّل الملف وشغّله', true);
    b.className = 'kz-conv';
    var status = document.createElement('div');
    style(status, 'font-size:12px;color:#9db0cf;margin-top:6px;display:none');
    b.onclick = async function () {
      if (running) return;
      var f = lastFile;
      var id = String(Date.now());
      running = id;
      var url = await signedUrl(f);
      if (!url) { status.style.display = 'block'; status.textContent = 'مش قادر أجيب الملف'; running = null; return; }
      var bar = document.createElement('div');
      style(bar, 'width:220px;height:6px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden;margin-top:8px');
      var fill = document.createElement('div');
      style(fill, 'height:100%;width:0%;background:linear-gradient(90deg,#22d3ee,#6366f1)');
      bar.appendChild(fill);
      card.appendChild(bar);
      status.style.display = 'block';
      status.textContent = 'بيحوّل الملف على الجهاز…';
      b.disabled = true;
      b.textContent = 'بيحوّل…';
      var cancel = mkBtn('إلغاء', false);
      card.appendChild(cancel);
      cancel.onclick = function () { try { window.khaznaConvert.cancel(id); } catch (e) {} };
      var off = window.khaznaConvert.onProgress(function (d) {
        if (!d || String(d.id) !== id) return;
        fill.style.width = Math.round((d.p || 0) * 100) + '%';
        if (d.info && d.info.stage === 'download') status.textContent = 'بينزّل الملف على الجهاز…';
        if (d.info && d.info.stage === 'encode') status.textContent = 'بيحوّل الصيغة…';
      });
      try {
        var res = await window.khaznaConvert.start({
          id: id, url: url, name: f.name, size: f.size, path: f.path, kind: kindOf(f)
        });
        if (res && res.ok) {
          playConverted(res.url, res);
        } else if (res && res.cancelled) {
          status.textContent = 'اتلغى';
          b.disabled = false; b.textContent = 'حوّل الملف وشغّله';
        } else {
          status.textContent = 'التحويل فشل: ' + ((res && res.error) || 'خطأ');
          b.disabled = false; b.textContent = 'جرّب تاني';
        }
      } catch (e) {
        status.textContent = 'التحويل فشل';
        b.disabled = false; b.textContent = 'جرّب تاني';
      } finally {
        try { off && off(); } catch (e) {}
        running = null;
      }
    };
    row.appendChild(b);
    card.appendChild(status);
  }

  if (typeof window.preview === 'function' && !window.preview.__khaznaConv) {
    var orig = window.preview;
    var wrapped = async function (f) {
      lastFile = f || null;
      var r = orig.apply(this, arguments);
      try { await r; } catch (e) {}
      setTimeout(addConvertButton, 400);
      setTimeout(addConvertButton, 1500);
      return r;
    };
    wrapped.__khaznaConv = true;
    window.preview = wrapped;
  }

  function watch() {
    var body = document.getElementById('vbody');
    if (!body) { setTimeout(watch, 500); return; }
    new MutationObserver(function () { addConvertButton(); }).observe(body, { childList: true, subtree: true });
    addConvertButton();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
  else watch();
})();
