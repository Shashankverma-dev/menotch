// =============================================================================
// MeNotch: Local Offline File & Image Converter (Vayli-inspired)
// =============================================================================
const fs = require('fs');
const path = require('path');
const { nativeImage } = require('electron');

class FileConverter {
  constructor(userDataPath) {
    this.outputDir = path.join(userDataPath, 'converted');
    fs.mkdirSync(this.outputDir, { recursive: true });
  }

  /**
   * Converts and/or compresses an image file strictly on the local machine
   * @param {string} sourcePath - Absolute path to local image
   * @param {Object} options - { format: 'png'|'jpg'|'ico', quality: 1-100, maxWidth: number, maxKb: number }
   */
  async convertImage(sourcePath, options = {}) {
    if (!sourcePath || !fs.existsSync(sourcePath)) {
      throw new Error('Source file does not exist.');
    }

    const {
      format = 'png',
      quality = 85,
      maxWidth = null,
      maxKb = null
    } = options;

    let img = nativeImage.createFromPath(sourcePath);
    if (img.isEmpty()) {
      throw new Error('Unsupported image format or corrupt file.');
    }

    const originalStat = fs.statSync(sourcePath);
    const originalSize = originalStat.size;
    const originalSizeFormatted = this.formatSize(originalSize);

    // Apply scaling if requested
    const originalSizeObj = img.getSize();
    if (maxWidth && originalSizeObj.width > maxWidth) {
      const scale = maxWidth / originalSizeObj.width;
      const newHeight = Math.round(originalSizeObj.height * scale);
      img = img.resize({ width: maxWidth, height: newHeight, quality: 'best' });
    }

    let buffer;
    const allowedFormats = ['png', 'jpg', 'jpeg', 'ico'];
    const rawFormat = String(format || 'png').toLowerCase().trim();
    const targetExt = allowedFormats.includes(rawFormat) ? rawFormat : 'png';

    if (targetExt === 'jpg' || targetExt === 'jpeg') {
      const parsedQ = parseInt(quality, 10);
      let q = Math.max(10, Math.min(100, Number.isFinite(parsedQ) ? parsedQ : 85));
      buffer = img.toJPEG(q);

      // If user specified maximum KB squeeze, progressively drop quality
      if (maxKb && maxKb > 0) {
        const targetBytes = maxKb * 1024;
        while (buffer.length > targetBytes && q > 25) {
          q -= 15;
          buffer = img.toJPEG(q);
        }
      }
    } else if (targetExt === 'ico') {
      // Build a valid 22-byte ICO container (ICONDIR + ICONDIRENTRY) around the 32x32 PNG frame
      const iconImg = img.resize({ width: 32, height: 32 });
      const pngBuf = iconImg.toPNG();
      const header = Buffer.alloc(22);
      header.writeUInt16LE(0, 0);              // reserved
      header.writeUInt16LE(1, 2);              // type: 1 = icon
      header.writeUInt16LE(1, 4);              // image count
      header.writeUInt8(32, 6);                // width
      header.writeUInt8(32, 7);                // height
      header.writeUInt8(0, 8);                 // color palette
      header.writeUInt8(0, 9);                 // reserved
      header.writeUInt16LE(1, 10);             // planes
      header.writeUInt16LE(32, 12);            // bpp
      header.writeUInt32LE(pngBuf.length, 14); // bytes in resource
      header.writeUInt32LE(22, 18);            // image offset
      buffer = Buffer.concat([header, pngBuf]);
    } else {
      // Default PNG
      buffer = img.toPNG();
    }

    const baseName = path.parse(sourcePath).name;
    const destFileName = `${baseName}_converted.${targetExt === 'ico' ? 'ico' : targetExt}`;
    const destPath = path.join(this.outputDir, destFileName);

    await fs.promises.writeFile(destPath, buffer);

    const newStat = await fs.promises.stat(destPath);
    const newSize = newStat.size;
    const newSizeFormatted = this.formatSize(newSize);
    const reductionPercent = originalSize > 0
      ? Math.max(0, Math.round(((originalSize - newSize) / originalSize) * 100))
      : 0;

    return {
      success: true,
      destPath,
      fileName: destFileName,
      originalSizeFormatted,
      newSizeFormatted,
      reductionPercent,
      format: targetExt
    };
  }

  formatSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
}

module.exports = FileConverter;

