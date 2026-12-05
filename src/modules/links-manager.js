// =============================================================================
// MeNotch: Everyday Quick Links & Search Router (Clean Authentic Bookmarks)
// =============================================================================
const fs = require('fs');
const path = require('path');
let shell = null;
try {
  shell = require('electron').shell;
} catch {}

class LinksManager {
  constructor(userDataPath) {
    this.filePath = path.join(userDataPath, 'links.json');
    this.links = [
      { id: 'lnk_ytmusic', title: 'YT Music', url: 'https://music.youtube.com', icon: 'ytmusic' },
      { id: 'lnk_youtube', title: 'YouTube', url: 'https://youtube.com', icon: 'youtube' },
      { id: 'lnk_spotify', title: 'Spotify', url: 'https://open.spotify.com', icon: 'spotify' }
    ];
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        if (Array.isArray(raw)) {
          // Filter out any legacy promotional competitor links
          const unwanted = ['twocode', 'vayli'];
          const cleaned = raw.filter(l => !unwanted.some(u => (l.url || '').toLowerCase().includes(u)));
          if (cleaned.length > 0) {
            this.links = cleaned;
          }
        }
      }
    } catch (e) {
      console.warn('[LinksManager] Load failed, using clean defaults:', e.message);
    }
  }

  save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.links, null, 2), 'utf8');
    } catch {}
  }

  getLinks() {
    return this.links;
  }

  addLink(title, url, icon = '🔗') {
    let cleanUrl = String(url || '').trim();
    if (!cleanUrl) return this.links;
    if (!/^https?:\/\//i.test(cleanUrl)) {
      cleanUrl = 'https://' + cleanUrl;
    }

    let cleanTitle = String(title || '').trim();
    if (!cleanTitle) {
      try {
        const host = new URL(cleanUrl).hostname.replace(/^www\./i, '');
        if (host.includes('music.youtube')) cleanTitle = 'YT Music';
        else if (host.includes('youtube')) cleanTitle = 'YouTube';
        else if (host.includes('spotify')) cleanTitle = 'Spotify';
        else {
          const parts = host.split('.');
          cleanTitle = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
        }
      } catch {
        cleanTitle = cleanUrl;
      }
    }

    const newLink = {
      id: 'lnk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      title: cleanTitle,
      url: cleanUrl,
      icon: icon || '🔗'
    };
    this.links.push(newLink);
    this.save();
    return this.links;
  }

  deleteLink(id) {
    this.links = this.links.filter(l => l.id !== id);
    this.save();
    return this.links;
  }

  openUrl(url) {
    if (!url || typeof url !== 'string') return false;
    try {
      const parsed = new URL(url.trim());
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
        if (shell) shell.openExternal(parsed.href);
        return true;
      }
    } catch {}
    return false;
  }

  searchWeb(engine, query) {
    const q = encodeURIComponent(String(query || '').trim());
    const rawEngine = String(engine || 'google').toLowerCase().trim();
    const safeEngine = ['google', 'youtube', 'github', 'stackoverflow'].includes(rawEngine) ? rawEngine : 'google';
    let url = '';
    switch (safeEngine) {
      case 'youtube':
        url = `https://www.youtube.com/results?search_query=${q}`;
        break;
      case 'github':
        url = `https://github.com/search?q=${q}`;
        break;
      case 'stackoverflow':
        url = `https://stackoverflow.com/search?q=${q}`;
        break;
      case 'google':
      default:
        url = `https://www.google.com/search?q=${q}`;
        break;
    }
    if (shell) shell.openExternal(url);
    return url;
  }
}

module.exports = LinksManager;
