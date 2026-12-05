// =============================================================================
// MeNotch: Calendar & Agenda Manager (100% Real User Schedule · Zero Mock Data)
// =============================================================================
const fs = require('fs');
const path = require('path');

class CalendarManager {
  constructor(userDataPath) {
    this.storageFile = path.join(userDataPath, 'calendar_events.json');
    this.events = [];
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.storageFile)) {
        const data = JSON.parse(fs.readFileSync(this.storageFile, 'utf8'));
        if (Array.isArray(data)) {
          // Purge legacy mock items if any exist
          const mockIds = ['cal_1', 'cal_2', 'cal_3'];
          this.events = data.filter(e => !mockIds.includes(e.id));
          return;
        }
      }
    } catch (e) {
      console.warn('[CalendarManager] Failed to load events:', e.message);
    }

    // Default: Clean empty agenda (100% user-driven)
    this.events = [];
    this.save();
  }

  save() {
    try {
      fs.writeFileSync(this.storageFile, JSON.stringify(this.events, null, 2), 'utf8');
    } catch (e) {
      console.warn('[CalendarManager] Failed to save events:', e.message);
    }
  }

  getEvents() {
    const now = Date.now();
    // Sort upcoming first
    this.events.sort((a, b) => a.timestamp - b.timestamp);
    
    // Add dynamic relative time string
    return this.events.map(ev => {
      const diffMs = ev.timestamp - now;
      let relativeStr = '';
      if (diffMs < 0) {
        relativeStr = 'Passed';
      } else if (diffMs < 60 * 1000) {
        relativeStr = 'Starting now';
      } else if (diffMs < 3600 * 1000) {
        const mins = Math.round(diffMs / (60 * 1000));
        relativeStr = `in ${mins}m`;
      } else if (diffMs < 24 * 3600 * 1000) {
        const hrs = Math.floor(diffMs / (3600 * 1000));
        const mins = Math.round((diffMs % (3600 * 1000)) / (60 * 1000));
        relativeStr = `in ${hrs}h ${mins}m`;
      } else {
        const days = Math.round(diffMs / (24 * 3600 * 1000));
        relativeStr = `in ${days}d`;
      }
      return { ...ev, relative: relativeStr };
    });
  }

  addEvent(title, dateStr, timeStr, tag = 'General') {
    if (!title || !title.trim()) return this.getEvents();

    const now = new Date();
    let targetDate = new Date();
    let explicitDate = false;

    if (dateStr) {
      const parsed = new Date(dateStr);
      if (!isNaN(parsed.getTime())) {
        targetDate = parsed;
        explicitDate = true;
      }
    }

    if (timeStr && timeStr.includes(':')) {
      const parts = timeStr.split(':');
      targetDate.setHours(parseInt(parts[0], 10) || 0, parseInt(parts[1], 10) || 0, 0, 0);
      // If user scheduled a time without explicit date and it has already passed today, roll to tomorrow
      if (!explicitDate && targetDate.getTime() < now.getTime()) {
        targetDate.setDate(targetDate.getDate() + 1);
      }
    }

    const event = {
      id: 'event_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      title: title.trim(),
      date: targetDate.toISOString().split('T')[0],
      time: timeStr || targetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      timestamp: targetDate.getTime(),
      tag: tag || 'General'
    };

    this.events.push(event);
    this.save();
    return this.getEvents();
  }

  deleteEvent(id) {
    this.events = this.events.filter(e => e.id !== id);
    this.save();
    return this.getEvents();
  }
}

module.exports = CalendarManager;
