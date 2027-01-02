const { app, BrowserWindow, shell, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

function createWindow() {
  const appHtml = path.join(app.getAppPath(), 'dist', 'app.html');
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0b1726',
    title: app.getName(),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank') {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 1100, height: 800, autoHideMenuBar: true, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true } } };
    }
    if (url.startsWith('https://') || url.startsWith('http://')) shell.openExternal(url);
    return { action: 'deny' };
  });

  // Always open the packaged React app, not the public download page.
  if (!fs.existsSync(appHtml)) {
    dialog.showErrorBox('تعذر تشغيل السمعو', 'ملفات البرنامج غير مكتملة. أعد تثبيت أحدث نسخة من الموقع الرسمي.');
    app.quit();
    return;
  }

  win.loadFile(appHtml).catch((error) => {
    dialog.showErrorBox('تعذر تشغيل السمعو', 'حدث خطأ أثناء فتح البرنامج: ' + (error?.message || String(error)));
    app.quit();
  });
}

app.whenReady().then(() => {
  const editionId = app.getName().includes('العادية') ? 'standard' : 'royal';
  app.setAppUserModelId(`com.alsamou.accounting.${editionId}`);
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
