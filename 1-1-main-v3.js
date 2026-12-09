const { app, BrowserWindow, Menu, Notification, session, shell, dialog, ipcMain } = require('electron');
const conv = require('./convert.js');
const path = require('path');
const fs = require('fs');

const SITE = 'https://tiktokyoutube-studio.github.io/khazna/';
const SITE_ORIGIN = 'https://tiktokyoutube-studio.github.io';
const PARTITION = 'persist:khazna';
const FFMPEG = process.env.KHAZNA_FFMPEG || path.join(__dirname, 'assets', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');

const stateFile = () => path.join(app.getPath('userData'), 'window.json');

function readState() {
  try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (e) { return {}; }
}

function saveState(win) {
  try {
    const b = win.getNormalBounds();
    fs.writeFileSync(stateFile(), JSON.stringify({ x: b.x, y: b.y, width: b.width, height: b.height, maximized: win.isMaximized() }));
  } catch (e) {}
}

function injectScript() {
  try {
    return fs.readFileSync(path.join(__dirname, 'assets', 'inject.js'), 'utf8');
  } catch (e) {
    return '';
  }
}

function createWindow() {
  const st = readState();
  const win = new BrowserWindow({
    width: st.width || 1200,
    height: st.height || 820,
    x: st.x,
    y: st.y,
    minWidth: 900,
    minHeight: 600,
    title: 'خزنة',
    backgroundColor: '#0b1220',
    autoHideMenuBar: true,
    show: false,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      partition: PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  Menu.setApplicationMenu(null);
  if (st.maximized) win.maximize();

  win.once('ready-to-show', () => win.show());

  const run = () => {
    const js = injectScript();
    if (js) win.webContents.executeJavaScript(js, true).catch(() => {});
  };

  win.webContents.on('did-finish-load', run);
  win.webContents.on('did-navigate-in-page', run);

  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return;
    const html = '<html dir="rtl"><head><meta charset="utf-8"><style>' +
      'html,body{height:100%;margin:0;background:#0b1220;color:#e8eefc;font-family:Segoe UI,Tahoma,sans-serif;display:grid;place-items:center}' +
      '.c{text-align:center}.t{font-size:22px;font-weight:700;margin-bottom:8px}.s{color:#8ea0bf;margin-bottom:18px}' +
      'button{font:inherit;padding:11px 22px;border:0;border-radius:11px;background:linear-gradient(135deg,#22d3ee,#6366f1);color:#06101f;font-weight:700;cursor:pointer}' +
      '</style></head><body><div class="c"><div class="t">مش قادر أوصل للسيرفر</div>' +
      '<div class="s">اتأكد من النت وجرّب تاني.</div>' +
      '<button onclick="location.href=\'' + SITE + '\'">جرّب تاني</button></div></body></html>';
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    // Storage links are the site's own download button: run the download here so it
    // goes through the native save dialog, and never bounce it to the system browser.
    if (url.indexOf('/storage/v1/object/') !== -1 || url.indexOf('token=') !== -1) {
      try { win.webContents.downloadURL(url); return { action: 'deny' }; } catch (e) {}
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(SITE_ORIGIN)) {
      e.preventDefault();
      shell.openExternal(url);
    }
  });

  win.on('close', () => saveState(win));
  win.loadURL(SITE);

  // Test hooks: inert unless the env vars are set (used to prove the build runs).
  if (process.env.KHAZNA_JS) {
    win.webContents.on('did-finish-load', () => {
      try {
        const code = fs.readFileSync(process.env.KHAZNA_JS, 'utf8');
        win.webContents.executeJavaScript(code, true).catch(() => {});
      } catch (e) {}
    });
  }
  if (process.env.KHAZNA_SHOT) {
    setTimeout(async () => {
      try {
        const img = await win.webContents.capturePage();
        fs.writeFileSync(process.env.KHAZNA_SHOT_OUT || '/tmp/shot.png', img.toPNG());
      } catch (e) {}
      app.exit(0);
    }, parseInt(process.env.KHAZNA_SHOT, 10) || 8000);
  }
  return win;
}

function downloads(ses) {
  ses.on('will-download', (event, item, wc) => {
    const dir = app.getPath('downloads');
    const name = item.getFilename() || 'khazna-file';
    const ext = path.extname(name);
    const base = path.basename(name, ext);
    let target = path.join(dir, name);
    let i = 1;
    while (fs.existsSync(target)) target = path.join(dir, base + ' (' + (i++) + ')' + ext);
    // Ask where to save, then let the download run to that exact path.
    item.pause();
    const owner = wc && !wc.isDestroyed() ? BrowserWindow.fromWebContents(wc) : BrowserWindow.getAllWindows()[0];
    const opts = {
      title: 'احفظ الملف فين؟',
      buttonLabel: 'احفظ',
      defaultPath: target,
      properties: ['createDirectory', 'showOverwriteConfirmation']
    };
    const finish = (filePath) => {
      if (!filePath) { item.cancel(); return; }
      try { item.setSavePath(filePath); } catch (e) { item.cancel(); return; }
      item.resume();
    };
    if (owner) dialog.showSaveDialog(owner, opts).then(r => finish(r.canceled ? null : r.filePath)).catch(() => finish(target));
    else dialog.showSaveDialog(opts).then(r => finish(r.canceled ? null : r.filePath)).catch(() => finish(target));
    item.once('done', (e, state) => {
      if (state !== 'completed') return;
      try {
        if (Notification.isSupported()) {
          const n = new Notification({ title: 'خزنة', body: 'اتحفظ في التنزيلات: ' + path.basename(target) });
          n.on('click', () => shell.showItemInFolder(target));
          n.show();
        }
      } catch (err) {}
    });
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });

  app.whenReady().then(() => {
    downloads(session.fromPartition(PARTITION));
    conv.setPaths({ ffmpeg: FFMPEG, cacheDir: path.join(app.getPath('userData'), 'converted') });
    conv.startServer().catch(() => {});
    const jobs = new Map();
    ipcMain.handle('kz:convert', async (e, opts) => {
      const id = String((opts && opts.id) || Date.now());
      const state = { cancelled: false, child: null };
      jobs.set(id, state);
      const sender = e.sender;
      const send = (p, info) => { try { if (!sender.isDestroyed()) sender.send('kz:progress', { id, p, info }); } catch (err) {} };
      try {
        return await conv.convertFile(opts, send, state);
      } catch (err) {
        return { ok: false, cancelled: !!err.cancelled, error: String((err && err.message) || err) };
      } finally {
        jobs.delete(id);
      }
    });
    ipcMain.on('kz:cancel', (e, id) => {
      const st = jobs.get(String(id));
      if (!st) return;
      st.cancelled = true;
      try { if (st.child) st.child.kill(); } catch (err) {}
    });
    ipcMain.handle('kz:cache', () => conv.cacheInfo());
    ipcMain.handle('kz:clear', () => conv.clearCache());
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => app.quit());
}
