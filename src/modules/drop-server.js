// =============================================================================
// MeNotch: Vayli-Inspired Phone Drop Server (Local Zero-Cloud P2P Transfer)
// =============================================================================
const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class PhoneDropServer {
  constructor(shelfManager, onReceivedCallback) {
    this.shelfManager = shelfManager;
    this.onReceived = onReceivedCallback || (() => {});
    this.server = null;
    this.port = 49200;
    this.token = crypto.randomBytes(16).toString('hex');
    this.ip = this.getLocalIp();
  }

  getLocalIp() {
    const interfaces = os.networkInterfaces();
    let fallback = '127.0.0.1';
    let wifiIp = null;
    let lanIp = null;

    for (const name of Object.keys(interfaces)) {
      const lowerName = name.toLowerCase();
      // Skip virtual, loopback, or bluetooth adapters
      if (lowerName.includes('virtual') || lowerName.includes('vethernet') || lowerName.includes('wsl') || lowerName.includes('pseudo') || lowerName.includes('bluetooth') || lowerName.includes('docker')) {
        continue;
      }

      for (const net of interfaces[name]) {
        if (net.family === 'IPv4' && !net.internal) {
          // Skip link-local autoconfigured addresses
          if (net.address.startsWith('169.254.')) continue;

          // Detect active Wi-Fi interface
          if (lowerName.includes('wi-fi') || lowerName.includes('wifi') || lowerName.includes('wlan') || lowerName.includes('wireless')) {
            wifiIp = net.address;
            break;
          }
          // Detect LAN / Ethernet interface
          if (net.address.startsWith('192.168.') || net.address.startsWith('10.') || net.address.match(/^172\.(1[6-9]|2\d|3[0-1])\./)) {
            if (!lanIp) lanIp = net.address;
          } else if (fallback === '127.0.0.1') {
            fallback = net.address;
          }
        }
      }
      if (wifiIp) break;
    }

    return wifiIp || lanIp || fallback;
  }

  getUploadUrl() {
    this.ip = this.getLocalIp();
    return `http://${this.ip}:${this.port}/?token=${this.token}`;
  }

  start() {
    if (this.server) return;

    this.server = http.createServer((req, res) => {
      req.on('error', (err) => console.warn('[PhoneDropServer] req error:', err.message));
      res.on('error', (err) => console.warn('[PhoneDropServer] res error:', err.message));

      const host = req.headers.host || `${this.ip}:${this.port}`;
      let parsedUrl;
      try {
        parsedUrl = new URL(req.url, `http://${host}`);
      } catch {
        res.writeHead(400).end();
        return;
      }

      const pathname = parsedUrl.pathname;
      const requestToken = parsedUrl.searchParams.get('token') || req.headers['x-drop-token'];
      const tokensMatch = (a, b) => {
        if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
        const ba = Buffer.from(a);
        const bb = Buffer.from(b);
        return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
      };

      // Restrict CORS to same-origin (no wildcard LAN exposure)
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Drop-Token');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      // 1. Mobile Web Client App
      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        if (!tokensMatch(requestToken, this.token)) {
          res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('403 Forbidden: Missing or invalid pairing token. Please scan the QR code on your MeNotch island.');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(this.getMobilePageHtml(this.token, os.hostname() || process.env.USERNAME || 'PC'));
        return;
      }

      // 2. Query Files available for mobile download (PC -> Phone)
      if (req.method === 'GET' && pathname === '/files') {
        if (requestToken !== this.token) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
          return;
        }
        const files = (this.shelfManager.getFiles() || []).map(f => ({
          id: f.id,
          name: f.name,
          size: f.size,
          ext: f.ext,
          category: f.category
        }));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, files }));
        return;
      }

      // 3. Download File from PC to Phone (PC -> Phone)
      if (req.method === 'GET' && pathname === '/download') {
        if (requestToken !== this.token) {
          res.writeHead(403, { 'Content-Type': 'text/plain' });
          res.end('Unauthorized');
          return;
        }
        const fileId = parsedUrl.searchParams.get('id');
        const files = this.shelfManager.getFiles() || [];
        const target = files.find(f => f.id === fileId);
        if (!target || !fs.existsSync(target.path)) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('File not found or removed from Desk');
          return;
        }
        let stat;
        try {
          stat = fs.statSync(target.path);
        } catch {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('File not found or removed from Desk');
          return;
        }
        if (!stat.isFile()) {
          res.writeHead(400, { 'Content-Type': 'text/plain' });
          res.end('Folders cannot be streamed directly');
          return;
        }
        res.writeHead(200, {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${encodeURIComponent(target.name)}"`,
          'Content-Length': stat.size
        });
        const stream = fs.createReadStream(target.path);
        stream.on('error', (err) => {
          console.warn('[PhoneDropServer] Stream error:', err.message);
          if (!res.headersSent) res.writeHead(500).end();
          else res.end();
        });
        res.on('close', () => {
          stream.destroy();
        });
        stream.pipe(res);
        return;
      }

      // 4. Upload Files from Phone to PC (Phone -> PC)
      if (req.method === 'POST' && pathname === '/upload') {
        if (!tokensMatch(requestToken, this.token)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Unauthorized: Missing or invalid pairing token' }));
          return;
        }

        const boundaryMatch = req.headers['content-type']?.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
        const boundary = boundaryMatch ? (boundaryMatch[1] || boundaryMatch[2]) : null;

        const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100MB bound
        const chunks = [];
        let totalBytes = 0;
        let isAborted = false;

        req.on('data', chunk => {
          if (isAborted) return;
          totalBytes += chunk.length;
          if (totalBytes > MAX_UPLOAD_BYTES) {
            isAborted = true;
            res.writeHead(413, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Payload Too Large: Maximum upload size is 100MB' }));
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });

        req.on('end', () => {
          if (isAborted) return;
          const bodyBuffer = Buffer.concat(chunks);
          const savedFiles = this.parseAndSaveMultipart(bodyBuffer, boundary);

          if (savedFiles.length > 0) {
            this.shelfManager.addFiles(savedFiles.map(f => f.path));
            this.onReceived(savedFiles);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, count: savedFiles.length }));
          } else {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'No valid files received' }));
          }
        });
        return;
      }

      res.writeHead(404);
      res.end('Not Found');
    });

    this.server.listen(this.port, '0.0.0.0');

    this.server.on('error', (err) => {
      if (err.code === 'EADDRINUSE' && this.port < 49250) {
        this.port++;
        this.server.listen(this.port, '0.0.0.0');
      } else {
        console.warn('[PhoneDropServer] Error:', err.message);
      }
    });
  }

  stop() {
    if (this.server) {
      try { this.server.closeAllConnections?.(); } catch {}
      this.server.close();
      this.server = null;
    }
  }

  parseAndSaveMultipart(buffer, boundary) {
    if (!boundary) return [];
    const saved = [];
    const boundaryBuffer = Buffer.from('--' + boundary);
    let startIdx = buffer.indexOf(boundaryBuffer);

    while (startIdx !== -1) {
      const nextIdx = buffer.indexOf(boundaryBuffer, startIdx + boundaryBuffer.length);
      if (nextIdx === -1) break;

      const part = buffer.subarray(startIdx + boundaryBuffer.length, nextIdx);
      const headerEnd = part.indexOf(Buffer.from('\r\n\r\n'));
      if (headerEnd !== -1) {
        const headerStr = part.subarray(0, headerEnd).toString('utf8');
        const fileContent = part.subarray(headerEnd + 4, part.length - 2); // strip trailing CRLF

        const filenameMatch = headerStr.match(/filename="([^"]+)"/i);
        if (filenameMatch && filenameMatch[1]) {
          const rawName = path.basename(filenameMatch[1]);
          const safeName = rawName.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim() || 'drop_file';
          const destPath = path.resolve(this.shelfManager.shelfDir, Date.now() + '_' + safeName);
          const shelfDirResolved = path.resolve(this.shelfManager.shelfDir);
          if (!destPath.startsWith(shelfDirResolved + path.sep)) {
            console.warn('[PhoneDropServer] Security alert: rejected file outside shelf directory:', safeName);
            startIdx = nextIdx;
            continue;
          }
          try {
            fs.writeFileSync(destPath, fileContent);
            saved.push({ name: safeName, path: destPath, size: fileContent.length });
          } catch (writeErr) {
            console.warn('[PhoneDropServer] Failed to save dropped file:', writeErr.message);
          }
        }
      }
      startIdx = nextIdx;
    }
    return saved;
  }

  getMobilePageHtml(token, pcName = 'MeNotch PC') {
  const safeToken = String(token || '').replace(/[^a-f0-9]/gi, '');
  const safePcName = String(pcName || 'PC').replace(/[<>&"]/g, '');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
  <meta name="theme-color" content="#08090d">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <title>MeNotch AirDrop 📲</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif;
      background: #08090d;
      background-image: 
        radial-gradient(circle at 50% 0%, rgba(56, 189, 248, 0.15) 0%, transparent 60%),
        radial-gradient(circle at 100% 100%, rgba(139, 92, 246, 0.1) 0%, transparent 50%);
      color: #f1f5f9;
      display: flex;
      flex-direction: column;
      align-items: center;
      min-height: 100vh;
      padding: max(16px, env(safe-area-inset-top)) 16px max(24px, env(safe-area-inset-bottom));
      touch-action: manipulation;
      -webkit-font-smoothing: antialiased;
    }
    .app-shell {
      width: 100%;
      max-width: 420px;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .header {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 4px 18px;
    }
    .logo-row {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .radar-icon-box {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: rgba(56, 189, 248, 0.12);
      border: 1px solid rgba(56, 189, 248, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #38bdf8;
      position: relative;
    }
    .pulse-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #10b981;
      box-shadow: 0 0 10px #10b981;
      position: absolute;
      top: 4px;
      right: 4px;
      animation: greenPulse 2s infinite;
    }
    @keyframes greenPulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.4; transform: scale(1.3); }
    }
    .title-col {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
    }
    .logo-title {
      font-size: 16px;
      font-weight: 700;
      color: #ffffff;
      letter-spacing: -0.3px;
    }
    .connected-to {
      font-size: 11px;
      color: #94a3b8;
    }
    .badge-lan {
      font-size: 10.5px;
      font-weight: 600;
      color: #38bdf8;
      background: rgba(56, 189, 248, 0.1);
      border: 1px solid rgba(56, 189, 248, 0.2);
      border-radius: 9999px;
      padding: 3px 9px;
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .tab-bar {
      display: flex;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 14px;
      padding: 4px;
      width: 100%;
      margin-bottom: 18px;
      box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.35);
    }
    .tab-btn {
      flex: 1;
      padding: 10px 0;
      border: none;
      background: transparent;
      color: #94a3b8;
      font-family: inherit;
      font-size: 13.5px;
      font-weight: 600;
      border-radius: 10px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .tab-btn.active {
      background: #ffffff;
      color: #090b0e;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
    }
    .tab-badge {
      font-size: 10px;
      padding: 1px 6px;
      border-radius: 9999px;
      background: rgba(0, 0, 0, 0.12);
      color: #090b0e;
    }
    .tab-btn:not(.active) .tab-badge {
      background: rgba(255, 255, 255, 0.1);
      color: #cbd5e1;
    }
    .tab-panel {
      display: none;
      width: 100%;
      animation: panelFade 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .tab-panel.active { display: block; }
    @keyframes panelFade {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .card {
      background: rgba(18, 22, 32, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 22px;
      padding: 24px 18px;
      backdrop-filter: blur(24px);
      box-shadow: 0 20px 44px rgba(0, 0, 0, 0.55);
      text-align: center;
    }
    .sonar-hero {
      position: relative;
      width: 110px;
      height: 110px;
      margin: 0 auto 16px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .sonar-ring {
      position: absolute;
      inset: 0;
      border-radius: 50%;
      border: 1.5px solid rgba(56, 189, 248, 0.3);
      animation: sonarWave 2.8s infinite cubic-bezier(0.1, 0.7, 0.1, 1);
    }
    .sonar-ring:nth-child(2) {
      animation-delay: 0.9s;
    }
    .sonar-ring:nth-child(3) {
      animation-delay: 1.8s;
    }
    @keyframes sonarWave {
      0% { transform: scale(0.65); opacity: 0.85; }
      50% { opacity: 0.35; }
      100% { transform: scale(1.35); opacity: 0; }
    }
    .sonar-core {
      width: 58px;
      height: 58px;
      border-radius: 50%;
      background: linear-gradient(135deg, #0284c7, #38bdf8);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      box-shadow: 0 4px 20px rgba(56, 189, 248, 0.45);
      z-index: 2;
    }
    h2.card-title {
      font-size: 19px;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 6px;
      letter-spacing: -0.2px;
    }
    p.card-desc {
      font-size: 13px;
      color: #94a3b8;
      line-height: 1.45;
      margin-bottom: 20px;
    }
    .upload-trigger {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
      background: rgba(56, 189, 248, 0.05);
      border: 1.5px dashed rgba(56, 189, 248, 0.35);
      border-radius: 18px;
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .upload-trigger:active {
      background: rgba(56, 189, 248, 0.12);
      border-color: #38bdf8;
      transform: scale(0.98);
    }
    .trigger-text-main {
      font-size: 14.5px;
      font-weight: 600;
      color: #38bdf8;
      margin-top: 8px;
    }
    .trigger-text-sub {
      font-size: 11.5px;
      color: #64748b;
      margin-top: 3px;
    }
    input[type="file"] { display: none; }

    /* Staged Files Tray */
    .staged-tray {
      margin-top: 16px;
      text-align: left;
      display: none;
    }
    .staged-tray.visible { display: block; }
    .staged-header {
      font-size: 12px;
      font-weight: 600;
      color: #cbd5e1;
      margin-bottom: 8px;
      display: flex;
      justify-content: space-between;
    }
    .staged-chips {
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-height: 140px;
      overflow-y: auto;
    }
    .staged-chip {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 10px;
      padding: 7px 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12.5px;
    }
    .staged-chip-name {
      color: #f1f5f9;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 260px;
    }
    .staged-chip-size {
      color: #94a3b8;
      font-size: 11px;
    }
    .btn-beam-now {
      width: 100%;
      margin-top: 12px;
      padding: 12px 0;
      background: linear-gradient(135deg, #0284c7, #38bdf8);
      border: none;
      border-radius: 12px;
      color: #ffffff;
      font-family: inherit;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 4px 14px rgba(2, 132, 199, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .btn-beam-now:active { transform: scale(0.98); }

    /* Progress Container */
    .progress-box {
      margin-top: 16px;
      display: none;
      text-align: left;
    }
    .progress-box.visible { display: block; }
    .progress-top-row {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      font-weight: 600;
      color: #38bdf8;
      margin-bottom: 6px;
    }
    .progress-track {
      width: 100%;
      height: 7px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 9999px;
      overflow: hidden;
    }
    .progress-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #0284c7, #38bdf8, #818cf8);
      border-radius: 9999px;
      transition: width 0.12s ease;
    }
    .progress-sub {
      font-size: 11px;
      color: #94a3b8;
      margin-top: 4px;
      display: flex;
      justify-content: space-between;
    }
    .result-banner {
      margin-top: 14px;
      padding: 10px 14px;
      border-radius: 12px;
      font-size: 13px;
      font-weight: 600;
      display: none;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .result-banner.success {
      display: flex;
      background: rgba(16, 185, 129, 0.14);
      border: 1px solid rgba(16, 185, 129, 0.3);
      color: #34d399;
    }
    .result-banner.error {
      display: flex;
      background: rgba(239, 68, 68, 0.14);
      border: 1px solid rgba(239, 68, 68, 0.3);
      color: #f87171;
    }

    /* Files From PC */
    .files-header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 14px;
    }
    .files-section-title {
      font-size: 14.5px;
      font-weight: 700;
      color: #ffffff;
      text-align: left;
    }
    .btn-refresh {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #cbd5e1;
      padding: 6px 12px;
      border-radius: 8px;
      font-size: 12px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .btn-refresh:active { background: rgba(255, 255, 255, 0.15); }
    .file-cards {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 380px;
      overflow-y: auto;
      text-align: left;
    }
    .file-card {
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 14px;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      transition: background 0.15s ease;
    }
    .file-card:active { background: rgba(255, 255, 255, 0.08); }
    .file-left {
      display: flex;
      align-items: center;
      gap: 10px;
      flex: 1;
      min-width: 0;
    }
    .file-badge-icon {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .badge-img { background: rgba(245, 158, 11, 0.14); color: #fbbf24; }
    .badge-doc { background: rgba(56, 189, 248, 0.14); color: #38bdf8; }
    .badge-video { background: rgba(168, 85, 247, 0.14); color: #c084fc; }
    .badge-audio { background: rgba(34, 197, 94, 0.14); color: #4ade80; }
    .badge-zip { background: rgba(244, 63, 94, 0.14); color: #fb7185; }
    .badge-other { background: rgba(148, 163, 184, 0.14); color: #cbd5e1; }
    .file-meta-col {
      flex: 1;
      min-width: 0;
    }
    .file-title-txt {
      font-size: 13px;
      font-weight: 600;
      color: #f1f5f9;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: block;
    }
    .file-sub-txt {
      font-size: 11px;
      color: #94a3b8;
      margin-top: 2px;
    }
    .btn-download-file {
      background: #0284c7;
      color: #ffffff;
      text-decoration: none;
      padding: 7px 13px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .btn-download-file:active { background: #0369a1; }
    .empty-state {
      padding: 36px 12px;
      text-align: center;
      color: #64748b;
    }
    .empty-state svg {
      margin-bottom: 10px;
      color: #475569;
    }
  </style>
</head>
<body>
  <div class="app-shell">
    <div class="header">
      <div class="logo-row">
        <div class="radar-icon-box">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8z"/>
            <path d="M12 6a6 6 0 1 0 6 6 6 6 0 0 0-6-6zm0 10a4 4 0 1 1 4-4 4 4 0 0 1-4 4z"/>
          </svg>
          <div class="pulse-dot"></div>
        </div>
        <div class="title-col">
          <span class="logo-title">MeNotch AirDrop</span>
          <span class="connected-to">Connected to ${safePcName}</span>
        </div>
      </div>
      <div class="badge-lan">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>
        <span>Direct Wi-Fi</span>
      </div>
    </div>

    <div class="tab-bar">
      <button class="tab-btn active" id="btnTabSend" onclick="switchTab('send')">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 19V5M5 12l7-7 7 7"/></svg>
        <span>Drop to PC</span>
      </button>
      <button class="tab-btn" id="btnTabReceive" onclick="switchTab('receive')">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>
        <span>Files on PC</span>
        <span class="tab-badge" id="pcFilesBadge">0</span>
      </button>
    </div>

    <!-- TAB 1: SEND TO PC -->
    <div class="tab-panel active" id="panelSend">
      <div class="card">
        <div class="sonar-hero">
          <div class="sonar-ring"></div>
          <div class="sonar-ring"></div>
          <div class="sonar-ring"></div>
          <div class="sonar-core">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
              <line x1="8" y1="21" x2="16" y2="21"/>
              <line x1="12" y1="17" x2="12" y2="21"/>
            </svg>
          </div>
        </div>

        <h2 class="card-title">Beam to PC Screen</h2>
        <p class="card-desc">Transfer photos, 4K videos, or files directly to your MeNotch desktop island at full Wi-Fi speed.</p>

        <label class="upload-trigger" for="fileInput">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
          <span class="trigger-text-main">Choose Photos & Files</span>
          <span class="trigger-text-sub">Instant local transfer · Zero cloud upload</span>
        </label>
        <input type="file" id="fileInput" multiple>

        <!-- Staged files tray -->
        <div class="staged-tray" id="stagedTray">
          <div class="staged-header">
            <span id="stagedCountTxt">0 files ready</span>
            <span style="color:#38bdf8; cursor:pointer;" onclick="clearStaged()">Clear</span>
          </div>
          <div class="staged-chips" id="stagedChips"></div>
          <button class="btn-beam-now" id="btnBeamNow" onclick="uploadStagedFiles()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
            <span id="btnBeamTxt">Beam Files to PC</span>
          </button>
        </div>

        <!-- Real-Time Byte-Accurate Progress -->
        <div class="progress-box" id="progressBox">
          <div class="progress-top-row">
            <span id="progTitle">⚡ Transferring files...</span>
            <span id="progPct">0%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="progFill"></div>
          </div>
          <div class="progress-sub">
            <span id="progBytes">0 MB / 0 MB</span>
            <span id="progSpeed">Direct LAN</span>
          </div>
        </div>

        <div class="result-banner" id="resultBanner"></div>
      </div>
    </div>

    <!-- TAB 2: FILES FROM PC -->
    <div class="tab-panel" id="panelReceive">
      <div class="card">
        <div class="files-header-row">
          <span class="files-section-title">Files on PC Desk</span>
          <button class="btn-refresh" onclick="loadPcFiles()">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
            <span>Refresh</span>
          </button>
        </div>
        <div class="file-cards" id="pcFileCards">
          <div class="empty-state">Loading desk files...</div>
        </div>
      </div>
    </div>
  </div>

  <script>
    const token = '${safeToken}';
    let stagedFiles = [];

    function switchTab(t) {
      document.getElementById('btnTabSend').classList.toggle('active', t === 'send');
      document.getElementById('btnTabReceive').classList.toggle('active', t === 'receive');
      document.getElementById('panelSend').classList.toggle('active', t === 'send');
      document.getElementById('panelReceive').classList.toggle('active', t === 'receive');
      if (t === 'receive') loadPcFiles();
    }

    const fileInput = document.getElementById('fileInput');
    const stagedTray = document.getElementById('stagedTray');
    const stagedChips = document.getElementById('stagedChips');
    const stagedCountTxt = document.getElementById('stagedCountTxt');
    const btnBeamTxt = document.getElementById('btnBeamTxt');
    const progressBox = document.getElementById('progressBox');
    const progFill = document.getElementById('progFill');
    const progPct = document.getElementById('progPct');
    const progBytes = document.getElementById('progBytes');
    const resultBanner = document.getElementById('resultBanner');

    fileInput.addEventListener('change', () => {
      if (!fileInput.files.length) return;
      stagedFiles = Array.from(fileInput.files);
      renderStagedTray();
    });

    function formatBytes(bytes) {
      if (!bytes || bytes <= 0) return '0 B';
      const k = 1024;
      const sizes = ['B', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return (bytes / Math.pow(k, i)).toFixed(1) + ' ' + sizes[i];
    }

    function renderStagedTray() {
      if (!stagedFiles.length) {
        stagedTray.classList.remove('visible');
        return;
      }
      stagedTray.classList.add('visible');
      stagedCountTxt.textContent = stagedFiles.length + ' file' + (stagedFiles.length > 1 ? 's' : '') + ' selected';
      btnBeamTxt.textContent = 'Beam ' + stagedFiles.length + ' File' + (stagedFiles.length > 1 ? 's' : '') + ' to PC';
      resultBanner.className = 'result-banner';
      resultBanner.style.display = 'none';

      function escHtmlDrop(str) {
        return String(str == null ? '' : str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      stagedChips.innerHTML = stagedFiles.map(f => {
        return \`
          <div class="staged-chip">
            <span class="staged-chip-name">\${escHtmlDrop(f.name)}</span>
            <span class="staged-chip-size">\${formatBytes(f.size)}</span>
          </div>
        \`;
      }).join('');
    }

    function clearStaged() {
      stagedFiles = [];
      fileInput.value = '';
      stagedTray.classList.remove('visible');
    }

    function uploadStagedFiles() {
      if (!stagedFiles.length) return;

      const formData = new FormData();
      let totalSize = 0;
      for (const f of stagedFiles) {
        formData.append('files', f, f.name);
        totalSize += f.size;
      }

      progressBox.classList.add('visible');
      progFill.style.width = '0%';
      progPct.textContent = '0%';
      progBytes.textContent = '0 MB / ' + formatBytes(totalSize);
      resultBanner.style.display = 'none';

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/upload?token=' + encodeURIComponent(token));
      xhr.setRequestHeader('X-Drop-Token', token);

      const startTime = Date.now();

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 100);
          progFill.style.width = pct + '%';
          progPct.textContent = pct + '%';
          progBytes.textContent = formatBytes(e.loaded) + ' / ' + formatBytes(e.total);

          const elapsedSec = (Date.now() - startTime) / 1000;
          if (elapsedSec > 0.5) {
            const speed = (e.loaded / elapsedSec);
            document.getElementById('progSpeed').textContent = formatBytes(speed) + '/s';
          }
        }
      };

      xhr.onload = () => {
        progressBox.classList.remove('visible');
        if (xhr.status >= 200 && xhr.status < 300) {
          resultBanner.className = 'result-banner success';
          resultBanner.innerHTML = '✓ Success! ' + stagedFiles.length + ' file(s) parked on MeNotch Desktop!';
          if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
          clearStaged();
        } else {
          resultBanner.className = 'result-banner error';
          resultBanner.textContent = 'Upload failed (' + xhr.status + ')';
        }
      };

      xhr.onerror = () => {
        progressBox.classList.remove('visible');
        resultBanner.className = 'result-banner error';
        resultBanner.textContent = 'Network error streaming to PC';
      };

      xhr.send(formData);
    }

    function getCategoryBadge(ext) {
      const e = (ext || '').toLowerCase();
      if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'svg'].includes(e)) {
        return { cls: 'badge-img', label: 'IMG' };
      }
      if (['mp4', 'mov', 'mkv', 'avi', 'webm'].includes(e)) {
        return { cls: 'badge-video', label: 'VID' };
      }
      if (['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg'].includes(e)) {
        return { cls: 'badge-audio', label: 'AUD' };
      }
      if (['zip', 'rar', '7z', 'tar', 'gz'].includes(e)) {
        return { cls: 'badge-zip', label: 'ZIP' };
      }
      if (['pdf', 'doc', 'docx', 'txt', 'md', 'xlsx', 'pptx'].includes(e)) {
        return { cls: 'badge-doc', label: 'DOC' };
      }
      return { cls: 'badge-other', label: 'FILE' };
    }

    async function loadPcFiles() {
      const container = document.getElementById('pcFileCards');
      const badge = document.getElementById('pcFilesBadge');
      try {
        const res = await fetch('/files?token=' + encodeURIComponent(token));
        const json = await res.json();
        if (json.ok && json.files && json.files.length) {
          badge.textContent = json.files.length;
          container.innerHTML = json.files.map(f => {
            const badgeInfo = getCategoryBadge(f.ext);
            return \`
              <div class="file-card">
                <div class="file-left">
                  <div class="file-badge-icon \${badgeInfo.cls}">
                    \${badgeInfo.label}
                  </div>
                  <div class="file-meta-col">
                    <span class="file-title-txt">\${escHtmlDrop(f.name)}</span>
                    <span class="file-sub-txt">\${formatBytes(f.size)} · \${escHtmlDrop((f.ext || 'FILE').toUpperCase())}</span>
                  </div>
                </div>
                <a href="/download?id=\${encodeURIComponent(f.id)}&token=\${encodeURIComponent(token)}" class="btn-download-file" download>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                  <span>Save</span>
                </a>
              </div>
            \`;
          }).join('');
        } else {
          badge.textContent = '0';
          container.innerHTML = \`
            <div class="empty-state">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
              </svg>
              <div style="font-size:13.5px; font-weight:600; color:#cbd5e1; margin-bottom:4px;">No Files Staged on Desk</div>
              <div style="font-size:12px;">Drag files onto your MeNotch island on PC to download them directly here.</div>
            </div>
          \`;
        }
      } catch (err) {
        container.innerHTML = '<div class="empty-state" style="color:#ef4444;">Failed to load desk files: ' + escHtmlDrop(err?.message || err) + '</div>';
      }
    }

    // Initial query of desk files
    loadPcFiles();
  </script>
</body>
</html>`;
}
}

module.exports = PhoneDropServer;

