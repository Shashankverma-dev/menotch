/**
 * =============================================================================
 * NotchPixel Search Engine (Reverse-Engineered Architecture & Implementation)
 * =============================================================================
 * 
 * Reconstructed from binary reverse engineering of:
 * - NotchPixel.Configuration.SettingsWindow (Search, SearchBox, SearchResults, IndexRow)
 * - NotchPixel.Services.WeatherService (SearchAsync, SearchWith, CreateSearchClient)
 * - NotchPixel.Services.LyricsService & NotchPixel.Core.Media (LyricsQuery, ParseLrclibSearch)
 * - NotchPixel.Core.Agents (AgentTool, AgentActivity, AgentTranscript)
 * - NotchPixel.Services.ClipboardService & IslandRenderer (InFilter, DrawClipFilters)
 * 
 * Author: Antigravity AI Pair Programmer
 * Date: 2026-11-07
 * =============================================================================
 */

// -----------------------------------------------------------------------------
// 1. Settings & Feature Search Index (NotchPixel.Configuration.SettingsWindow)
// -----------------------------------------------------------------------------
class SettingsSearchIndex {
  constructor() {
    /** @type {Array<{ page: string, title: string, desc: string, target: any, tags: string[] }>} */
    this.items = [];
    this.currentPage = null;
  }

  /**
   * Set current page / section scope (corresponds to NotchPixel's _indexPage)
   * @param {string} page
   */
  setPage(page) {
    this.currentPage = page;
  }

  /**
   * Clears the index (corresponds to SearchIndex.Clear() in SettingsWindow.Build)
   */
  clear() {
    this.items = [];
    this.currentPage = null;
  }

  /**
   * Indexes a row item into the search index.
   * Matches NotchPixel: IndexRow(string label, string desc, UIElement row)
   * @param {string} label Title / label of setting or control
   * @param {string} [desc=''] Description or helper text
   * @param {any} [target=null] Target element, ID, or callback action
   * @param {string[]} [tags=[]] Additional search synonyms / keywords
   */
  indexRow(label, desc = '', target = null, tags = []) {
    const page = this.currentPage || 'General';
    if (!label || typeof label !== 'string' || label.trim().length === 0) {
      return;
    }

    this.items.push({
      page: page.trim(),
      title: label.trim(),
      desc: (desc || '').trim(),
      target,
      tags: Array.isArray(tags) ? tags.map(t => String(t).toLowerCase().trim()) : []
    });
  }

  /**
   * Internal string containment helper.
   * Corresponds to NotchPixel's compiled local helper: <Search>g__Has|276_0
   * (str.Contains(query, StringComparison.OrdinalIgnoreCase))
   * @private
   */
  _has(haystack, needle) {
    if (!haystack || !needle) return false;
    return haystack.toLowerCase().includes(needle.toLowerCase());
  }

  /**
   * Executes multi-word search over the index.
   * Corresponds to NotchPixel's:
   *   words = query.Split(' ', StringSplitOptions.RemoveEmptyEntries)
   *   filtered = SearchIndex.Where(e => words.All(w => Has(e.Item2, w) || Has(e.Item3, w) || Has(T(e.Item1), w)))
   *   sorted = filtered.OrderBy(e => Has(e.Item2, query))
   *   result = sorted.Take(40)
   * 
   * @param {string} query Search input string
   * @param {number} [limit=40] Maximum results (NotchPixel uses 40)
   * @returns {{
   *   query: string,
   *   words: string[],
   *   count: number,
   *   countBadge: string,
   *   subtitle: string,
   *   results: Array<{ page: string, title: string, desc: string, target: any, score: number }>
   * }}
   */
  search(query, limit = 40) {
    const raw = (query || '').trim();
    if (!raw) {
      return {
        query: '',
        words: [],
        count: 0,
        countBadge: '0 settings',
        subtitle: 'Type to search settings...',
        results: []
      };
    }

    // Tokenize query words by spaces
    const words = raw.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      return {
        query: raw,
        words: [],
        count: 0,
        countBadge: '0 settings',
        subtitle: 'Type to search settings...',
        results: []
      };
    }

    // Filter: Every word in the query must match at least one attribute of the item
    const matched = [];
    for (const item of this.items) {
      const allWordsMatch = words.every(word => {
        return (
          this._has(item.title, word) ||
          this._has(item.desc, word) ||
          this._has(item.page, word) ||
          item.tags.some(tag => this._has(tag, word))
        );
      });

      if (allWordsMatch) {
        // Calculate relevance score
        let score = 0;
        const lowerRaw = raw.toLowerCase();
        const lowerTitle = item.title.toLowerCase();

        // Exact full query match in title
        if (lowerTitle === lowerRaw) {
          score += 100;
        } else if (lowerTitle.startsWith(lowerRaw)) {
          score += 60;
        } else if (this._has(item.title, raw)) {
          score += 40;
        }

        // Title matches first word
        if (words.length > 0 && this._has(item.title, words[0])) {
          score += 20;
        }

        // Tag exact matches
        if (item.tags.includes(lowerRaw)) {
          score += 25;
        }

        // Page title matches
        if (this._has(item.page, raw)) {
          score += 15;
        }

        matched.push({
          item,
          score
        });
      }
    }

