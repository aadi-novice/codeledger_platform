const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const { spawn, execSync } = require('child_process');
const http = require('http');

let mainWindow;
let backendProcess;
let splashWindow;

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 400,
    height: 300,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const splashHTML = `data:text/html;charset=utf-8,
    <html>
    <body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;
      background:linear-gradient(135deg,%231a1a2e,%2316213e,%230f3460);
      border-radius:16px;font-family:system-ui,sans-serif;color:white;flex-direction:column;
      -webkit-app-region:drag;user-select:none;">
      <div style="font-size:48px;margin-bottom:10px;">📒</div>
      <div style="font-size:28px;font-weight:700;letter-spacing:1px;">CodeLedger</div>
      <div style="font-size:14px;opacity:0.7;margin-top:12px;">Starting up...</div>
      <div style="margin-top:20px;width:200px;height:3px;background:rgba(255,255,255,0.15);border-radius:3px;overflow:hidden;">
        <div style="width:40%;height:100%;background:linear-gradient(90deg,%234facfe,%2300f2fe);border-radius:3px;animation:loading 1.5s infinite ease-in-out;"></div>
      </div>
      <style>@keyframes loading{0%{transform:translateX(-100%)}100%{transform:translateX(350%)}}</style>
    </body></html>`;
  
  splashWindow.loadURL(splashHTML);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'hiddenInset',
    frame: process.platform !== 'darwin',
    icon: path.join(__dirname, '../public/icon.png'),
    show: false,
  });

  // Load the app
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    if (splashWindow) {
      splashWindow.destroy();
      splashWindow = null;
    }
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Handle external links
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

function waitForBackend(maxRetries = 30, interval = 500) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const check = () => {
      attempts++;
      const req = http.get('http://127.0.0.1:8000/health', (res) => {
        if (res.statusCode === 200) {
          resolve();
        } else if (attempts < maxRetries) {
          setTimeout(check, interval);
        } else {
          reject(new Error('Backend health check failed'));
        }
      });
      req.on('error', () => {
        if (attempts < maxRetries) {
          setTimeout(check, interval);
        } else {
          reject(new Error('Backend did not start in time'));
        }
      });
      req.end();
    };
    check();
  });
}

function startBackend() {
  if (isDev) {
    // Dev mode: use Python directly
    const backendPath = path.join(__dirname, '../../backend');
    const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
    
    console.log(`[DEV] Starting backend from: ${backendPath}`);
    
    backendProcess = spawn(pythonCmd, ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '8000'], {
      cwd: backendPath,
      env: { ...process.env, PYTHONUNBUFFERED: '1' },
      shell: true,
    });
  } else {
    // Production mode: use bundled backend.exe
    const backendExe = path.join(process.resourcesPath, 'backend', 'backend.exe');
    const backendDir = path.join(process.resourcesPath, 'backend');
    
    console.log(`[PROD] Starting backend from: ${backendExe}`);

    backendProcess = spawn(backendExe, [], {
      cwd: backendDir,
      env: { ...process.env, PYTHONUNBUFFERED: '1' },
      // Hide the console window on Windows
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  }

  backendProcess.stdout.on('data', (data) => {
    console.log(`Backend: ${data}`);
  });

  backendProcess.stderr.on('data', (data) => {
    console.error(`Backend Error: ${data}`);
  });

  backendProcess.on('error', (error) => {
    console.error(`Failed to start backend: ${error.message}`);
  });

  backendProcess.on('close', (code) => {
    console.log(`Backend process exited with code ${code}`);
  });
}

function stopBackend() {
  if (backendProcess) {
    console.log('Stopping backend...');
    if (process.platform === 'win32') {
      try {
        execSync(`taskkill /pid ${backendProcess.pid} /f /t`, { windowsHide: true });
      } catch (e) {
        // Process may already be dead
      }
    } else {
      backendProcess.kill('SIGTERM');
    }
    backendProcess = null;
  }
}

// App lifecycle
app.whenReady().then(async () => {
  createSplashWindow();
  startBackend();
  
  // Wait for backend to actually be ready instead of a fixed timeout
  try {
    await waitForBackend();
    console.log('Backend is ready!');
  } catch (err) {
    console.error('Backend startup timeout:', err.message);
  }
  
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  stopBackend();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopBackend();
});

// IPC handlers
ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});

ipcMain.handle('open-external', (event, url) => {
  shell.openExternal(url);
});

ipcMain.handle('is-online', () => {
  return require('dns').promises.lookup('github.com')
    .then(() => true)
    .catch(() => false);
});
