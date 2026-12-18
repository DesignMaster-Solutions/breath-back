// Electron main: one sandboxed window, camera-only permission for the bundled page.
const path = require('path');
const { app, BrowserWindow, session } = require('electron');
const { bindSmartSpectraIpc } = require('@smartspectra/node-sdk/main');

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => {
    const media = details?.mediaTypes ?? [];
    cb(permission === 'media' && media.length === 1 && media[0] === 'video' && (details.requestingUrl ?? '').startsWith('file://'));
  });
  const win = new BrowserWindow({
    width: 1000, height: 720, backgroundColor: '#0f1412', title: 'Breath Back',
    webPreferences: { preload: require.resolve('@smartspectra/node-sdk/preload'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  bindSmartSpectraIpc(win);
  let stopped = false;
  win.on('close', (e) => {
    if (stopped) return;
    e.preventDefault();
    win.webContents.executeJavaScript('window.__bbStop?.()').catch(() => {}).finally(() => { stopped = true; win.close(); });
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // Key stays out of the repo: read from the shell env and handed to the page only.
  win.loadFile(path.join(__dirname, 'index.html'), { query: { k: process.env.SMARTSPECTRA_API_KEY ?? '' } });
});
// shortcut: the SDK's destroy() finishes native teardown on a worker thread after it resolves, and quitting
// mid-drain aborts in koffi; 2 s covered it in app/e2e.cjs. Swap for an SDK teardown promise if Presage exposes one.
app.on('window-all-closed', () => setTimeout(() => app.quit(), 2000));
