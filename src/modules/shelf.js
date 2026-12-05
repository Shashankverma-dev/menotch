// =============================================================================
// MeNotch: File Shelf & Format Converter (Vayli-inspired)
// =============================================================================
const fs = require('fs');
const path = require('path');
const { shell, nativeImage } = require('electron');

class FileShelf {
  constructor(userDataPath, onChangeCallback) {
    this.shelfDir = path.join(userDataPath, 'shelf');
    this.manifestFile = path.join(userDataPath, 'shelf_manifest.json');
    this.shelvesFile = path.join(userDataPath, 'shelf_categories.json');
    this.onChange = onChangeCallback || (() => {});
    this.files = [];
    this.shelves = [{ id: 'desk', name: 'Desk', removable: false }];

    fs.mkdirSync(this.shelfDir, { recursive: true });
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.manifestFile)) {
        const raw = JSON.parse(fs.readFileSync(this.manifestFile, 'utf8'));
        if (Array.isArray(raw)) {
          // Filter to items whose files still exist on disk
          this.files = raw.filter(item => fs.existsSync(item.path));
          let modified = false;
          this.files.forEach(item => {
            if (item && item.path && fs.existsSync(item.path)) {
              try {
                if (fs.statSync(item.path).isDirectory()) {
                  item.category = 'folder';
                  item.isDirectory = true;
                  item.ext = '';
                  return;
                }
              } catch {}
              const ext = (item.ext || path.extname(item.path).replace('.', '')).toLowerCase();
              const isImage = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.bmp', '.ico', '.heic'].includes('.' + ext);
              if (isImage) {
                item.category = 'image';
                if (!item.thumbnail || !item.thumbnail.startsWith('data:')) {
                  try {
                    const img = nativeImage.createFromPath(item.path);
                    if (!img.isEmpty()) {
                      item.thumbnail = img.resize({ width: 140, quality: 'good' }).toDataURL();
                      modified = true;
                    }
                  } catch {}
                }
              }
            }
          });
          if (modified) this.save();
        }
      }
    } catch (e) {
      this.files = [];
    }

    try {
      if (fs.existsSync(this.shelvesFile)) {
        const rawShelves = JSON.parse(fs.readFileSync(this.shelvesFile, 'utf8'));
        if (Array.isArray(rawShelves) && rawShelves.length > 0) {
          this.shelves = rawShelves;
        }
      }
    } catch (e) {
      this.shelves = [{ id: 'desk', name: 'Desk', removable: false }];
    }

    if (!this.shelves.some(s => s.id === 'desk')) {
      this.shelves.unshift({ id: 'desk', name: 'Desk', removable: false });
    }

    // Auto-seed genuine Vayli system files if shelf is empty
    if (this.files.length === 0) {
      const assetsDir = path.join(__dirname, '..', 'assets');
      this.addSampleVayliFiles(assetsDir);
    }
  }

  addSampleVayliFiles(assetsDir) {
    const candidateDirs = [
      assetsDir,
      path.join(__dirname, '..', 'assets'),
      path.join(__dirname, 'assets'),
      path.join(process.resourcesPath || '', 'assets'),
      path.join(process.resourcesPath || '', 'app.asar', 'src', 'assets')
    ].filter(Boolean);

    let foundDir = null;
    for (const d of candidateDirs) {
      if (fs.existsSync(path.join(d, 'vayli_extracted'))) {
        foundDir = path.join(d, 'vayli_extracted');
        break;
      }
    }

    if (!foundDir) return this.getFiles();

    const candidates = [
      path.join(foundDir, 'Vayli.Brand.bloom-dark.jpg'),
      path.join(foundDir, 'Vayli.Brand.mark-128.png'),
      path.join(foundDir, 'Vayli.Emoji.card_file_box_color.png'),
      path.join(foundDir, 'Vayli.Emoji.sparkles_color.png'),
      path.join(foundDir, 'Vayli.Pet.eye-areas.json'),
      path.join(foundDir, 'Vayli.Licenses.FluentEmoji-MIT.txt'),
      path.join(foundDir, 'WindowsBuddy.Fonts.Geist-Medium.ttf')
    ].filter(p => fs.existsSync(p));

    return this.addFiles(candidates);
  }

  save() {
    try {
      fs.writeFileSync(this.manifestFile, JSON.stringify(this.files, null, 2), 'utf8');
    } catch (e) {
      console.warn('[FileShelf] Failed to save manifest:', e.message);
    }
  }

  saveShelves() {
    try {
      fs.writeFileSync(this.shelvesFile, JSON.stringify(this.shelves, null, 2), 'utf8');
    } catch (e) {
      console.warn('[FileShelf] Failed to save shelves:', e.message);
    }
  }

  getShelves() {
    return this.shelves.map(s => ({
      ...s,
      count: this.files.filter(f => (f.shelf || 'desk') === s.id).length
    }));
  }

  createShelf(name) {
    const trimmed = String(name || '').trim();
    if (!trimmed) return this.getShelves();
    const id = 'shelf_' + Date.now();
    this.shelves.push({
      id,
      name: trimmed,
      removable: true
    });
    this.saveShelves();
    return this.getShelves();
  }

  removeShelf(shelfId) {
    if (!shelfId || shelfId === 'desk') return this.getShelves();
    this.shelves = this.shelves.filter(s => s.id !== shelfId);
    let modified = false;
    this.files.forEach(f => {
      if (f.shelf === shelfId) {
        f.shelf = 'desk';
        modified = true;
      }
    });
    this.saveShelves();
    if (modified) {
      this.save();
      this.onChange(this.getFiles());
    }
    return this.getShelves();
  }

  getFiles() {
    return this.files.map(item => {
      if (item && item.path && fs.existsSync(item.path)) {
        try {
          if (fs.statSync(item.path).isDirectory()) {
            item.category = 'folder';
            item.isDirectory = true;
            item.ext = '';
            return item;
          }
        } catch {}
        const ext = (item.ext || path.extname(item.path).replace('.', '')).toLowerCase();
        const isImage = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.bmp', '.ico', '.heic'].includes('.' + ext);
        if (isImage) {
          item.category = 'image';
          if (!item.thumbnail || !item.thumbnail.startsWith('data:')) {
            try {
              const img = nativeImage.createFromPath(item.path);
              if (!img.isEmpty()) {
                item.thumbnail = img.resize({ width: 140, quality: 'good' }).toDataURL();
              }
            } catch {}
          }
        }
      }
      return item;
    });
  }

  addFiles(filePaths, targetShelf = 'desk') {
    let addedCount = 0;
    const shelfId = targetShelf || 'desk';
    for (const filePath of filePaths) {
      if (!filePath || typeof filePath !== 'string' || !fs.existsSync(filePath)) continue;
      
      const stat = fs.statSync(filePath);
      const isFolder = stat.isDirectory();
      const ext = isFolder ? '' : path.extname(filePath).toLowerCase();
      const baseName = path.basename(filePath);
      
      // Prevent duplicates in the same shelf
      if (this.files.some(f => f.path === filePath && (f.shelf || 'desk') === shelfId)) continue;

      const isImage = !isFolder && ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.bmp', '.ico', '.heic'].includes(ext);
      const isFont = !isFolder && ['.ttf', '.otf', '.woff', '.woff2'].includes(ext);
      const isDocument = !isFolder && ['.pdf', '.doc', '.docx', '.txt', '.md', '.rtf', '.csv', '.xlsx', '.xls', '.ppt', '.pptx'].includes(ext);
      const isCode = !isFolder && ['.js', '.jsx', '.ts', '.tsx', '.py', '.dart', '.rs', '.go', '.html', '.css', '.json', '.xml', '.yaml', '.yml', '.sql', '.sh', '.ps1'].includes(ext);
      const isArchive = !isFolder && ['.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz'].includes(ext);
      const isAudio = !isFolder && ['.mp3', '.wav', '.flac', '.m4a', '.aac', '.ogg', '.wma'].includes(ext);
      const isVideo = !isFolder && ['.mp4', '.mkv', '.mov', '.avi', '.wmv', '.webm'].includes(ext);
      const isExe = !isFolder && ['.exe', '.msi', '.bat', '.cmd', '.dll'].includes(ext);

      const category = isFolder ? 'folder'
        : isImage ? 'image'
        : isFont ? 'font'
        : isDocument ? 'doc'
        : isCode ? 'code'
        : isArchive ? 'archive'
        : isAudio ? 'audio'
        : isVideo ? 'video'
        : isExe ? 'binary'
        : 'other';

      let thumbnail = '';
      if (isImage && stat.size < 25 * 1024 * 1024) {
        try {
          const img = nativeImage.createFromPath(filePath);
          if (!img.isEmpty()) {
            thumbnail = img.resize({ width: 140, quality: 'good' }).toDataURL();
          }
        } catch {}
      }

      this.files.unshift({
        id: 'file_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: baseName,
        path: filePath,
        size: isFolder ? 0 : stat.size,
        ext: ext.replace('.', ''),
        category,
        isDirectory: isFolder,
        thumbnail,
        addedAt: Date.now(),
        shelf: shelfId
      });
      addedCount++;
    }

    if (this.files.length > 50) {
      this.files = this.files.slice(0, 50);
    }

    if (addedCount > 0) {
      this.save();
      this.onChange(this.getFiles());
    }
    return this.getFiles();
  }

  removeFile(id) {
    this.files = this.files.filter(f => f.id !== id);
    this.save();
    const updated = this.getFiles();
    this.onChange(updated);
    return updated;
  }

  removeFiles(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return this.getFiles();
    const idSet = new Set(ids.map(String));
    this.files = this.files.filter(f => !idSet.has(String(f.id)));
    this.save();
    const updated = this.getFiles();
    this.onChange(updated);
    return updated;
  }

  clear(shelfId) {
    if (!shelfId || shelfId === 'all') {
      this.files = [];
    } else {
      this.files = this.files.filter(f => (f.shelf || 'desk') !== shelfId);
    }
    this.save();
    this.onChange(this.getFiles());
  }

  openFile(id) {
    const file = this.files.find(f => f.id === id);
    if (file && fs.existsSync(file.path)) {
      shell.openPath(file.path);
      return true;
    }
    return false;
  }

  showInFolder(id) {
    const file = this.files.find(f => f.id === id);
    if (file && fs.existsSync(file.path)) {
      shell.showItemInFolder(file.path);
      return true;
    }
    return false;
  }
}

module.exports = FileShelf;