    // Sort by score descending (Title matches bubble up)
    matched.sort((a, b) => b.score - a.score);

    // Bound to limit (NotchPixel Take(40))
    const paged = matched.slice(0, limit);
    const count = paged.length;

    // NotchPixel verbatim format strings:
    // count == 1 -> "1 setting"
    // count > 1 -> "{count} settings"
    // header subtitle -> "{count} for “{query}”"
    // count == 0 -> "Nothing matches “{query}”"
    const countBadge = count === 1 ? '1 setting' : `${count} settings`;
    const subtitle = count > 0 
      ? `${count} for “${raw}”`
      : `Nothing matches “${raw}”`;

    return {
      query: raw,
      words,
      count,
      countBadge,
      subtitle,
      results: paged.map(m => ({
        ...m.item,
        score: m.score
      }))
    };
  }
}

// -----------------------------------------------------------------------------
// 2. City Geocoding Search (NotchPixel.Services.WeatherService)
// -----------------------------------------------------------------------------
class WeatherGeocodingSearch {
  /**
   * @param {Object} [options]
   * @param {string} [options.userAgent] Custom User-Agent (NotchPixel sets 'NotchPixel/0.5 (+https://notchpixel.com)')
   * @param {number} [options.timeoutMs=10000] HTTP timeout in ms (NotchPixel sets 10 seconds)
   */
  constructor(options = {}) {
    this.userAgent = options.userAgent || 'MeNotch/1.0 (+https://github.com/MeNotch)';
    this.timeoutMs = options.timeoutMs || 10000;
  }

