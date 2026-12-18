// =============================================================================
// MeNotch: Live AI Coding Monitor & Approval Hub (TwoCode-inspired)
// =============================================================================
const http = require('http');
const fs = require('fs');
const path = require('path');

class AIMonitorHub {
  constructor(userDataPath, onEventCallback) {
    this.storageFile = path.join(userDataPath, 'ai_history.json');
    this.onEvent = onEventCallback || (() => { });
    this.port = 47823;
    this.server = null;
    this.history = [];
    this.activeSession = {
      state: 'ready', // ready, running, question, error, done
      agent: null,
      prompt: '',
      currentTool: '',
      startTime: null,
      permissionRequest: null,
      canReply: false,
      sessionId: ''
    };
    this.waitingResponses = new Map(); // id -> res
    this.waitingReplies = new Map();   // sessionId -> { res, timer }

    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.storageFile)) {
        this.history = JSON.parse(fs.readFileSync(this.storageFile, 'utf8'));
      }
    } catch (e) {
      this.history = [];
    }
  }

  save() {
    try {
      fs.writeFileSync(this.storageFile, JSON.stringify(this.history.slice(0, 40), null, 2), 'utf8');
    } catch { }
  }

  start() {
    if (this.server) return;

    const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2MB limit

    this.server = http.createServer((req, res) => {
      req.on('error', (err) => console.warn('[AIMonitorHub] req error:', err.message));
      res.on('error', (err) => console.warn('[AIMonitorHub] res error:', err.message));

      // Strict loopback CORS & Host validation (rejects attacker domains like 127.0.0.1.evil.com and null origins)
      const hostHdr = String(req.headers.host || '').split(':')[0].toLowerCase();
      if (hostHdr && hostHdr !== '127.0.0.1' && hostHdr !== 'localhost') {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('Forbidden Host');
        return;
      }
      const reqOrigin = req.headers.origin;
      if (reqOrigin) {
        let allowedOrigin = false;
        try {
          const parsedOrigin = new URL(reqOrigin);
          allowedOrigin = parsedOrigin.hostname === '127.0.0.1' || parsedOrigin.hostname === 'localhost';
        } catch {
          allowedOrigin = false;
        }
        if (allowedOrigin) {
          res.setHeader('Access-Control-Allow-Origin', reqOrigin);
          res.setHeader('Vary', 'Origin');
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-twocode-token, x-agent-token');
        }
      }

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      let urlObj;
      try {
        urlObj = new URL(req.url, 'http://127.0.0.1:' + this.port);
      } catch {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        res.end('Bad Request');
        return;
      }
      const pathname = urlObj.pathname.toLowerCase();

      // 1. Universal AI & CLI Hook endpoint (Claude Code, Antigravity, Codex, Aider, Gemini)
      const isHookEndpoint = req.method === 'POST' && (
        pathname === '/twocode-hook' ||
        pathname === '/hook' ||
        pathname === '/webhook' ||
        pathname === '/event' ||
        pathname === '/events' ||
        pathname === '/api/hook' ||
        pathname === '/api/event' ||
        pathname === '/api/events' ||
        pathname === '/antigravity' ||
        pathname === '/agy' ||
        pathname === '/claude' ||
        pathname === '/codex' ||
        pathname === '/cli'
      );

      if (isHookEndpoint) {
        let body = '';
        let byteCount = 0;
        let isAborted = false;

        req.on('data', chunk => {
          if (isAborted) return;
          byteCount += chunk.length;
          if (byteCount > MAX_BODY_BYTES) {
            isAborted = true;
            res.writeHead(413, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Payload Too Large: Maximum request body is 2MB' }));
            req.destroy();
            return;
          }
          body += chunk;
        });

        req.on('end', () => {
          if (isAborted) return;
          try {
            const event = JSON.parse(body || '{}');
            this.handleEvent(event, req, res);
          } catch (e) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'invalid json' }));
          }
        });
        return;
      }

      // 2. Wait / Async Rewake endpoint
      const isWaitEndpoint = req.method === 'POST' && (
        pathname === '/twocode-wait' ||
        pathname === '/wait' ||
        pathname === '/reply-wait' ||
        pathname === '/api/wait'
      );

      if (isWaitEndpoint) {
        let body = '';
        let byteCount = 0;
        let isAborted = false;

        req.on('data', chunk => {
          if (isAborted) return;
          byteCount += chunk.length;
          if (byteCount > MAX_BODY_BYTES) {
            isAborted = true;
            res.writeHead(413, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Payload Too Large: Maximum request body is 2MB' }));
            req.destroy();
            return;
          }
          body += chunk;
        });

        req.on('end', () => {
          if (isAborted) return;
          try {
            const data = JSON.parse(body || '{}');
            const sessionId = String(data.session_id || 'default');
            this.holdReply(sessionId, res);
          } catch (e) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'invalid json' }));
          }
        });
        return;
      }

      // 3. Status check endpoint
      const isStatusEndpoint = req.method === 'GET' && (
        pathname === '/twocode-status' ||
        pathname === '/status' ||
        pathname === '/api/status' ||
        pathname === '/health'
      );

      if (isStatusEndpoint) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          active: this.activeSession,
          historyCount: this.history.length
        }));
        return;
      }

      res.writeHead(404);
      res.end('Not Found');
    });

    this.server.listen(this.port, '127.0.0.1');

    this.server.on('error', err => {
      console.warn('[AIMonitorHub] Error:', err.message);
    });
  }

  stop() {
    for (const [id, res] of this.waitingResponses.entries()) {
      try { res.writeHead(200).end(); } catch { }
    }
    this.waitingResponses.clear();

    for (const [id, wait] of this.waitingReplies.entries()) {
      clearTimeout(wait.timer);
      try { wait.res.writeHead(200).end(); } catch { }
    }
    this.waitingReplies.clear();

    if (this.server) {
      this.server.close();
      this.server = null;
    }
  }

  handleEvent(event, req, res) {
    const rawType = String(event.type || event.event || event.hookEventName || event.action || 'Unknown').toLowerCase();

    // Robust agent identification across Claude Code, Antigravity, Codex, Aider, Gemini CLI, Cursor
    let agent = event.agent || event.source || event.sender || '';
    const url = (req ? req.url : '').toLowerCase();
    if (/antigravity|agy/i.test(agent) || url.includes('antigravity') || url.includes('agy')) {
      agent = 'Antigravity Agent';
    } else if (/codex/i.test(agent) || url.includes('codex')) {
      agent = 'Codex Agent';
    } else if (/aider/i.test(agent) || url.includes('aider')) {
      agent = 'Aider';
    } else if (/gemini/i.test(agent) || url.includes('gemini')) {
      agent = 'Gemini CLI';
    } else if (/cursor/i.test(agent) || url.includes('cursor')) {
      agent = 'Cursor Agent';
    } else if (agent) {
      agent = String(agent);
    } else {
      agent = 'Claude Code';
    }

    const sessionId = String(event.session_id || event.sessionId || 'default');

    // 1. User Prompt Submit
    if (rawType === 'userpromptsubmit' || rawType === 'prompt' || rawType === 'user_prompt' || rawType === 'user_input' || rawType === 'query' || rawType === 'task') {
      this.activeSession = {
        state: 'running',
        agent,
        prompt: event.prompt || event.content || event.text || event.message || event.query || 'Working on task...',
        currentTool: '',
        startTime: Date.now(),
        permissionRequest: null,
        canReply: false,
        sessionId
      };
      this.notify();
      if (res) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, agent, state: 'running' }));
      }
      return;
    }

    // 2. Tool Execution Start (PreToolUse)
    if (rawType === 'pretooluse' || rawType === 'tool_use' || rawType === 'tool_call' || rawType === 'tool_start' || rawType === 'step' || rawType === 'tool' || rawType === 'exec') {
      this.activeSession.state = 'running';
      if (agent && agent !== 'Claude Code') this.activeSession.agent = agent;
      const toolName = event.tool || event.name || event.tool_name || event.command || event.action || (event.call && event.call.name) || 'Running tool...';
      this.activeSession.currentTool = toolName;
      this.notify();
      if (res) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, tool: toolName }));
      }
      return;
    }

    // 3. Permission / Approval Request
    if (rawType === 'permissionrequest' || rawType === 'permission' || rawType === 'approval' || rawType === 'confirm' || rawType === 'ask_user') {
      const requestId = 'req_' + Date.now() + '_' + (++this._reqCounter || (this._reqCounter = 1));
      this.activeSession.state = 'question';
      if (agent && agent !== 'Claude Code') this.activeSession.agent = agent;
      this.activeSession.permissionRequest = {
        id: requestId,
        tool: event.tool || event.name || 'Command / Edit',
        command: event.command || event.description || event.tool || 'Execution approval requested',
        args: event.args || {},
        input: event.input || {}
      };
      if (res) {
        this.waitingResponses.set(requestId, res);
        res.on('close', () => {
          if (this.waitingResponses.get(requestId) === res) {
            this.waitingResponses.delete(requestId);
          }
        });
      }
      this.notify();
      return;
    }

    // 4. Tool Execution Finished (PostToolUse)
    if (rawType === 'posttooluse' || rawType === 'tool_result' || rawType === 'tool_end') {
      if (this.activeSession.state === 'running') {
        this.activeSession.currentTool = 'Tool completed: ' + (event.tool || event.name || 'Done');
        this.notify();
      }
      if (res) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      }
      return;
    }

    // 5. Session Complete / Stop
    if (rawType === 'stop' || rawType === 'sessionend' || rawType === 'session_end' || rawType === 'done' || rawType === 'finish' || rawType === 'complete') {
      this.activeSession.state = 'done';
      const duration = this.activeSession.startTime ? Math.round((Date.now() - this.activeSession.startTime) / 1000) : 0;
      this.history.unshift({
        id: 'turn_' + Date.now(),
        agent: agent || this.activeSession.agent || 'AI',
        prompt: this.activeSession.prompt || event.prompt || 'Completed task',
        durationSeconds: duration,
        timestamp: Date.now()
      });
      if (this.history.length > 40) this.history = this.history.slice(0, 40);
      this.save();
      this.notify();

      setTimeout(() => {
        if (this.activeSession.state === 'done') {
          this.activeSession.state = 'ready';
          this.notify();
        }
      }, 6000);

      if (res) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      }
      return;
    }

    // Default acknowledge
    if (res) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    }
  }

  // TwoCode / Claude Code permission approval handler
  respondToPermission(requestId, decision) {
    const res = this.waitingResponses.get(requestId);
    if (res) {
      this.waitingResponses.delete(requestId);
      const isAllow = decision === 'allow';
      const payload = {
        decision: isAllow ? 'allow' : 'deny',
        hookSpecificOutput: {
          hookEventName: 'PermissionRequest',
          decision: isAllow
            ? { behavior: 'allow', updatedInput: this.activeSession.permissionRequest?.input || {} }
            : { behavior: 'deny', message: 'Denied from MeNotch.' }
        }
      };

      if (!res.writableEnded && !res.destroyed) {
        try {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(payload));
        } catch {}
      }

      this.activeSession.state = isAllow ? 'running' : 'ready';
      this.activeSession.permissionRequest = null;
      this.notify();
      return true;
    }
    return false;
  }

  // TwoCode / Claude Code async rewaking handler (twocode-reply.cjs)
  holdReply(sessionId, res) {
    if (!sessionId) {
      res.writeHead(400).end();
      return;
    }

    // Clear stale reply wait for this session
    if (this.waitingReplies.has(sessionId)) {
      const old = this.waitingReplies.get(sessionId);
      clearTimeout(old.timer);
      try {
        old.res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ cancel: true }));
      } catch { }
    }

    const timer = setTimeout(() => {
      this.answerReply(sessionId, '');
    }, 1800 * 1000); // 30 minutes

    this.waitingReplies.set(sessionId, { res, timer });
    res.on('close', () => {
      if (this.waitingReplies.get(sessionId)?.res === res) {
        clearTimeout(timer);
        this.waitingReplies.delete(sessionId);
      }
    });

    this.activeSession.canReply = true;
    this.activeSession.sessionId = sessionId;
    this.notify();
  }

  answerReply(sessionId, text) {
    const sId = sessionId || this.activeSession.sessionId || 'default';
    const wait = this.waitingReplies.get(sId);
    if (!wait) return false;

    this.waitingReplies.delete(sId);
    clearTimeout(wait.timer);

    try {
      wait.res.writeHead(200, { 'Content-Type': 'application/json' });
      wait.res.end(JSON.stringify(text ? { reply: text } : { cancel: true }));
    } catch { }

    if (text) {
      this.activeSession.state = 'running';
      this.activeSession.prompt = text;
      this.activeSession.canReply = false;
      this.notify();
    }
    return true;
  }

  getStatus() {
    return {
      active: this.activeSession,
      history: this.history.slice(0, 20)
    };
  }

  notify() {
    this.onEvent(this.getStatus());
  }
}

module.exports = AIMonitorHub;
