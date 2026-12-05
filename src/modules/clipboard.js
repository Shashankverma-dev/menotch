// =============================================================================
// MeNotch: Clipboard Manager with Privacy Filter (Vayli-inspired)
// =============================================================================
const { clipboard, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class ClipboardManager {
  constructor(userDataPath, onChangeCallback) {
    this.storageFile = path.join(userDataPath, 'clipboard_history.json');
    this.imagesDir = path.join(userDataPath, 'clipboard_images');
    try {
      if (!fs.existsSync(this.imagesDir)) fs.mkdirSync(this.imagesDir, { recursive: true });
    } catch {}
    this.onChange = onChangeCallback || (() => {});
    this.history = [];
    this.lastText = '';
    this.lastImageKey = '';
    this.lastImageRawFingerprint = '';
    this.pollIntervalMs = 1500;
    this.timer = null;
    this.saveTimer = null;
    this.maxItems = 30; // Lean cache: 30 items prevents memory bloat while preserving usability
    this.privacyFilterEnabled = true;

    this.load();
    this.cleanOrphanImages();
  }

  cleanOrphanImages() {
    try {
      if (!fs.existsSync(this.imagesDir)) return;
      const activePaths = new Set(
        this.history
          .filter(item => item.type === 'image' && item.imagePath)
          .map(item => path.resolve(item.imagePath))
      );
      const files = fs.readdirSync(this.imagesDir);
      for (const file of files) {
        const fullPath = path.resolve(this.imagesDir, file);
        if (!activePaths.has(fullPath)) {
          try { fs.unlinkSync(fullPath); } catch {}
        }
      }
    } catch {}
  }

  load() {
    try {
      if (fs.existsSync(this.storageFile)) {
        const data = JSON.parse(fs.readFileSync(this.storageFile, 'utf8'));
        if (Array.isArray(data)) {
          let modified = false;
          const trimmed = data.slice(0, this.maxItems);
          if (trimmed.length < data.length) modified = true;
          this.history = trimmed.map(item => {
            if (item) {
              // Clean legacy baked " · Just now" from dimensions
              if (item.dims && item.dims.includes('Just now')) {
                item.dims = item.dims.replace(/\s*·\s*Just now/gi, '').trim();
                modified = true;
              }
            }
            if (item && item.type === 'image') {
              let updated = false;
              // Strip massive raw base64 dataUrls to keep memory lean
              if (item.dataUrl && item.dataUrl.length > 3000) {
                // Ensure image bytes exist on disk in clipboard_images/
                if (!item.imagePath || !fs.existsSync(item.imagePath)) {
                  try {
                    const match = item.dataUrl.match(/^data:image\/[a-zA-Z]+;base64,(.+)$/);
                    if (match && match[1]) {
                      const imgBuf = Buffer.from(match[1], 'base64');
                      const imgFile = path.join(this.imagesDir, `${item.hash || Date.now()}.png`);
                      fs.writeFileSync(imgFile, imgBuf);
                      item.imagePath = imgFile;
                    }
                  } catch {}
                }
                delete item.dataUrl;
                updated = true;
              }
              // Reconstitute missing or stripped thumbnail from imagePath
              if ((!item.preview || !item.preview.startsWith('data:image')) && item.imagePath && fs.existsSync(item.imagePath)) {
                try {
                  const nativeImg = nativeImage.createFromPath(item.imagePath);
                  if (!nativeImg.isEmpty()) {
                    item.preview = nativeImg.resize({ width: 140, quality: 'good' }).toDataURL();
                    updated = true;
                  }
                } catch {}
              }
              if (updated) modified = true;
            }
            return item;
          });
          if (modified) {
            this.save();
          }
        }
      }
    } catch (e) {
      console.warn('[ClipboardManager] Failed to read history:', e.message);
      this.history = [];
    }
  }

  save() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      fs.promises.writeFile(this.storageFile, JSON.stringify(this.history, null, 2), 'utf8')
        .catch(e => console.warn('[ClipboardManager] Failed to save history:', e.message));
    }, 200);
  }

  isSensitive(text) {
    if (!this.privacyFilterEnabled || !text) return false;
    const trimmed = text.trim();

    // Check for SSH / Private keys / Certificates
    if (/-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/i.test(trimmed)) return true;
    if (/-----BEGIN CERTIFICATE-----/i.test(trimmed)) return true;

    // Check for AWS / Cloud tokens
    if (/AKIA[0-9A-Z]{16}/.test(trimmed)) return true; // AWS Access Key
    if (/ghp_[0-9a-zA-Z]{36}/.test(trimmed)) return true; // GitHub PAT
    if (/sk-[0-9a-zA-Z]{48}/.test(trimmed)) return true; // OpenAI API Key

    return false;
  }

  _computeRawImageFingerprint(formats) {
    try {
      const targetFmt = formats.find(f => f === 'image/png' || f === 'PNG') ||
        formats.find(f => f === 'image/jpeg' || f === 'CF_DIB' || f === 'CF_DIBV5');
      if (!targetFmt || typeof clipboard.readBuffer !== 'function') return null;
      const buf = clipboard.readBuffer(targetFmt);
      if (!buf || buf.length === 0) return null;
      const len = buf.length;
      const head = buf.subarray(0, Math.min(64, len));
      const midStart = Math.max(0, Math.floor(len / 2) - 32);
      const mid = buf.subarray(midStart, Math.min(midStart + 64, len));
      const tail = buf.subarray(Math.max(0, len - 64), len);
      const hash = crypto.createHash('md5').update(head).update(mid).update(tail).digest('hex');
      return `${targetFmt}:${len}:${hash}`;
    } catch {
      return null;
    }
  }

  setPollInterval(ms) {
    const nextMs = Math.max(1000, Math.min(10000, Number(ms) || 1500));
    if (this.pollIntervalMs === nextMs) return;
    this.pollIntervalMs = nextMs;
    if (this.timer) {
      this.stop();
      this.start();
    }
  }

  start() {
    if (this.timer) return;
    try {
      this.lastText = clipboard.readText();
      const initFormats = clipboard.availableFormats() || [];
      const initRawFp = this._computeRawImageFingerprint(initFormats);
      if (initRawFp) {
        this.lastImageRawFingerprint = initRawFp;
      } else {
        const initialImg = clipboard.readImage();
        if (!initialImg.isEmpty()) {
          const size = initialImg.getSize();
          if (size.width > 0 && size.height > 0) {
            const sample = initialImg.crop({ x: 0, y: 0, width: Math.min(size.width, 16), height: Math.min(size.height, 16) });
            const sampleBuf = sample.getBitmap();
            this.lastImageKey = `${size.width}x${size.height}_${crypto.createHash('md5').update(sampleBuf).digest('hex')}`;
          }
        }
      }
    } catch {}

    this.timer = setInterval(() => {
      try {
        const formats = clipboard.availableFormats();
        if (!formats || formats.length === 0) return;

        // 1. Text Check First (99% of copy events, ultra-cheap string check)
        const hasText = formats.some(f => f.includes('text') || f.includes('string') || f.includes('Unicode') || f.includes('CF_TEXT'));
        if (hasText) {
          const text = clipboard.readText();
          if (text && text !== this.lastText) {
            this.lastText = text;
            if (this.isSensitive(text)) return;
            if (text.trim().length > 0 && text.length < 500000) {
              this.addText(text);
              return; // Done! Skip all image processing
            }
          }
        }

        // 2. Zero-Decode Image Fingerprint Check (Eliminates 8-33MB/tick Skia bitmap allocations!)
        const hasImage = formats.some(f => f === 'image/png' || f === 'image/jpeg' || f.includes('PNG') || (f.includes('image') && !f.includes('text')));
        if (hasImage) {
          const rawFp = this._computeRawImageFingerprint(formats);
          if (rawFp && rawFp === this.lastImageRawFingerprint) {
            return; // Unchanged clipboard image -> 0 Skia decode, 0 RAM allocation!
          }
          const img = clipboard.readImage();
          if (!img.isEmpty()) {
            const size = img.getSize();
            if (size.width > 0 && size.height > 0) {
              const cropW = Math.min(size.width, 16);
              const cropH = Math.min(size.height, 16);
              const sample = img.crop({ x: 0, y: 0, width: cropW, height: cropH });
              const sampleBuf = sample.getBitmap();
              const quickKey = `${size.width}x${size.height}_${crypto.createHash('md5').update(sampleBuf).digest('hex')}`;
              if (rawFp) this.lastImageRawFingerprint = rawFp;
              if (quickKey !== this.lastImageKey) {
                this.lastImageKey = quickKey;
                const pngBuf = img.toPNG();
                this.addImage(img, pngBuf, quickKey);
              }
            }
          }
        }
      } catch (e) {
        // clipboard locked by another application
      }
    }, this.pollIntervalMs);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  addText(text) {
    const hash = crypto.createHash('md5').update(text).digest('hex');
    // Remove if already exists to float to top
    this.history = this.history.filter(item => item.hash !== hash);

    const isUrl = /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(text.trim());
    const isCode = /[{};<>()=>\[\]]/.test(text) && text.includes('\n');
    const linesCount = text.split('\n').length;

    const newItem = {
      id: 'clip_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      hash,
      name: isUrl ? 'Web Link' : (isCode ? 'Code' : 'Text'),
      text,
      preview: text.length > 280 ? text.slice(0, 280) + '...' : text,
      dims: isUrl ? `${text.length} chars` : (isCode ? `${linesCount} lines` : `${text.length} chars`),
      length: text.length,
      lines: linesCount,
      type: isUrl ? 'link' : isCode ? 'code' : 'text',
      timestamp: Date.now()
    };

    this.history.unshift(newItem);

    if (this.history.length > this.maxItems) {
      this.history = this.history.slice(0, this.maxItems);
    }

    this.save();
    this.onChange(this.getHistory(), newItem);
  }

  addImage(img, pngBuf, hash) {
    const size = img.getSize();
    const finalPng = pngBuf || img.toPNG();
    const finalHash = hash || crypto.createHash('md5').update(finalPng).digest('hex');
    this.history = this.history.filter(item => item.hash !== finalHash);

    const sizeKb = (finalPng.length / 1024).toFixed(1) + ' KB';

    // Persist full-resolution image to individual disk cache file asynchronously
    const imagePath = path.join(this.imagesDir, `${finalHash}.png`);
    fs.promises.writeFile(imagePath, finalPng).catch(() => {});

    // Create lightweight 140px thumbnail for fast UI previews without memory bloat
    let thumbDataUrl = '';
    try {
      const thumb = img.resize({ width: 140, quality: 'good' });
      thumbDataUrl = thumb.toDataURL();
    } catch {
      thumbDataUrl = img.toDataURL();
    }

    const newItem = {
      id: 'clip_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      hash: finalHash,
      name: 'Image',
      text: `[Image ${size.width} × ${size.height}]`,
      preview: thumbDataUrl,
      dims: `${size.width} × ${size.height} px`,
      size: sizeKb,
      type: 'image',
      imagePath: imagePath,
      timestamp: Date.now()
    };

    this.history.unshift(newItem);

    if (this.history.length > this.maxItems) {
      this.history = this.history.slice(0, this.maxItems);
    }

    this.save();
    this.onChange(this.getHistory(), newItem);
  }

  getHistory() {
    return this.history.map(item => {
      if (item && item.type === 'image') {
        // If preview thumbnail is missing, dynamically generate it from imagePath on disk
        if ((!item.preview || !item.preview.startsWith('data:image')) && item.imagePath && fs.existsSync(item.imagePath)) {
          try {
            const nativeImg = nativeImage.createFromPath(item.imagePath);
            if (!nativeImg.isEmpty()) {
              item.preview = nativeImg.resize({ width: 140, quality: 'good' }).toDataURL();
            }
          } catch (e) {}
        }
      }
      return item;
    });
  }

  copy(id) {
    const item = this.history.find(h => h.id === id);
    if (item) {
      if (item.type === 'image') {
        try {
          let img = null;
          if (item.imagePath && fs.existsSync(item.imagePath)) {
            img = nativeImage.createFromPath(item.imagePath);
          } else if (item.dataUrl) {
            img = nativeImage.createFromDataURL(item.dataUrl);
          }
          if (img && !img.isEmpty()) {
            const pngBuf = img.toPNG();
            this.lastImageKey = crypto.createHash('md5').update(pngBuf).digest('hex');
            clipboard.writeImage(img);
            return true;
          }
        } catch (e) {
          console.error('[ClipboardManager] Failed to write image to clipboard:', e.message);
        }
      }
      this.lastText = item.text || '';
      clipboard.writeText(item.text || '');
      return true;
    }
    return false;
  }

  copyRaw(text, dataUrl) {
    if (dataUrl) {
      try {
        const img = nativeImage.createFromDataURL(dataUrl);
        if (!img.isEmpty()) {
          const pngBuf = img.toPNG();
          this.lastImageKey = crypto.createHash('md5').update(pngBuf).digest('hex');
          clipboard.writeImage(img);
          return true;
        }
      } catch (e) {
        console.error('[ClipboardManager] Failed to write raw image to clipboard:', e.message);
      }
    }
    this.lastText = text || '';
    clipboard.writeText(text || '');
    return true;
  }

  togglePin(id) {
    const item = this.history.find(h => h.id === id);
    if (item) {
      item.pinned = !item.pinned;
      this.history.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
      this.save();
      this.onChange(this.getHistory());
      return item.pinned;
    }
    return false;
  }

  deleteItem(id) {
    const item = this.history.find(h => h.id === id);
    if (item && item.type === 'image' && item.imagePath) {
      const isShared = this.history.some(h => h.id !== id && h.imagePath === item.imagePath);
      if (!isShared && fs.existsSync(item.imagePath)) {
        try { fs.unlinkSync(item.imagePath); } catch {}
      }
    }
    this.history = this.history.filter(h => h.id !== id);
    this.save();
    this.onChange(this.getHistory());
  }

  clear() {
    // Preserves pinned items, exactly like Vayli
    const toRemove = this.history.filter(h => !h.pinned);
    for (const item of toRemove) {
      if (item.type === 'image' && item.imagePath) {
        const isShared = this.history.some(h => h.pinned && h.imagePath === item.imagePath);
        if (!isShared && fs.existsSync(item.imagePath)) {
          try { fs.unlinkSync(item.imagePath); } catch {}
        }
      }
    }
    this.history = this.history.filter(h => h.pinned);
    this.save();
    this.onChange(this.getHistory());
  }
}

module.exports = ClipboardManager;