  /**
   * Searches for matching cities around the globe using Open-Meteo Geocoding API.
   * Matches NotchPixel: WeatherService.SearchAsync & SearchWith
   * 
   * @param {string} query City name or search string
   * @param {number} [count=8] Number of matches to return (NotchPixel passes count=8)
   * @param {string} [language='en'] 2-letter ISO language code (NotchPixel uses CurrentUICulture.TwoLetterISOLanguageName)
   * @returns {Promise<Array<{
   *   id: number,
   *   name: string,
   *   latitude: number,
   *   longitude: number,
   *   elevation: number,
   *   country: string,
   *   countryCode: string,
   *   admin1: string,
   *   displayName: string
   * }>>}
   */
  async searchCity(query, count = 8, language = 'en') {
    if (!query || typeof query !== 'string') return [];

    // NotchPixel sanitization: text.Split(',')[0].Trim()
    const cleanName = query.split(',')[0].trim();
    if (cleanName.length < 2) {
      return [];
    }

    const lang = (language || 'en').slice(0, 2).toLowerCase();
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanName)}&count=${count}&language=${lang}&format=json`;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      const res = await fetch(url, {
        headers: {
          'User-Agent': this.userAgent,
          'Accept': 'application/json'
        },
        signal: controller.signal
      });
      clearTimeout(timer);

      if (!res.ok) {
        throw new Error(`Open-Meteo Geocoding API responded with HTTP ${res.status}`);
      }

      const data = await res.json();
      if (!data || !Array.isArray(data.results)) {
        return [];
      }

      return data.results.map(r => ({
        id: r.id,
        name: r.name,
        latitude: r.latitude,
        longitude: r.longitude,
        elevation: r.elevation || 0,
        country: r.country || '',
        countryCode: r.country_code || '',
        admin1: r.admin1 || '',
        displayName: [r.name, r.admin1, r.country].filter(Boolean).join(', ')
      }));
    } catch (err) {
      console.warn('[WeatherGeocodingSearch] Error querying Open-Meteo:', err.message);
      return [];
    }
  }
}

// -----------------------------------------------------------------------------
// 3. Lyrics & Track Search (NotchPixel.Services.LyricsService & LRCLIB)
// -----------------------------------------------------------------------------
class LyricsSearchQuery {
  /**
   * Constructs the API path for LRCLIB querying.
   * Matches NotchPixel: LyricsQuery.PathFor(bool lookup, TimeSpan duration)
   * 
   * @param {Object} params
   * @param {string} params.title
   * @param {string} params.artist
   * @param {string} [params.album]
   * @param {number} [params.durationSeconds] Duration in seconds
   * @param {boolean} [lookup=true] True for exact get, False for search fallback
   */
  static pathFor({ title, artist, album, durationSeconds }, lookup = true) {
    const e = encodeURIComponent;
    if (lookup) {
      let path = `get?artist_name=${e(artist || '')}&track_name=${e(title || '')}`;
      if (album && album.length > 0) {
        path += `&album_name=${e(album)}`;
      }
      if (durationSeconds && durationSeconds > 0) {
        path += `&duration=${Math.round(durationSeconds)}`;
      }
      return path;
    } else {
      return `search?track_name=${e(title || '')}&artist_name=${e(artist || '')}`;
    }
  }

  /**
   * Parses LRCLIB search candidates and finds the candidate with closest duration.
   * Matches NotchPixel: NotchPixel.Core.Media.Lyrics.ParseLrclibSearch
   * 
   * @param {Array<Object>} candidates Array of track items returned from /search
   * @param {number} [targetDuration] Expected duration in seconds
   * @returns {Object|null}
   */
  static selectBestMatch(candidates, targetDuration = 0) {
    if (!Array.isArray(candidates) || candidates.length === 0) return null;

    let bestItem = null;
    let minDiff = Infinity;

    for (const item of candidates) {
      if (!item.syncedLyrics && !item.plainLyrics) continue;

      if (targetDuration > 0 && typeof item.duration === 'number') {
        const diff = Math.abs(item.duration - targetDuration);
        if (diff < minDiff) {
          minDiff = diff;
          bestItem = item;
        }
      } else if (!bestItem) {
        bestItem = item;
      }
    }

    return bestItem || candidates[0];
  }
}

// -----------------------------------------------------------------------------
// 4. Agent Tool & Transcript Search Tracker (NotchPixel.Core.Agents)
// -----------------------------------------------------------------------------
class AgentSearchTracker {
  static SEARCH_TOOLS = new Set([
    'codebase_search',
    'grep_search',
    'find_by_name',
    'search_files',
    'search_web',
    'web_search'
  ]);

  /**
   * Checks if an agent tool is a search operation.
   * Matches NotchPixel: AgentTool.Of & AgentTranscript.StepKind
   * @param {string} toolName
   * @returns {boolean}
   */
  static isSearchTool(toolName) {
    if (!toolName) return false;
    return this.SEARCH_TOOLS.has(toolName.toLowerCase().trim());
  }

  /**
   * Formats search activity count for Island HUD.
   * Matches NotchPixel user strings: "1 search", "{0} searches", "Searching the code"
   * @param {number} count
   * @returns {string}
   */
  static formatSearchTally(count) {
    if (count <= 0) return 'No searches';
    if (count === 1) return '1 search';
    return `${count} searches`;
  }
}

// -----------------------------------------------------------------------------
// 5. Universal Command Palette & Search Coordinator
// -----------------------------------------------------------------------------
class UniversalSearchCoordinator {
  /**
   * @param {Object} options
   * @param {SettingsSearchIndex} options.settingsIndex
   * @param {WeatherGeocodingSearch} options.weatherSearch
   * @param {Array<Object>} [options.staticCatalog=[]]
   */
  constructor({ settingsIndex, weatherSearch, staticCatalog = [] }) {
    this.settingsIndex = settingsIndex || new SettingsSearchIndex();
    this.weatherSearch = weatherSearch || new WeatherGeocodingSearch();
    this.staticCatalog = staticCatalog;
  }

  /**
   * Evaluates inline math expressions (e.g., 25*4, sqrt(144), 1024/8)
   * @param {string} expr
   * @returns {string|null}
   */
  evaluateMath(expr) {
    if (!expr || expr.length < 2) return null;
    const clean = expr.trim().replace(/×/g, '*').replace(/÷/g, '/');
    if (!/^[0-9\.\s\+\-\*\/\(\)\^\%sqrtcossinabs]+$/i.test(clean)) return null;
    try {
      const sanitized = clean
        .replace(/sqrt\(/gi, 'Math.sqrt(')
        .replace(/cos\(/gi, 'Math.cos(')
        .replace(/sin\(/gi, 'Math.sin(')
        .replace(/abs\(/gi, 'Math.abs(')
        .replace(/\^/g, '**');
      const res = Function(`"use strict"; return (${sanitized})`)();
      if (typeof res === 'number' && !isNaN(res) && isFinite(res)) {
        return Number.isInteger(res) ? res.toString() : res.toFixed(4).replace(/\.?0+$/, '');
      }
    } catch { }
    return null;
  }

  /**
   * Unified search across settings, system commands, math, weather, and web fallbacks.
   * @param {string} query
   * @param {Object} [options]
   * @param {Array<Object>} [options.clipboardClips=[]]
   * @param {boolean} [options.includeWeather=true]
   * @returns {Promise<Array<{
   *   id: string,
   *   title: string,
   *   subtitle: string,
   *   badge: string,
   *   action: Function,
   *   icon?: string
   * }>>}
   */
  async searchAll(query, { clipboardClips = [], includeWeather = true } = {}) {
    const raw = (query || '').trim();
    const items = [];

    // 1. Math Evaluation
    const mathVal = this.evaluateMath(raw);
    if (mathVal !== null) {
      items.push({
        id: 'math-result',
        title: `= ${mathVal}`,
        subtitle: `Calculation for "${raw}" — Click to copy result`,
        badge: 'math',
        action: () => {
          if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText(mathVal);
          }
        }
      });
    }

    if (!raw) {
      // Return default top items
      return items.concat(this.staticCatalog.slice(0, 10));
    }

    const qLower = raw.toLowerCase();

    // 2. Settings Search Index (NotchPixel multi-word search)
    const settingsResults = this.settingsIndex.search(raw, 6);
    for (const s of settingsResults.results) {
      items.push({
        id: `setting-${s.page}-${s.title}`,
        title: s.title,
        subtitle: `${s.page} • ${s.desc || 'Settings option'}`,
        badge: 'setting',
        target: s.target,
        page: s.page,
        action: () => {
          if (typeof s.target === 'function') {
            s.target();
          }
        }
      });
    }

    // 3. Static Commands / Apps Catalog Matching
    const catalogMatches = this.staticCatalog.filter(it => {
      return (
        it.title.toLowerCase().includes(qLower) ||
        (it.subtitle && it.subtitle.toLowerCase().includes(qLower)) ||
        (it.badge && it.badge.toLowerCase().includes(qLower))
      );
    });
    items.push(...catalogMatches);

    // 4. Clipboard History Search
    if (Array.isArray(clipboardClips) && clipboardClips.length > 0) {
      const clipMatches = clipboardClips
        .filter(c => c.text && c.text.toLowerCase().includes(qLower))
        .slice(0, 3)
        .map(c => ({
          id: `clip-${c.id || Math.random()}`,
          title: c.text.slice(0, 60).trim(),
          subtitle: `Clipboard (${c.timeAgo || 'recent'}) — Click to copy`,
          badge: 'clip',
          action: () => {
            if (typeof navigator !== 'undefined' && navigator.clipboard) {
              navigator.clipboard.writeText(c.text);
            }
          }
        }));
      items.push(...clipMatches);
    }

    // 5. Open-Meteo Weather City Search (if query starts with weather or matches 3+ letters)
    if (includeWeather && (qLower.startsWith('weather ') || raw.length >= 3)) {
      const cityQuery = qLower.startsWith('weather ') ? raw.slice(8).trim() : raw;
      if (cityQuery.length >= 2) {
        try {
          const cities = await this.weatherSearch.searchCity(cityQuery, 3);
          for (const city of cities) {
            items.push({
              id: `weather-city-${city.id}`,
              title: `${city.name} (${city.country})`,
              subtitle: `Location: ${city.displayName} [${city.latitude.toFixed(2)}, ${city.longitude.toFixed(2)}]`,
              badge: 'weather',
              action: () => {
                console.log('Selected weather city:', city);
              }
            });
          }
        } catch {}
      }
    }

    // 6. Web & URL Search Fallback
    const isUrl = /^https?:\/\//i.test(raw) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(raw);
    if (isUrl) {
      const targetUrl = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      items.push({
        id: 'web-direct',
        title: `Open URL: ${raw}`,
        subtitle: targetUrl,
        badge: 'web',
        action: () => {
          if (typeof window !== 'undefined' && window.open) {
            window.open(targetUrl, '_blank');
          }
        }
      });
    }

    items.push({
      id: 'web-google',
      title: `Search Google for "${raw}"`,
      subtitle: `https://www.google.com/search?q=${encodeURIComponent(raw)}`,
      badge: 'web',
      action: () => {
        const u = `https://www.google.com/search?q=${encodeURIComponent(raw)}`;
        if (typeof window !== 'undefined' && window.open) window.open(u, '_blank');
      }
    });

    return items;
  }
}

// CommonJS & Browser Export
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SettingsSearchIndex,
    WeatherGeocodingSearch,
    LyricsSearchQuery,
    AgentSearchTracker,
    UniversalSearchCoordinator
  };
} else if (typeof window !== 'undefined') {
  window.NotchPixelSearch = {
    SettingsSearchIndex,
    WeatherGeocodingSearch,
    LyricsSearchQuery,
    AgentSearchTracker,
    UniversalSearchCoordinator
  };
}
