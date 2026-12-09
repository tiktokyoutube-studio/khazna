/* Local converter: turns a file the player cannot decode into H.264/AAC on this machine.
   Nothing leaves the device, so nothing counts against the account quota. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { spawn } = require('child_process');

const CAP_BYTES = 2 * 1024 * 1024 * 1024; // keep converted copies under 2 GB, oldest out first

let ffmpegPath = null;
let cacheDir = null;
let encoders = null;       // ['h264_qsv','h264_nvenc','h264_amf'] that this build+machine can use
let server = null;
let serverPort = 0;
let serverToken = null;

function setPaths(opts) {
  ffmpegPath = opts.ffmpeg;
  cacheDir = opts.cacheDir;
  fs.mkdirSync(cacheDir, { recursive: true });
}

/* ---------- which encoders exist in this build ---------- */
function listEncoders() {
  return new Promise((resolve) => {
    const p = spawn(ffmpegPath, ['-hide_banner', '-encoders'], { windowsHide: true });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('error', () => resolve([]));
    p.on('close', () => {
      const found = [];
      ['h264_qsv', 'h264_nvenc', 'h264_amf'].forEach((e) => {
        if (new RegExp('^\\s*V[.\\w]*\\s+' + e + '\\s', 'm').test(out)) found.push(e);
      });
      resolve(found);
    });
  });
}

async function ready() {
  if (encoders) return encoders;
  encoders = await listEncoders();
  return encoders;
}

/* ---------- local http server so the page can play the converted copy ---------- */
function startServer() {
  if (server) return Promise.resolve(serverPort);
  serverToken = crypto.randomBytes(9).toString('hex');
  server = http.createServer((req, res) => {
    const m = /^\/([0-9a-f]+)\/([\w.-]+)$/.exec(req.url || '');
    if (!m || m[1] !== serverToken) { res.writeHead(403); res.end(); return; }
    const file = path.join(cacheDir, path.basename(m[2]));
    let st;
    try { st = fs.statSync(file); } catch (e) { res.writeHead(404); res.end(); return; }
    const total = st.size;
    const range = req.headers.range;
    if (range) {
      const mm = /bytes=(\d*)-(\d*)/.exec(range) || [];
      const start = mm[1] ? parseInt(mm[1], 10) : 0;
      const end = mm[2] ? parseInt(mm[2], 10) : total - 1;
      res.writeHead(206, {
        'Content-Type': 'video/mp4',
        'Accept-Ranges': 'bytes',
        'Content-Range': 'bytes ' + start + '-' + end + '/' + total,
        'Content-Length': end - start + 1
      });
      fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': total });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      serverPort = server.address().port;
      resolve(serverPort);
    });
  });
}

function playUrl(name) {
  return 'http://127.0.0.1:' + serverPort + '/' + serverToken + '/' + encodeURIComponent(path.basename(name));
}

/* ---------- cache bookkeeping ---------- */
function keyFor(f) {
  const raw = String(f.name || '') + '|' + String(f.size || 0) + '|' + String(f.path || '') + '|v1';
  return crypto.createHash('sha1').update(raw).digest('hex').slice(0, 20);
}

function cacheFiles() {
  try {
    return fs.readdirSync(cacheDir).filter((n) => n.endsWith('.mp4')).map((n) => {
      const p = path.join(cacheDir, n);
      let st = null;
      try { st = fs.statSync(p); } catch (e) {}
      return st ? { name: n, path: p, size: st.size, mtime: st.mtimeMs } : null;
    }).filter(Boolean);
  } catch (e) { return []; }
}

function cacheInfo() {
  const files = cacheFiles();
  return { count: files.length, bytes: files.reduce((a, b) => a + b.size, 0), cap: CAP_BYTES };
}

function enforceCap() {
  let files = cacheFiles().sort((a, b) => a.mtime - b.mtime);
  let total = files.reduce((a, b) => a + b.size, 0);
  for (const f of files) {
    if (total <= CAP_BYTES) break;
    try { fs.unlinkSync(f.path); total -= f.size; } catch (e) {}
  }
}

function clearCache() {
  cacheFiles().forEach((f) => { try { fs.unlinkSync(f.path); } catch (e) {} });
  return cacheInfo();
}

