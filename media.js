/* Khazna media guard.
   Works out what a file really is (container + codecs) from its own bytes, then says
   whether this browser can decode it, instead of leaving a black rectangle or a dead
   player. Loaded by the site; the desktop app reuses it through window.KhaznaMedia. */
(function (root) {
  if (root.KhaznaMedia) return;

  var VCODEC = {
    avc1: 'H.264', avc3: 'H.264', hvc1: 'H.265 (HEVC)', hev1: 'H.265 (HEVC)',
    dvhe: 'Dolby Vision', dvh1: 'Dolby Vision', dvav: 'Dolby Vision', dva1: 'Dolby Vision',
    av01: 'AV1', vp09: 'VP9', vp08: 'VP8', mp4v: 'MPEG-4 Part 2', mjpa: 'Motion JPEG', jpeg: 'Motion JPEG',
    'V_MPEG4/ISO/AVC': 'H.264', 'V_MPEGH/ISO/HEVC': 'H.265 (HEVC)', 'V_VP9': 'VP9', 'V_VP8': 'VP8',
    'V_AV1': 'AV1', 'V_MPEG4/ISO/ASP': 'MPEG-4 Part 2', 'V_MPEG2': 'MPEG-2', 'V_THEORA': 'Theora',
    'V_MS/VFW/FOURCC': 'video (VFW)',
    XVID: 'Xvid (MPEG-4)', DIVX: 'DivX (MPEG-4)', DX50: 'DivX (MPEG-4)', H264: 'H.264',
    FMP4: 'MPEG-4 Part 2', MP43: 'MS MPEG-4 v3', MP42: 'MS MPEG-4 v2', MJPG: 'Motion JPEG',
    IV50: 'Indeo 5', VP80: 'VP8', VP90: 'VP9'
  };
  var ACODEC = {
    mp4a: 'AAC', alac: 'ALAC (Apple Lossless)', 'ac-3': 'AC-3', 'ec-3': 'E-AC-3',
    Opus: 'Opus', opus: 'Opus', fLaC: 'FLAC', '.mp3': 'MP3', mp3: 'MP3', samr: 'AMR', sawb: 'AMR-WB',
    twos: 'PCM', sowt: 'PCM', lpcm: 'PCM', ipcm: 'PCM', ulaw: 'PCM', alaw: 'PCM', dtsc: 'DTS',
    'A_AAC': 'AAC', 'A_OPUS': 'Opus', 'A_VORBIS': 'Vorbis', 'A_FLAC': 'FLAC', 'A_MPEG/L3': 'MP3',
    'A_AC3': 'AC-3', 'A_EAC3': 'E-AC-3', 'A_DTS': 'DTS', 'A_TRUEHD': 'TrueHD', 'A_PCM/INT/LIT': 'PCM',
    vorbis: 'Vorbis', ac3: 'AC-3', dts: 'DTS', wmav2: 'WMA v2', wmapro: 'WMA Pro', wmav1: 'WMA v1',
    'MP3 ': 'MP3', 'AC-3': 'AC-3', 'A_MS/ACM': 'audio (ACM)', wavpack: 'WavPack', ape: 'APE'
  };
  /* codec name -> the codecs="" token the browser is asked about */
  var MIME = {
    'H.264': 'avc1.42E01E', 'H.265 (HEVC)': 'hvc1.1.6.L93.B0', 'AV1': 'av01.0.05M.08',
    'VP9': 'vp9', 'VP8': 'vp8', 'MPEG-4 Part 2': 'mp4v.20.9', 'Motion JPEG': 'mjpeg',
    'MPEG-2': 'mp2v', 'Theora': 'theora', 'Dolby Vision': 'dvh1.05.06',
    'AAC': 'mp4a.40.2', 'MP3': 'mp3', 'Opus': 'opus', 'Vorbis': 'vorbis', 'FLAC': 'flac',
    'ALAC (Apple Lossless)': 'alac', 'AC-3': 'ac-3', 'E-AC-3': 'ec-3', 'DTS': 'dtsc', 'PCM': '1'
  };
  var CONTAINER_MIME = {
    mp4: { video: 'video/mp4', audio: 'audio/mp4' },
    mov: { video: 'video/quicktime', audio: 'audio/mp4' },
    mkv: { video: 'video/x-matroska', audio: 'audio/x-matroska' },
    mka: { video: 'video/x-matroska', audio: 'audio/x-matroska' },
    webm: { video: 'video/webm', audio: 'audio/webm' },
    avi: { video: 'video/x-msvideo', audio: 'audio/x-ms-wmv' },
    wav: { video: 'video/wav', audio: 'audio/wav' },
    ogg: { video: 'video/ogg', audio: 'audio/ogg' },
    flac: { video: 'video/flac', audio: 'audio/flac' },
    asf: { video: 'video/x-ms-wmv', audio: 'audio/x-ms-wma' },
    aiff: { video: 'video/aiff', audio: 'audio/aiff' },
    amr: { video: 'video/amr', audio: 'audio/amr' },
    mp3: { video: 'video/mpeg', audio: 'audio/mpeg' },
    ac3: { video: 'video/ac3', audio: 'audio/ac3' },
    wv: { video: 'video/x-wavpack', audio: 'audio/x-wavpack' },
    ape: { video: 'video/x-ape', audio: 'audio/x-ape' },
    mid: { video: 'video/midi', audio: 'audio/midi' },
    dsd: { video: 'video/dsd', audio: 'audio/dsd' }
  };
  var CONTAINER_LABEL = {
    mp4: 'MP4', mov: 'MOV', mkv: 'MKV', mka: 'MKA', webm: 'WebM', avi: 'AVI', wav: 'WAV',
    ogg: 'OGG', flac: 'FLAC', asf: 'WMA', aiff: 'AIFF', amr: 'AMR', mp3: 'MP3',
    ac3: 'AC-3', wv: 'WavPack', ape: 'APE', mid: 'MIDI', dsd: 'DSD', unknown: 'ملف'
  };
  /* extensions we send to the audio player even though the site does not know them */
  var EXTRA_AUDIO = ['wma', 'ape', 'aiff', 'aif', 'aifc', 'amr', 'ac3', 'eac3', 'dts', 'wv', 'dsf',
    'dff', 'mid', 'midi', 'mka', 'm4b', 'oga', 'ogx', 'alac', 'caf', 'au', 'snd', 'ra'];

  function s4(u8, o) {
    return String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]);
  }
  function u32(u8, o) {
    return ((u8[o] << 24) | (u8[o + 1] << 16) | (u8[o + 2] << 8) | u8[o + 3]) >>> 0;
  }
  function startsWithAscii(u8, s) {
    if (!u8 || u8.length < s.length) return false;
    for (var i = 0; i < s.length; i++) if (u8[i] !== s.charCodeAt(i)) return false;
    return true;
  }
  function findAscii(u8, s) {
    var n = s.length, i, j;
    if (!u8 || u8.length < n) return -1;
    for (i = 0; i + n <= u8.length; i++) {
      for (j = 0; j < n; j++) if (u8[i + j] !== s.charCodeAt(j)) break;
      if (j === n) return i;
    }
    return -1;
  }
  function anyAscii(u8, list) {
    for (var i = 0; i < list.length; i++) if (findAscii(u8, list[i]) >= 0) return list[i];
    return null;
  }

  /* ---- MP4 / MOV box walk: pull the sample-entry fourccs out of stsd ---- */
  function walkBoxes(u8, start, end, out) {
    var off = start, guard = 0;
    while (off + 8 <= end && guard++ < 4096) {
      var size = u32(u8, off);
      var type = s4(u8, off + 4);
      var hdr = 8;
      if (size === 1) {
        var hi = u32(u8, off + 8), lo = u32(u8, off + 12);
        size = hi * 4294967296 + lo;
        hdr = 16;
      } else if (size === 0) {
        size = end - off;
      }
      if (size < hdr) break;
      var bstart = off + hdr, bend = off + size;
      if (bend > end) bend = end;
      if (type === 'moov' || type === 'trak' || type === 'mdia' || type === 'minf' || type === 'stbl' || type === 'udta') {
        walkBoxes(u8, bstart, bend, out);
      } else if (type === 'stsd') {
        var count = u32(u8, bstart + 4);
        var p = bstart + 8;
        for (var k = 0; k < count && p + 16 <= bend; k++) {
          var esize = u32(u8, p);
          var fmt = s4(u8, p + 4);
          if (fmt) out.entries.push(fmt);
          if (esize < 8) break;
          p += esize;
        }
      }
      off += size;
    }
  }

  function sniffMp4(head, tail) {
    var brands = head && head.length >= 12 ? s4(head, 8) : '';
    var entries = [];
    if (head) walkBoxes(head, 0, head.length, { entries: entries });
    if (!entries.length && tail) walkBoxes(tail, 0, tail.length, { entries: entries });
    var video = null, audio = null, i;
    for (i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (!video && VCODEC[e]) video = VCODEC[e];
      if (!audio && ACODEC[e]) audio = ACODEC[e];
    }
    var container = (brands === 'qt  ') ? 'mov' : 'mp4';
    return { container: container, videoCodec: video, audioCodec: audio, brands: brands, entries: entries };
  }

  function sniffMatroska(head) {
    var isWebm = findAscii(head, 'webm') >= 0;
    var v = anyAscii(head, ['V_MPEGH/ISO/HEVC', 'V_MPEG4/ISO/AVC', 'V_AV1', 'V_VP9', 'V_VP8',
      'V_MPEG4/ISO/ASP', 'V_MPEG2', 'V_THEORA', 'V_MS/VFW/FOURCC']);
    var a = anyAscii(head, ['A_AAC', 'A_OPUS', 'A_VORBIS', 'A_FLAC', 'A_MPEG/L3', 'A_AC3',
      'A_EAC3', 'A_DTS', 'A_TRUEHD', 'A_PCM/INT/LIT', 'A_MS/ACM']);
    return {
      container: isWebm ? 'webm' : (v ? 'mkv' : 'mka'),
      videoCodec: v ? (VCODEC[v] || v) : null,
      audioCodec: a ? (ACODEC[a] || a) : null
    };
  }

  function sniffAvi(head) {
    var v = anyAscii(head, ['XVID', 'DIVX', 'DX50', 'H264', 'avc1', 'MJPG', 'FMP4', 'MP43', 'MP42', 'IV50', 'VP80', 'VP90']);
    var a = anyAscii(head, ['MP3 ', 'AC-3', 'AAC ']);
    return { container: 'avi', videoCodec: v ? (VCODEC[v] || v) : null, audioCodec: a ? (ACODEC[a] || a) : null };
  }

  /* Pure: head/tail are Uint8Array (or null). Returns {container, videoCodec, audioCodec, kind, label}. */
  function sniffBytes(head, tail) {
    var info = { container: 'unknown', videoCodec: null, audioCodec: null };
    if (!head || head.length < 4) return finish(info);
    if (startsWithAscii(head, 'ftyp') || (head.length > 8 && s4(head, 4) === 'ftyp')) {
      info = sniffMp4(head, tail);
    } else if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
      info = sniffMatroska(head);
    } else if (startsWithAscii(head, 'RIFF') && head.length > 12 && s4(head, 8) === 'AVI ') {
      info = sniffAvi(head);
    } else if (startsWithAscii(head, 'RIFF') && head.length > 12 && s4(head, 8) === 'WAVE') {
      info = { container: 'wav', videoCodec: null, audioCodec: 'PCM' };
    } else if (startsWithAscii(head, 'OggS')) {
      var audioCodec = findAscii(head, 'OpusHead') >= 0 ? 'Opus'
        : (findAscii(head, 'vorbis') >= 0 ? 'Vorbis' : (findAscii(head, 'FLAC') >= 0 ? 'FLAC' : null));
      info = { container: 'ogg', videoCodec: findAscii(head, 'theora') >= 0 ? 'Theora' : null, audioCodec: audioCodec };
    } else if (startsWithAscii(head, 'fLaC')) {
      info = { container: 'flac', videoCodec: null, audioCodec: 'FLAC' };
    } else if (startsWithAscii(head, 'FORM') && (s4(head, 8) === 'AIFF' || s4(head, 8) === 'AIFC')) {
      info = { container: 'aiff', videoCodec: null, audioCodec: 'PCM' };
    } else if (startsWithAscii(head, '#!AMR')) {
      info = { container: 'amr', videoCodec: null, audioCodec: 'AMR' };
    } else if (startsWithAscii(head, 'wvpk')) {
      info = { container: 'wv', videoCodec: null, audioCodec: 'WavPack' };
    } else if (startsWithAscii(head, 'MAC ')) {
      info = { container: 'ape', videoCodec: null, audioCodec: 'APE' };
    } else if (startsWithAscii(head, 'MThd')) {
      info = { container: 'mid', videoCodec: null, audioCodec: 'MIDI' };
    } else if (startsWithAscii(head, 'caff')) {
      info = { container: 'mp4', videoCodec: null, audioCodec: 'AAC' };
    } else if (head[0] === 0x30 && head[1] === 0x26 && head[2] === 0xb2 && head[3] === 0x75) {
      info = { container: 'asf', videoCodec: null, audioCodec: 'WMA v2' };
    } else if (head[0] === 0x0b && head[1] === 0x77) {
      info = { container: 'ac3', videoCodec: null, audioCodec: 'AC-3' };
    } else if (startsWithAscii(head, 'DSD ')) {
      info = { container: 'dsd', videoCodec: null, audioCodec: 'DSD' };
    } else if (startsWithAscii(head, 'ID3') || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) {
      info = { container: 'mp3', videoCodec: null, audioCodec: 'MP3' };
    }
    return finish(info);
  }

  function finish(info) {
    info.label = CONTAINER_LABEL[info.container] || CONTAINER_LABEL.unknown;
    info.kind = info.videoCodec ? 'video' : (info.audioCodec ? 'audio' : 'unknown');
    return info;
  }

  /* ---- what this browser can actually decode ---- */
  function canPlay(mime) {
    try {
      if (typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported && MediaSource.isTypeSupported(mime)) return true;
    } catch (e) {}
    try {
      var el = document.createElement(mime.indexOf('audio/') === 0 ? 'audio' : 'video');
      var r = el.canPlayType(mime);
      return r === 'probably' || r === 'maybe';
    } catch (e) { return false; }
  }
  function canPlayAny(list) {
    for (var i = 0; i < list.length; i++) if (canPlay(list[i])) return true;
    return false;
  }

  /* only these containers need the codecs="" token to answer honestly */
  var NEEDS_CODECS = { mp4: 1, mov: 1, mkv: 1, mka: 1, webm: 1 };
  function mimePair(container, kind, codec) {
    var c = CONTAINER_MIME[container] || CONTAINER_MIME.mp4;
    var base = c[kind] || c.video;
    var tok = MIME[codec];
    var withCodecs = (tok && NEEDS_CODECS[container]) ? base + '; codecs="' + tok + '"' : base;
    return { base: base, codec: withCodecs };
  }

  /* Returns {container, containerOk, video, videoOk, audio, audioOk, kind, label} */
  function assess(info) {
    var out = {
      container: info.container, label: info.label, kind: info.kind,
      video: info.videoCodec, audio: info.audioCodec,
      containerOk: false, videoOk: false, audioOk: false
    };
    if (!CONTAINER_MIME[info.container]) return out;
    if (info.kind === 'video') {
      var v = mimePair(info.container, 'video', info.videoCodec);
      out.containerOk = canPlay(v.base);
      out.videoOk = canPlay(v.codec);
      out.audioOk = info.audioCodec ? canPlay(mimePair(info.container, 'audio', info.audioCodec).codec) : false;
    } else if (info.kind === 'audio') {
      var a = mimePair(info.container, 'audio', info.audioCodec);
      out.containerOk = canPlay(a.base);
      out.audioOk = canPlay(a.codec);
      out.videoOk = true;
    }
    return out;
  }

  /* ---- read the file's own bytes over the signed URL ---- */
  function range(url, from, to) {
    return fetch(url, { headers: { Range: 'bytes=' + from + '-' + to } }).then(function (r) {
      if (!r.ok && r.status !== 206) return null;
      return r.arrayBuffer();
    }).then(function (b) {
      return b ? new Uint8Array(b) : null;
    }).catch(function () { return null; });
  }

  function probe(url, size) {
    var headEnd = Math.min(size ? size - 1 : 262143, 524287);
    var jobs = [range(url, 0, headEnd)];
    if (size && size > headEnd + 1) jobs.push(range(url, Math.max(0, size - 524288), size - 1));
    return Promise.all(jobs).then(function (parts) {
      var info = sniffBytes(parts[0], parts[1] || null);
      var a = assess(info);
      a.size = size || 0;
      return a;
    }).catch(function () { return null; });
  }

  function fmtLine(a) {
    if (!a) return '';
    var bits = [a.label];
    if (a.video) bits.push(a.video);
    if (a.audio) bits.push(a.audio);
    return bits.join(' · ');
  }

  /* ---- the card that replaces a black rectangle or a dead player ---- */
  function card(a, opts) {
    var wrap = document.createElement('div');
    wrap.className = 'kz-card';
    wrap.setAttribute('dir', 'rtl');
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:12px;padding:28px 20px;text-align:center';
    var ic = document.createElement('div');
    ic.textContent = opts.icon || '🎬';
    ic.style.cssText = 'font-size:44px;line-height:1';
    var t = document.createElement('div');
    t.textContent = opts.title;
    t.style.cssText = 'font-weight:700;font-size:16px';
    var f = document.createElement('div');
    f.textContent = fmtLine(a);
    f.style.cssText = 'font-size:12.5px;color:#8ea0bf;direction:ltr';
    var m = document.createElement('div');
    m.textContent = opts.message;
    m.style.cssText = 'font-size:13.5px;color:#b9c6de;max-width:470px;line-height:1.7';
    wrap.appendChild(ic);
    wrap.appendChild(t);
    wrap.appendChild(f);
    wrap.appendChild(m);
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:4px';
    if (opts.extraLabel) {
      var b2 = document.createElement('button');
      b2.type = 'button';
      b2.textContent = opts.extraLabel;
      b2.style.cssText = 'font:inherit;font-size:13px;padding:9px 16px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#e8eefc;cursor:pointer';
      b2.onclick = opts.extraAction;
      row.appendChild(b2);
    }
    var b1 = document.createElement('button');
    b1.type = 'button';
    b1.textContent = 'حمّل الملف';
    b1.style.cssText = 'font:inherit;font-size:13px;padding:9px 18px;border-radius:10px;border:0;background:linear-gradient(135deg,#22d3ee,#6366f1);color:#06101f;font-weight:700;cursor:pointer';
    b1.onclick = function () {
      var dl = document.getElementById('vdownload');
      if (dl) dl.click();
    };
    row.appendChild(b1);
    wrap.appendChild(row);
    return wrap;
  }

  function caption(text) {
    var d = document.createElement('div');
    d.textContent = text;
    d.style.cssText = 'font-size:11.5px;color:#7f90ae;direction:ltr;text-align:center;margin-top:8px';
    return d;
  }

  function audioOnly(a, url) {
    var box = document.createElement('div');
    box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:10px;width:100%';
    var au = document.createElement('audio');
    au.controls = true;
    au.autoplay = true;
    au.preload = 'auto';
    au.src = url;
    au.style.cssText = 'width:min(520px,90%)';
    box.appendChild(au);
    var n = document.createElement('div');
    n.textContent = 'الصوت شغال، الصورة مش قادرة تتعرض';
    n.style.cssText = 'font-size:12.5px;color:#8ea0bf';
    box.appendChild(n);
    return box;
  }

  var api = {
    sniffBytes: sniffBytes,
    assess: assess,
    probe: probe,
    canPlay: canPlay,
    format: fmtLine,
    labels: { container: CONTAINER_LABEL, video: VCODEC, audio: ACODEC }
  };
  root.KhaznaMedia = api;

  /* ================= site integration ================= */
  if (typeof document === 'undefined' || !root.document) return;

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function extOf(name) {
    var n = String(name || '');
    var i = n.lastIndexOf('.');
    return i < 0 ? '' : n.slice(i + 1).toLowerCase();
  }

  ready(function () {
    /* 1. let the audio player take formats the site does not know about */
    if (typeof root.kindOf === 'function' && !root.kindOf.__kzWrapped) {
      var origKind = root.kindOf;
      var wrappedKind = function (f) {
        var k = origKind.apply(this, arguments);
        if (k === 'other' && EXTRA_AUDIO.indexOf(extOf(f && f.name)) >= 0) return 'audio';
        return k;
      };
      wrappedKind.__kzWrapped = true;
      root.kindOf = wrappedKind;
    }

    /* 2. wrap preview: know what the file is before trusting the player with it */
    if (typeof root.preview !== 'function' || root.preview.__kzWrapped) return;
    var origPreview = root.preview;

    var wrapped = async function (f) {
      var res = origPreview.apply(this, arguments);
      try { await res; } catch (e) {}
      try { await decorate(f); } catch (e) {}
      return res;
    };
    wrapped.__kzWrapped = true;
    root.preview = wrapped;
  });

  async function decorate(f) {
    var body = document.getElementById('vbody');
    if (!body || !f || !f.path) return;
    var k = (typeof root.kindOf === 'function') ? root.kindOf(f) : '';
    if (k !== 'audio' && k !== 'video') return;
    var url = null;
    try {
      if (typeof root.signedFor === 'function') url = await root.signedFor(f.path, 3600);
    } catch (e) {}
    if (!url) return;
    var a = await probe(url, f.size || 0);
    if (!a || a.kind === 'unknown') return;

    var media = body.querySelector('video, audio');
    var line = fmtLine(a);

    if (a.kind === 'audio' && !a.audioOk) {
      body.innerHTML = '';
      body.appendChild(card(a, {
        icon: '🎵',
        title: 'مشغل الموسيقى مش بيعرف يشغّل الملف ده',
        message: 'الملف ده ' + (a.audio || a.label) + ' ومتصفحك مش بيشغّله. نزّله وشغّله في مشغّل الموسيقى اللي على جهازك.'
      }));
      return;
    }

    if (a.kind === 'video' && (!a.containerOk || !a.videoOk)) {
      var pictureOnly = a.containerOk && !a.videoOk && a.audioOk;
      if (pictureOnly) {
        body.innerHTML = '';
        body.appendChild(card(a, {
          icon: '🎬',
          title: 'الصورة مش بتتعرض',
          message: 'الفيديو ده متسجل بصيغة ' + a.video + '، والمتصفح بيشغّل الصوت بس ومش قادر يعرض الصورة. ' +
            'تقدر تسمعه هنا، أو تنزّل الملف وتشغّله في مشغّل الفيديو بتاعك.',
          extraLabel: 'شغّل الصوت بس',
          extraAction: function () {
            body.innerHTML = '';
            body.appendChild(audioOnly(a, url));
            body.appendChild(caption(line));
          }
        }));
      } else {
        body.innerHTML = '';
        body.appendChild(card(a, {
          icon: '🎬',
          title: 'المتصفح مش بيفتح الصيغة دي',
          message: 'الملف ده ' + line + '، والمتصفح مش بيعرف يفتحه. نزّله وشغّله في مشغّل الفيديو اللي على جهازك.'
        }));
      }
      return;
    }

    /* playable: keep the player, add the real format, and watch for a silent black picture */
    if (media) {
      body.appendChild(caption(line));
      if (media.tagName === 'VIDEO') watchPicture(media, a, url, body);
    } else if (a.kind === 'audio') {
      var au = document.createElement('audio');
      au.controls = true;
      au.preload = 'auto';
      au.src = url;
      body.innerHTML = '';
      body.appendChild(au);
      body.appendChild(caption(line));
    }
  }

  function watchPicture(v, a, url, body) {
    var done = false;
    function fail() {
      if (done || !v.isConnected) return;
      done = true;
      body.innerHTML = '';
      body.appendChild(card(a, {
        icon: '🎬',
        title: 'الصورة مش بتتعرض',
        message: 'الصوت شغال بس الصورة مش ظاهرة، يعني المتصفح مش قادر يفك صيغة الفيديو دي (' + (a.video || 'غير معروفة') + '). ' +
          'نزّل الملف وشغّله في مشغّل الفيديو بتاعك.',
        extraLabel: 'شغّل الصوت بس',
        extraAction: function () {
          body.innerHTML = '';
          body.appendChild(audioOnly(a, url));
          body.appendChild(caption(fmtLine(a)));
        }
      }));
    }
    v.addEventListener('error', fail);
    var ticks = 0;
    var timer = setInterval(function () {
      ticks++;
      if (!v.isConnected || done) { clearInterval(timer); return; }
      if (!v.paused && v.currentTime > 0.35 && v.videoWidth === 0) { clearInterval(timer); fail(); return; }
      if (ticks > 24) clearInterval(timer);
    }, 500);
  }
})(typeof window !== 'undefined' ? window : globalThis);
