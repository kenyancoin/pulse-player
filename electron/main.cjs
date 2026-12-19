const { app, BrowserWindow, ipcMain, dialog, net, session, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const AUDIO_EXT = new Set(['.mp3', '.flac', '.wav', '.ogg', '.m4a', '.aac', '.opus', '.wma']);
const VIDEO_EXT = new Set(['.mp4', '.webm', '.mkv', '.mov', '.avi', '.m4v']);

const MIME_MAP = {
  '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.wav': 'audio/wav',
  '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac',
  '.opus': 'audio/opus', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mkv': 'video/x-matroska', '.mov': 'video/quicktime', '.m4v': 'video/mp4',
};

const ALLOWED_API_HOSTS = new Set([
  'api.deezer.com',
  'itunes.apple.com',
  'api.audius.co',
  'archive.org',
]);

let mediaPort = 0;

function startMediaServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url, `http://127.0.0.1:${mediaPort}`);
        const filePath = reqUrl.searchParams.get('path');
        if (!filePath || !fs.existsSync(filePath)) {
          res.writeHead(404);
          return res.end('Not found');
        }
        const stat = fs.statSync(filePath);
        const ext = path.extname(filePath).toLowerCase();
        const mime = MIME_MAP[ext] || 'application/octet-stream';
        const range = req.headers.range;

        if (range) {
          const [s, e] = range.replace(/bytes=/, '').split('-');
          const start = Math.max(0, parseInt(s, 10) || 0);
          const end = Math.min(stat.size - 1, e ? parseInt(e, 10) : stat.size - 1);
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
            'Content-Type': mime,
            'Access-Control-Allow-Origin': '*',
          });
          fs.createReadStream(filePath, { start, end }).pipe(res);
        } else {
          res.writeHead(200, {
            'Content-Length': stat.size,
            'Accept-Ranges': 'bytes',
            'Content-Type': mime,
            'Access-Control-Allow-Origin': '*',
          });
          fs.createReadStream(filePath).pipe(res);
        }
      } catch {
        res.writeHead(500);
        res.end('Stream error');
      }
    });

    server.listen(0, '127.0.0.1', () => {
      mediaPort = server.address().port;
      resolve();
    });
  });
}

async function scanDirectory(rootDir, depth = 0, out = []) {
  if (depth > 5 || out.length > 2500) return out;
  let entries = [];
  try {
    entries = await fs.promises.readdir(rootDir, { withFileTypes: true });
  } catch {
    return out;
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name.startsWith('$')) continue;
    const fullPath = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      await scanDirectory(fullPath, depth + 1, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      const isAudio = AUDIO_EXT.has(ext);
      const isVideo = VIDEO_EXT.has(ext);
      if (!isAudio && !isVideo) continue;
      try {
        const stat = await fs.promises.stat(fullPath);
        out.push({
          id: fullPath,
          name: entry.name.replace(/\.[^/.]+$/, ''),
          filePath: fullPath,
          folder: path.basename(path.dirname(fullPath)),
          ext: ext.replace('.', '').toUpperCase(),
          kind: isVideo ? 'video' : 'audio',
          size: stat.size,
          url: `http://127.0.0.1:${mediaPort}/media?path=${encodeURIComponent(fullPath)}`,
        });
      } catch {}
    }
  }
  return out;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 420,
    minHeight: 620,
    title: 'Pulse',
    backgroundColor: '#090b10',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Never open blank Electron popups—route external links cleanly to the default browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  if (!app.isPackaged) win.loadURL('http://127.0.0.1:5173');
  else win.loadFile(path.join(__dirname, '../dist/index.html'));
}

app.whenReady().then(async () => {
  await startMediaServer();

  // Fix YouTube Embed Error 153 inside Electron by ensuring a valid Referer header
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://*.youtube.com/*', 'https://*.youtube-nocookie.com/*'] },
    (details, callback) => {
      const headers = { ...details.requestHeaders };
      if (!headers.Referer && !headers.referer) {
        headers.Referer = 'https://pulse-player.local/';
      }
      callback({ requestHeaders: headers });
    }
  );

  ipcMain.handle('lark:scan-defaults', async () => {
    const [musicFiles, videoFiles] = await Promise.all([
      scanDirectory(app.getPath('music')),
      scanDirectory(app.getPath('videos')),
    ]);
    return [...musicFiles, ...videoFiles];
  });

  ipcMain.handle('lark:pick-folder', async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      title: 'Select Music or Video Folder',
    });
    if (res.canceled || !res.filePaths[0]) return [];
    return scanDirectory(res.filePaths[0]);
  });

  ipcMain.handle('lark:fetch-json', async (_ev, url) => {
    const parsed = new URL(url);
    if (!ALLOWED_API_HOSTS.has(parsed.hostname)) {
      throw new Error('Blocked host');
    }
    const response = await net.fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  });

  ipcMain.handle('lark:find-yt-id', async (_ev, query) => {
    try {
      const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
      const res = await net.fetch(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      if (!res.ok) return null;
      const html = await res.text();
      const match = html.match(/"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})"/);
      return match ? match[1] : null;
    } catch {
      return null;
    }
  });

  ipcMain.handle('lark:download-track', async (_ev, { url, filename }) => {
    const safeName = filename.replace(/[<>:"/\\|?*]+/g, '_').slice(0, 120);
    const dlDir = path.join(app.getPath('music'), 'Pulse Downloads');
    await fs.promises.mkdir(dlDir, { recursive: true });
    const dest = path.join(dlDir, safeName);

    const response = await net.fetch(url);
    if (!response.ok) throw new Error(`Download failed: HTTP ${response.status}`);
    const buf = Buffer.from(await response.arrayBuffer());
    await fs.promises.writeFile(dest, buf);

    return {
      id: dest,
      name: safeName.replace(/\.[^/.]+$/, ''),
      filePath: dest,
      folder: 'Pulse Downloads',
      ext: path.extname(safeName).replace('.', '').toUpperCase() || 'MP3',
      kind: 'audio',
      size: buf.length,
      url: `http://127.0.0.1:${mediaPort}/media?path=${encodeURIComponent(dest)}`,
    };
  });

  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});