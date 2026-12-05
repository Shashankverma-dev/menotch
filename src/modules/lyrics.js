// =============================================================================
// MeNotch: Live Synced Lyrics Engine (TwoCode LRCLIB + NetEase - 100% Free)
// =============================================================================
const { net } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const API = 'https://lrclib.net/api';
const NETEASE = 'https://music.163.com/api';

class LyricsManager {
  constructor(userDataPath) {
    this.cacheDir = path.join(userDataPath, 'lyrics');
    this.memory = new Map();
    this.asking = new Map();

    try {
      if (!fs.existsSync(this.cacheDir)) {
        fs.mkdirSync(this.cacheDir, { recursive: true });
      }
    } catch {}
  }

  setMemoryCache(key, data) {
    if (this.memory.size >= 100) {
      const oldestKey = this.memory.keys().next().value;
      if (oldestKey) this.memory.delete(oldestKey);
    }
    this.memory.set(key, data);
  }

  keyOf(q) {
    return crypto.createHash('sha1')
      .update([q.title || '', q.artist || '', Math.round(q.duration || 0)].join('|').toLowerCase())
      .digest('hex')
      .slice(0, 24);
  }

  parseLRC(lrc) {
    if (!lrc) return [];
    const lines = [];
    for (const raw of String(lrc).split(/\r?\n/)) {
      const stamps = [...raw.matchAll(/\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g)];
      if (!stamps.length) continue;
      const text = raw.replace(/\[[^\]]*\]/g, '').trim();
      if (!text) continue;
      for (const m of stamps) {
        const ms = Math.round((Number(m[1]) * 60 + Number(m[2].replace(':', '.'))) * 1000);
        lines.push({ t: ms, text });
      }
    }
    return lines.sort((a, b) => a.t - b.t);
  }

  cleanTitle(s) {
    return String(s || '').toLowerCase()
      .replace(/\s*[([][^)\]]*\b(feat|ft|with|remaster(ed)?|live|version|edit|mix|mono|stereo|deluxe|bonus|from)\b[^)\]]*[)\]]/g, '')
      .replace(/\s+[-–—]\s+.*\b(remaster(ed)?|live|version|edit|mix|mono|stereo|single|from)\b.*$/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  cleanArtist(s) {
    return String(s || '').toLowerCase().split(/\s*(?:,|&|\/|;|\bx\b|\bfeat\.?|\bft\.?|\bwith\b)\s*/)[0].trim();
  }

  async fetchJson(url) {
    const r = await net.fetch(url, {
      headers: { 'User-Agent': 'MeNotch (Windows; Dynamic Island)' },
      signal: AbortSignal.timeout(8000)
    });
    if (r.status === 404) return null;
    if (!r.ok) return null;
    return r.json();
  }

  async getLyrics(query) {
    if (!query || !query.title) return { lines: [] };
    const key = this.keyOf(query);

    // Memory cache
    if (this.memory.has(key)) return this.memory.get(key);

    // Disk cache
    const diskFile = path.join(this.cacheDir, `${key}.json`);
    try {
      if (fs.existsSync(diskFile)) {
        const cached = JSON.parse(fs.readFileSync(diskFile, 'utf8'));
        this.setMemoryCache(key, cached);
        return cached;
      }
    } catch {}

    // Deduplicate in-flight requests
    if (this.asking.has(key)) {
      return this.asking.get(key);
    }

    const promise = (async () => {
      try {
        // 1. Try exact match from LRCLIB
        const params = new URLSearchParams({ track_name: query.title, artist_name: query.artist || '' });
        if (query.album) params.set('album_name', query.album);
        if (query.duration) params.set('duration', String(Math.round(query.duration)));

        let data = await this.fetchJson(`${API}/get?${params}`).catch(() => null);

        // 2. Try search if not exact
        if (!data || (!data.syncedLyrics && !data.plainLyrics)) {
          const sTitle = this.cleanTitle(query.title);
          const sArtist = this.cleanArtist(query.artist);
          const sParams = new URLSearchParams({ track_name: sTitle, artist_name: sArtist });
          const searchResults = await this.fetchJson(`${API}/search?${sParams}`).catch(() => null);
          if (Array.isArray(searchResults) && searchResults.length > 0) {
            data = searchResults[0];
          }
        }

        let lines = [];
        if (data?.syncedLyrics) {
          lines = this.parseLRC(data.syncedLyrics);
        } else if (data?.plainLyrics) {
          lines = data.plainLyrics.split(/\r?\n/).filter(l => l.trim().length > 0).map((text, idx) => ({
            t: idx * 4000,
            text
          }));
        }

        const result = {
          key,
          title: query.title,
          artist: query.artist,
          synced: !!data?.syncedLyrics,
          lines
        };

        this.setMemoryCache(key, result);
        try {
          fs.writeFileSync(diskFile, JSON.stringify(result, null, 2), 'utf8');
        } catch {}

        return result;
      } catch (err) {
        console.warn('[LyricsManager] Search failed:', err.message);
        return { key, lines: [] };
      } finally {
        this.asking.delete(key);
      }
    })();

    this.asking.set(key, promise);
    return promise;
  }

  getCurrentLine(lines, positionMs) {
    if (!Array.isArray(lines) || lines.length === 0) return null;
    let current = null;
    for (const line of lines) {
      if (line.t <= positionMs) {
        current = line;
      } else {
        break;
      }
    }
    return current ? current.text : null;
  }
}

module.exports = LyricsManager;

