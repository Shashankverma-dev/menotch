// =============================================================================
// MeNotch: Native Windows Notification Watcher Controller
// Bridges Windows UserNotificationListener events into MeNotch Dynamic Island
// =============================================================================
const { spawn } = require('child_process');
const path = require('path');
const { EventEmitter } = require('events');

class NotificationWatcher extends EventEmitter {
  constructor(mediaController = null) {
    super();
    this.mediaController = mediaController;
    if (this.mediaController) {
      this.mediaController.on('notification', (notif) => {
        this.emit('notification', notif);
      });
      this.mediaController.on('notifications-list', (list) => {
        this.emit('notifications-list', list);
      });
      this.mediaController.on('notifications-cleared', () => {
        this.emit('notifications-cleared');
      });
      this.mediaController.on('notification-removed', (id) => {
        this.emit('notification-removed', id);
      });
    }
    this.child = null;
    this.scriptPath = path.join(__dirname, 'notification-watch.ps1');
    this.buffer = '';
    this.isStopping = false;
    this.restartTimer = null;
    this.accessDenied = false;
  }

  start() {
    if (this.mediaController) {
      // Streamed directly through unified mediaController daemon (saves 100MB+ RAM)
      return;
    }
    if (this.child || this.isStopping) return;

    try {
      this.child = spawn('powershell.exe', [
        '-NoProfile',
        '-ExecutionPolicy', 'Bypass',
        '-File', this.scriptPath
      ], {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'ignore']
      });

      this.child.stdout.on('data', chunk => {
        this.buffer += chunk.toString('utf8');
        let newlineIndex;
        while ((newlineIndex = this.buffer.indexOf('\n')) !== -1) {
          const line = this.buffer.slice(0, newlineIndex).trim();
          this.buffer = this.buffer.slice(newlineIndex + 1);
          if (line) {
            this.handleLine(line);
          }
        }
        if (this.buffer.length > 500000) {
          this.buffer = '';
        }
      });

      this.child.on('error', err => {
        console.warn('[NotificationWatcher] Process error:', err.message);
        this.cleanup();
      });

      this.child.on('exit', (code) => {
        this.cleanup();
        if (!this.isStopping && !this.accessDenied) {
          this.restartTimer = setTimeout(() => this.start(), 30000);
        }
      });
    } catch (err) {
      console.warn('[NotificationWatcher] Spawn failed:', err.message);
      this.cleanup();
    }
  }

  handleLine(line) {
    try {
      if (!line.startsWith('{')) return;
      const data = JSON.parse(line);
      if (data.type === 'access_denied') {
        this.accessDenied = true;
        console.warn('[NotificationWatcher] Windows Notification access not permitted; paused.');
        return;
      }
      if (data.type === 'notification') {
        this.emit('notification', {
          id: data.id,
          app: data.app || 'System',
          title: data.title || '',
          body: data.body || '',
          time: data.time || new Date().toISOString()
        });
      }
    } catch {}
  }

  cleanup() {
    if (this.child) {
      try {
        this.child.kill();
      } catch {}
      this.child = null;
    }
    this.buffer = '';
  }

  async getActiveNotifications() {
    if (this.mediaController) return await this.mediaController.getActiveNotifications();
    return [];
  }

  clearAllNotifications() {
    if (this.mediaController) this.mediaController.clearAllNotifications();
  }

  removeNotification(id) {
    if (this.mediaController) this.mediaController.removeNotification(id);
  }

  stop() {
    this.isStopping = true;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    this.cleanup();
  }
}

module.exports = NotificationWatcher;
module.exports.NotificationWatcher = NotificationWatcher;
