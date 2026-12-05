// =============================================================================
// MeNotch: Notes & Checklists Manager (100% Real User Content · Zero Mock)
// =============================================================================
const fs = require('fs');
const path = require('path');

class NotesManager {
  constructor(userDataPath) {
    this.filePath = path.join(userDataPath, 'notes.json');
    this.data = {
      noteContent: "",
      checklist: []
    };
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        if (raw) {
          const mockCheckIds = ['chk_1', 'chk_2', 'chk_3'];
          const checklist = Array.isArray(raw.checklist)
            ? raw.checklist.filter(c => !mockCheckIds.includes(c.id))
            : [];
          this.data = {
            noteContent: typeof raw.noteContent === 'string' ? raw.noteContent : '',
            checklist
          };
        }
      }
    } catch (e) {
      console.warn('[NotesManager] Load failed, starting clean:', e.message);
    }
  }

  save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (e) {
      console.warn('[NotesManager] Save failed:', e.message);
    }
  }

  getNotes() {
    return this.data;
  }

  updateNoteContent(content) {
    this.data.noteContent = String(content || '');
    this.save();
    return this.data;
  }

  addChecklistItem(text) {
    const item = {
      id: 'chk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      text: String(text).trim(),
      done: false
    };
    this.data.checklist.unshift(item);
    this.save();
    return this.data.checklist;
  }

  toggleChecklistItem(id) {
    const item = this.data.checklist.find(i => i.id === id);
    if (item) {
      item.done = !item.done;
      this.save();
    }
    return this.data.checklist;
  }

  deleteChecklistItem(id) {
    this.data.checklist = this.data.checklist.filter(i => i.id !== id);
    this.save();
    return this.data.checklist;
  }
}

module.exports = NotesManager;
