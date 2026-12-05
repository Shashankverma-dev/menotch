// =============================================================================
// MeNotch: Universal Browser Download Watcher (Real Progress & Telemetry Engine)
// Tracks active downloads across Chrome, Edge, Brave, Opera, Vivaldi, Firefox, etc.
// Reads real total_bytes & received_bytes directly from Chromium History SQLite
// B-tree pages (~2-8ms, zero external dependencies, safe while browser is open).
// =============================================================================
const fs = require('fs');
const path = require('path');
const os = require('os');
const { EventEmitter } = require('events');

// -----------------------------------------------------------------------------
// Zero-Dependency Pure-JS SQLite3 Read-Only B-Tree Reader (Downloads Table)
// -----------------------------------------------------------------------------
function readVarint(buf, offset) {
  let val = 0n;
  let len = 0;
  for (let i = 0; i < 9; i++) {
    if (offset + i >= buf.length) break;
    const byte = buf[offset + i];
    len++;
    if (i === 8) {
      val = (val << 8n) | BigInt(byte);
      break;
    }
    val = (val << 7n) | BigInt(byte & 0x7f);
    if ((byte & 0x80) === 0) break;
  }
  return [Number(val), offset + len];
}

function parseSqliteRecord(payload) {
  if (!payload || payload.length < 2) return null;
  const [hdrSize, firstSerialOff] = readVarint(payload, 0);
  if (hdrSize <= 0 || hdrSize > payload.length) return null;

  const serials = [];
  let off = firstSerialOff;
  while (off < hdrSize) {
    const [st, nextOff] = readVarint(payload, off);
    if (nextOff <= off) break;
    serials.push(st);
    off = nextOff;
  }

  const values = [];
  let dataOff = hdrSize;
  for (const st of serials) {
    if (st === 0) {
      values.push(null);
    } else if (st === 1) {
      if (dataOff + 1 > payload.length) break;
      values.push(payload.readInt8(dataOff));
      dataOff += 1;
    } else if (st === 2) {
      if (dataOff + 2 > payload.length) break;
      values.push(payload.readInt16BE(dataOff));
      dataOff += 2;
    } else if (st === 3) {
      if (dataOff + 3 > payload.length) break;
      const v = (payload[dataOff] << 16) | (payload[dataOff + 1] << 8) | payload[dataOff + 2];
      values.push(v >= 0x800000 ? v - 0x1000000 : v);
      dataOff += 3;
    } else if (st === 4) {
      if (dataOff + 4 > payload.length) break;
      values.push(payload.readInt32BE(dataOff));
      dataOff += 4;
    } else if (st === 5) {
      if (dataOff + 6 > payload.length) break;
      const hi = payload.readInt16BE(dataOff);
      const lo = payload.readUInt32BE(dataOff + 2);
      values.push(hi * 4294967296 + lo);
      dataOff += 6;
    } else if (st === 6) {
      if (dataOff + 8 > payload.length) break;
      values.push(Number(payload.readBigInt64BE(dataOff)));
      dataOff += 8;
    } else if (st === 7) {
      if (dataOff + 8 > payload.length) break;
      values.push(payload.readDoubleBE(dataOff));
      dataOff += 8;
    } else if (st === 8) {
      values.push(0);
    } else if (st === 9) {
      values.push(1);
    } else if (st >= 12 && st % 2 === 0) {
      const len = (st - 12) / 2;
      if (dataOff + len > payload.length) break;
      values.push(payload.subarray(dataOff, dataOff + len));
      dataOff += len;
    } else if (st >= 13 && st % 2 === 1) {
      const len = (st - 13) / 2;
      if (dataOff + len > payload.length) break;
      values.push(payload.toString('utf8', dataOff, dataOff + len));
      dataOff += len;
    } else {
      values.push(null);
    }
  }
  return values;
}

