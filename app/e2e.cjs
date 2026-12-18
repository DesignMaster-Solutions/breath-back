// End-to-end check: runs the real app against a fake camera fed from a clip (no webcam),
// presses consent, starts one rest after the baseline, prints status lines and saves a screenshot.
// Usage: SMARTSPECTRA_API_KEY=... electron app/e2e.cjs <clip.y4m> <out.png> [seconds]
const { app, BrowserWindow } = require('electron');
const [clip, out, secs = '150'] = process.argv.slice(-3);
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
app.commandLine.appendSwitch('use-file-for-fake-video-capture', clip);
require('./main.cjs');
app.on('browser-window-created', (_e, win) => win.webContents.once('did-finish-load', async () => {
  const js = (s) => win.webContents.executeJavaScript(s);
  await js(`document.getElementById('consent').click()`);
  let last = '', rested = false;
  const tick = setInterval(async () => {
    const s = await js(`[...['rpm','status','hint']].map(i=>document.getElementById(i).textContent).join(' | ')`);
    if (s !== last) console.log(`${Math.round(process.uptime())}s ${(last = s)}`);
    if (!rested && await js(`!document.getElementById('rest').hidden`)) { rested = true; await js(`document.getElementById('rest').click()`); console.log('rest started'); }
  }, 1000);
  setTimeout(async () => {
    clearInterval(tick);
    require('fs').writeFileSync(out, (await win.webContents.capturePage()).toPNG());
    console.log('log:', await js(`localStorage.getItem('breath-back-rests')`));
    // main.cjs quits 2 s after the last window closes; report the result as the exit code at that point.
    app.once('will-quit', (e) => { e.preventDefault(); app.exit(rested ? 0 : 1); });
    win.close();
  }, Number(secs) * 1000);
}));