/* ---------- download the source ---------- */
function download(url, dest, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const go = (u, hops) => {
      if (hops > 6) return reject(new Error('too many redirects'));
      const mod = u.indexOf('https:') === 0 ? https : http;
      const req = mod.get(u, { headers: { 'User-Agent': 'KhaznaDesktop' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return go(new URL(res.headers.location, u).toString(), hops + 1);
        }
        if (res.statusCode !== 200) { res.resume(); return reject(new Error('http ' + res.statusCode)); }
        const total = parseInt(res.headers['content-length'] || '0', 10);
        let got = 0;
        const out = fs.createWriteStream(dest);
        res.on('data', (d) => { got += d.length; if (onProgress) onProgress(got, total); });
        res.on('error', reject);
        out.on('error', reject);
        out.on('finish', () => resolve({ bytes: got }));
        res.pipe(out);
      });
      req.on('error', reject);
      if (signal) signal.onAbort = () => { try { req.destroy(new Error('cancelled')); } catch (e) {} };
    };
    go(url, 0);
  });
}

/* ---------- ffmpeg ---------- */
const ENC_OPTS = {
  h264_qsv: ['-global_quality', '23', '-look_ahead', '0'],
  h264_nvenc: ['-rc', 'vbr', '-cq', '23', '-b:v', '0'],
  h264_amf: ['-rc', 'cqp', '-qp_i', '23', '-qp_p', '23', '-quality', 'speed'],
  libx264: ['-preset', 'veryfast', '-crf', '23']
};

function runFfmpeg(args, onProgress, state) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, args, { windowsHide: true });
    state.child = p;
    let err = '';
    let duration = 0;
    p.stdout.on('data', (d) => {
      const s = d.toString();
      const m = /out_time_ms=(\d+)/.exec(s);
      if (m && duration > 0) onProgress(Math.min(0.99, (parseInt(m[1], 10) / 1e6) / duration));
    });
    p.stderr.on('data', (d) => {
      const s = d.toString();
      err += s;
      if (!duration) {
        const dm = /Duration: (\d+):(\d+):(\d+\.\d+)/.exec(s);
        if (dm) duration = (+dm[1]) * 3600 + (+dm[2]) * 60 + parseFloat(dm[3]);
      }
      if (err.length > 60000) err = err.slice(-30000);
    });
    p.on('error', reject);
    p.on('close', (code) => {
      state.child = null;
      if (state.cancelled) return reject(Object.assign(new Error('cancelled'), { cancelled: true }));
      if (code === 0) return resolve(true);
      reject(Object.assign(new Error('ffmpeg exit ' + code), { tail: err.slice(-600) }));
    });
  });
}

async function convertFile(opts, onProgress, state) {
  const { url, name, kind } = opts;
  await startServer();
  await ready();
  const key = keyFor(opts);
  const outName = key + '.mp4';
  const outPath = path.join(cacheDir, outName);

  if (fs.existsSync(outPath)) {
    onProgress(1, { cached: true });
    return { ok: true, url: playUrl(outName), cached: true, encoder: 'cache' };
  }

  const inPath = path.join(os.tmpdir(), 'kz-in-' + crypto.randomBytes(6).toString('hex') + (path.extname(name || '') || '.bin'));
  try {
    onProgress(0.02, { stage: 'download' });
    await download(url, inPath, (got, total) => {
      const frac = total ? got / total : 0.1;
      onProgress(0.02 + frac * 0.38, { stage: 'download', got, total });
    }, state);

    const attempts = (kind === 'audio' ? ['aac'] : encoders.concat(['libx264']));
    let lastErr = null;
    for (const enc of attempts) {
      const args = ['-hide_banner', '-y', '-i', inPath];
      if (kind === 'audio') {
        args.push('-vn', '-c:a', 'aac', '-b:a', '160k');
      } else {
        args.push('-c:v', enc, ...(ENC_OPTS[enc] || []), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k');
      }
      args.push('-movflags', '+faststart', '-progress', 'pipe:1', '-nostats', outPath);
      try {
        await runFfmpeg(args, (p) => onProgress(0.4 + p * 0.58, { stage: 'encode', encoder: enc }), state);
        enforceCap();
        onProgress(1, { stage: 'done', encoder: enc });
        return { ok: true, url: playUrl(outName), encoder: enc, bytes: fs.existsSync(outPath) ? fs.statSync(outPath).size : 0 };
      } catch (e) {
        if (e.cancelled) throw e;
        lastErr = e;
        try { if (fs.existsSync(outPath)) fs.unlinkSync(outPath); } catch (x) {}
      }
    }
    throw lastErr || new Error('convert failed');
  } finally {
    try { if (fs.existsSync(inPath)) fs.unlinkSync(inPath); } catch (e) {}
  }
}

module.exports = { setPaths, ready, convertFile, cacheInfo, clearCache, startServer, playUrl, keyFor, CAP_BYTES };