function readCellPayload(fd, pageSize, usableSize, pageBuf, payloadOff, payloadSize) {
  const X = usableSize - 35;
  if (payloadSize <= X) {
    if (payloadOff + payloadSize > pageBuf.length) return null;
    return pageBuf.subarray(payloadOff, payloadOff + payloadSize);
  }
  // Handle SQLite overflow pages safely (capped at 64KB to prevent runaway on corrupt/mid-write pages)
  if (payloadSize > 65536) return null;
  const M = Math.floor(((usableSize - 12) * 32) / 255) - 23;
  const K = M + ((payloadSize - M) % (usableSize - 4));
  const localSize = K <= X ? K : M;
  if (payloadOff + localSize + 4 > pageBuf.length) return null;

  const out = Buffer.allocUnsafe(payloadSize);
  pageBuf.copy(out, 0, payloadOff, payloadOff + localSize);
  let written = localSize;
  let nextPage = pageBuf.readUInt32BE(payloadOff + localSize);
  const ovBuf = Buffer.allocUnsafe(pageSize);
  let hops = 0;

  while (nextPage > 0 && written < payloadSize && hops < 32) {
    hops++;
    const bytesRead = fs.readSync(fd, ovBuf, 0, pageSize, (nextPage - 1) * pageSize);
    if (bytesRead < pageSize) break;
    nextPage = ovBuf.readUInt32BE(0);
    const chunk = Math.min(payloadSize - written, usableSize - 4);
    ovBuf.copy(out, written, 4, 4 + chunk);
    written += chunk;
  }

  return written === payloadSize ? out : null;
}

function queryRecentChromiumDownloads(histPath, rootPageCache) {
  let fd = null;
  try {
    fd = fs.openSync(histPath, 'r');
    const hdr = Buffer.allocUnsafe(100);
    if (fs.readSync(fd, hdr, 0, 100, 0) < 100) return [];
    if (hdr.toString('ascii', 0, 15) !== 'SQLite format 3') return [];

    const rawPageSize = hdr.readUInt16BE(16);
    const pageSize = rawPageSize === 1 ? 65536 : rawPageSize;
    if (pageSize < 512 || pageSize > 65536) return [];
    const reserved = hdr[20] || 0;
    const usableSize = pageSize - reserved;

    const readPage = (pageNum) => {
      if (pageNum < 1) return null;
      const b = Buffer.allocUnsafe(pageSize);
      const bytes = fs.readSync(fd, b, 0, pageSize, (pageNum - 1) * pageSize);
      return bytes === pageSize ? b : null;
    };

    // 1. Locate `downloads` table root page (cached per path for ~1ms repeat lookups)
    let dlRoot = rootPageCache.get(histPath) || null;
    if (!dlRoot) {
      const stack = [1];
      let visited = 0;
      while (stack.length && visited < 64 && !dlRoot) {
        visited++;
        const p = stack.pop();
        const b = readPage(p);
        if (!b) continue;
        const base = p === 1 ? 100 : 0;
        const type = b[base];
        const cellCount = b.readUInt16BE(base + 3);
        if (type === 5) {
          stack.push(b.readUInt32BE(base + 8));
          for (let i = cellCount - 1; i >= 0; i--) {
            const ptr = b.readUInt16BE(base + 12 + i * 2);
            if (ptr + 4 <= pageSize) stack.push(b.readUInt32BE(ptr));
          }
        } else if (type === 13) {
          for (let i = 0; i < cellCount; i++) {
            const ptr = b.readUInt16BE(base + 8 + i * 2);
            const [pSize, o1] = readVarint(b, ptr);
            const [, o2] = readVarint(b, o1);
            const payload = readCellPayload(fd, pageSize, usableSize, b, o2, pSize);
            const rec = parseSqliteRecord(payload);
            if (rec && rec[0] === 'table' && rec[1] === 'downloads' && typeof rec[3] === 'number') {
              dlRoot = rec[3];
              break;
            }
          }
        }
      }
      if (dlRoot) rootPageCache.set(histPath, dlRoot);
    }

    if (!dlRoot) return [];

    // 2. Walk down to the rightmost leaf (and penultimate leaf if needed) of `downloads` B-tree
    const leafPages = [];
    let cur = dlRoot;
    let depth = 0;
    let parentPrevLeaf = null;
    while (cur > 0 && depth < 16) {
      depth++;
      const b = readPage(cur);
      if (!b) break;
      const type = b[0];
      const cellCount = b.readUInt16BE(3);
      if (type === 5) {
        if (cellCount > 0) {
          const lastPtr = b.readUInt16BE(12 + (cellCount - 1) * 2);
          if (lastPtr + 4 <= pageSize) parentPrevLeaf = b.readUInt32BE(lastPtr);
        }
        cur = b.readUInt32BE(8);
      } else if (type === 13) {
        leafPages.push({ pageNum: cur, buf: b });
        if (cellCount < 8 && parentPrevLeaf) {
          const prevBuf = readPage(parentPrevLeaf);
          if (prevBuf && prevBuf[0] === 13) {
            leafPages.unshift({ pageNum: parentPrevLeaf, buf: prevBuf });
          }
        }
        break;
      } else {
        // Root page became stale (e.g. VACUUM); clear cache so next poll re-resolves
        rootPageCache.delete(histPath);
        break;
      }
    }

    const recentRows = [];
    for (const leaf of leafPages) {
      const b = leaf.buf;
      const cellCount = b.readUInt16BE(3);
      const startIdx = Math.max(0, cellCount - 20);
      for (let i = startIdx; i < cellCount; i++) {
        const ptr = b.readUInt16BE(8 + i * 2);
        const [pSize, o1] = readVarint(b, ptr);
        const [, o2] = readVarint(b, o1);
        const payload = readCellPayload(fd, pageSize, usableSize, b, o2, pSize);
        const rec = parseSqliteRecord(payload);
        if (!rec || rec.length < 8) continue;
        // Chromium downloads columns:
        // [0] id, [1] guid, [2] current_path, [3] target_path,
        // [4] start_time, [5] received_bytes, [6] total_bytes, [7] state (0 = IN_PROGRESS, 1 = COMPLETE)
        const currentPath = typeof rec[2] === 'string' ? rec[2] : '';
        const targetPath = typeof rec[3] === 'string' ? rec[3] : '';
        const receivedBytes = Number(rec[5]) || 0;
        const totalBytes = Number(rec[6]) || 0;
        const state = Number(rec[7]);
        if (currentPath || targetPath) {
          recentRows.push({
            currentBase: currentPath ? path.basename(currentPath).toLowerCase() : '',
            targetBase: targetPath ? path.basename(targetPath).toLowerCase() : '',
            receivedBytes,
            totalBytes,
            state
          });
        }
      }
    }

    return recentRows;
  } catch {
    return [];
  } finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

class DownloadWatcher extends EventEmitter {
  constructor(customPath = null) {
    super();
    this.downloadsDir = customPath || path.join(os.homedir(), 'Downloads');
    this.watcher = null;
    this.pollInterval = null;
    this.activeDownloads = new Map(); // cleanName -> { filename, rawEntry, filePath, size, totalBytes, speedBps, lastPollAt, lastDbLookupAt, startTime }
    this.rootPageCache = new Map(); // histPath -> downloads rootPage
    this.isWatching = false;
  }

  discoverChromiumHistoryFiles() {
    const now = Date.now();
    if (this._cachedHistFiles && (now - (this._lastHistDiscovery || 0) < 60000)) {
      return this._cachedHistFiles;
    }
    const localAppData = process.env.LOCALAPPDATA || '';
    const appData = process.env.APPDATA || '';
    const userDataRoots = [
      path.join(localAppData, 'Google', 'Chrome', 'User Data'),
      path.join(localAppData, 'Microsoft', 'Edge', 'User Data'),
      path.join(localAppData, 'BraveSoftware', 'Brave-Browser', 'User Data'),
      path.join(localAppData, 'Vivaldi', 'User Data'),
      path.join(localAppData, 'Chromium', 'User Data')
    ];

    const candidates = [];
    for (const root of userDataRoots) {
      try {
        if (!fs.existsSync(root)) continue;
        const dirs = fs.readdirSync(root);
        for (const d of dirs) {
          if (d === 'Default' || /^Profile\s+\d+$/i.test(d)) {
            const hist = path.join(root, d, 'History');
            if (fs.existsSync(hist)) {
              const st = fs.statSync(hist);
              candidates.push({ histPath: hist, mtimeMs: st.mtimeMs });
            }
          }
        }
      } catch {}
    }

    // Opera / Opera GX store History directly in profile root
    const directRoots = [
      path.join(appData, 'Opera Software', 'Opera Stable', 'History'),
      path.join(appData, 'Opera Software', 'Opera GX Stable', 'History')
    ];
    for (const hist of directRoots) {
      try {
        if (fs.existsSync(hist)) {
          const st = fs.statSync(hist);
          candidates.push({ histPath: hist, mtimeMs: st.mtimeMs });
        }
      } catch {}
    }

    // Check the most recently modified browser History DB first
    candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
    this._cachedHistFiles = candidates.map(c => c.histPath);
    this._lastHistDiscovery = now;
    return this._cachedHistFiles;
  }

  lookupBrowserDownloadMeta(cleanName, rawEntry) {
    const cleanLower = (cleanName || '').toLowerCase();
    const rawLower = (rawEntry || '').toLowerCase();
    const histFiles = this.discoverChromiumHistoryFiles();

    for (const histPath of histFiles) {
      const rows = queryRecentChromiumDownloads(histPath, this.rootPageCache);
      // Scan from newest row backwards
      for (let i = rows.length - 1; i >= 0; i--) {
        const r = rows[i];
        const matches =
          (rawLower && (r.currentBase === rawLower || r.targetBase === rawLower)) ||
          (cleanLower && (r.targetBase === cleanLower || r.currentBase === cleanLower));
        if (matches) {
          return {
            totalBytes: r.totalBytes > 0 ? r.totalBytes : 0,
            receivedBytes: r.receivedBytes > 0 ? r.receivedBytes : 0,
            state: r.state
          };
        }
      }
    }
    return null;
  }

  start() {
    if (this.isWatching) return;
    this.isWatching = true;

    try {
      if (!fs.existsSync(this.downloadsDir)) {
        fs.mkdirSync(this.downloadsDir, { recursive: true });
      }

      // Initial scan
      this.scanDownloads();

      // File system watcher
      this.watcher = fs.watch(this.downloadsDir, { persistent: false }, (_eventType, filename) => {
        if (!filename) return;
        const lower = filename.toLowerCase();
        if (this.activeDownloads.size > 0 || lower.endsWith('.crdownload') || lower.endsWith('.part') || lower.endsWith('.download') || lower.endsWith('.tmp')) {
          const hasActive = this.scanDownloads();
          if (hasActive) {
            this.schedulePoll(500);
          }
        }
      });

      this.watcher.on('error', () => {
        // Silently recover with periodic polling
      });

      // Scan initial state once without continuous idle polling
      const hasInitial = this.scanDownloads();
      if (hasInitial) {
        this.schedulePoll(500);
      }
    } catch (err) {
      console.warn('[DownloadWatcher] Failed to start:', err.message);
    }
  }

  schedulePoll(delayMs) {
    if (this.pollInterval) clearTimeout(this.pollInterval);
    this.pollInterval = setTimeout(() => {
      if (!this.isWatching) return;
      const hasActive = this.scanDownloads();
      if (hasActive) {
        this.schedulePoll(500);
      }
    }, delayMs);
  }

  scanDownloads() {
    if (!fs.existsSync(this.downloadsDir)) return false;

    try {
      const entries = fs.readdirSync(this.downloadsDir);
      const currentActiveFiles = new Set();
      const now = Date.now();

      for (const entry of entries) {
        const lower = entry.toLowerCase();
        let cleanName = null;

        // Skip Chromium unconfirmed temporary downloads until renamed to real file
        if (/^unconfirmed[\s_0-9]+/i.test(entry)) continue;

        if (lower.endsWith('.crdownload')) {
          cleanName = entry.slice(0, -11);
        } else if (lower.endsWith('.part')) {
          cleanName = entry.slice(0, -5);
        } else if (lower.endsWith('.download')) {
          cleanName = entry.slice(0, -9);
        }

        if (cleanName) {
          const fullPath = path.join(this.downloadsDir, entry);
          let stat = null;
          try {
            stat = fs.statSync(fullPath);
          } catch {}

          if (stat) {
            const prev = this.activeDownloads.get(cleanName);
            const diskSize = stat.size || 0;
            const isRecentlyModified = (now - stat.mtimeMs) < 15000;
            const isGrowing = prev && (diskSize !== prev.diskSize);

            // Ignore stale, abandoned, or interrupted downloads from old sessions
            if (!prev && !isRecentlyModified) {
              continue;
            }

            // If tracked download hasn't changed size and has stopped updating for > 15s, drop it
            if (prev && !isGrowing && !isRecentlyModified) {
              continue;
            }

            currentActiveFiles.add(cleanName);

            // Query browser SQLite metadata when newly discovered, or periodically if totalBytes still 0
            let totalBytes = prev ? (prev.totalBytes || 0) : 0;
            let dbReceived = prev ? (prev.dbReceived || 0) : 0;
            let lastDbLookupAt = prev ? (prev.lastDbLookupAt || 0) : 0;

            const shouldLookupDb = (!prev) || (totalBytes <= 0 && (now - lastDbLookupAt) >= 1800) || (diskSize === 0 && (now - lastDbLookupAt) >= 1000);
            if (shouldLookupDb) {
              lastDbLookupAt = now;
              const meta = this.lookupBrowserDownloadMeta(cleanName, entry);
              if (meta) {
                if (meta.totalBytes > 0) totalBytes = meta.totalBytes;
                if (meta.receivedBytes > 0) dbReceived = meta.receivedBytes;
              }
            }

            const downloadedBytes = Math.max(diskSize, dbReceived);
            const percent = totalBytes > 0
              ? Math.min(99, Math.max(1, Math.round((downloadedBytes / totalBytes) * 100)))
              : null;

            // Compute smoothed speed (bytes/sec) via exponential moving average
            let speedBps = prev ? (prev.speedBps || 0) : 0;
            if (prev && prev.lastPollAt && now > prev.lastPollAt) {
              const dtSec = (now - prev.lastPollAt) / 1000;
              const deltaBytes = downloadedBytes - prev.size;
              if (dtSec >= 0.25 && deltaBytes >= 0) {
                const instantBps = deltaBytes / dtSec;
                speedBps = speedBps > 0 ? Math.round(speedBps * 0.65 + instantBps * 0.35) : Math.round(instantBps);
              }
            }

            const hasChanged = !prev || downloadedBytes !== prev.size || totalBytes !== prev.totalBytes || percent !== prev.percent;
            this.activeDownloads.set(cleanName, {
              filename: cleanName,
              rawEntry: entry,
              filePath: fullPath,
              size: downloadedBytes,
              diskSize,
              dbReceived,
              totalBytes,
              percent,
              speedBps,
              lastPollAt: now,
              lastDbLookupAt,
              startTime: prev ? prev.startTime : now
            });

            if (hasChanged) {
              this.emit('download-progress', {
                state: 'downloading',
                filename: cleanName,
                size: downloadedBytes,
                totalBytes,
                percent,
                speedBps,
                activeCount: currentActiveFiles.size
              });
            }
          }
        }
      }

      // Check for completed or abandoned downloads
      for (const [name, prevData] of this.activeDownloads.entries()) {
        if (!currentActiveFiles.has(name)) {
          const finalPath = path.join(this.downloadsDir, name);
          const completed = fs.existsSync(finalPath);

          this.activeDownloads.delete(name);

          if (completed) {
            let finalSize = prevData.totalBytes || prevData.size || 0;
            try {
              finalSize = fs.statSync(finalPath).size || finalSize;
            } catch {}

            this.emit('download-complete', {
              state: 'completed',
              filename: name,
              size: finalSize,
              totalBytes: finalSize,
              percent: 100
            });
          } else {
            if (!/^unconfirmed[\s_0-9]+/i.test(name)) {
              this.emit('download-cancelled', {
                state: 'cancelled',
                filename: name
              });
            }
          }
        }
      }

      return currentActiveFiles.size > 0;
    } catch {
      return false;
    }
  }

  stop() {
    this.isWatching = false;
    if (this.pollInterval) {
      clearTimeout(this.pollInterval);
      this.pollInterval = null;
    }
    if (this.watcher) {
      try {
        this.watcher.close();
      } catch {}
      this.watcher = null;
    }
    this.activeDownloads.clear();
  }
}

module.exports = DownloadWatcher;
module.exports.DownloadWatcher = DownloadWatcher;
module.exports.queryRecentChromiumDownloads = queryRecentChromiumDownloads;
