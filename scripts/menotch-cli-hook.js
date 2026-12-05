#!/usr/bin/env node
// =============================================================================
// MeNotch CLI Hook Integration Helper
// Works seamlessly with Claude Code, Antigravity, Codex, Aider, Gemini CLI
// =============================================================================
const http = require('http');

const PORT = 47823;
const HOST = '127.0.0.1';

function sendEvent(payload) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(payload);
    const req = http.request({
      hostname: HOST,
      port: PORT,
      path: '/hook',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    }, res => {
      let resBody = '';
      res.on('data', chunk => resBody += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(resBody || '{}'));
        } catch {
          resolve({ ok: true });
        }
      });
    });

    req.on('error', err => {
      console.warn('[MeNotch Hook] Could not reach MeNotch on port ' + PORT + ' (is MeNotch running?):', err.message);
      resolve({ skipped: true });
    });

    req.write(data);
    req.end();
  });
}

async function main() {
  const args = process.argv.slice(2);

  // If stdin has data piped into it
  if (!process.stdin.isTTY) {
    let stdinData = '';
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin) {
      stdinData += chunk;
    }
    if (stdinData.trim()) {
      try {
        const parsed = JSON.parse(stdinData);
        await sendEvent(parsed);
        return;
      } catch (err) {
        // Not raw json, treat as prompt
        await sendEvent({ type: 'UserPromptSubmit', prompt: stdinData.trim(), agent: 'CLI' });
        return;
      }
    }
  }

  // Parse CLI flags
  let agent = 'Antigravity Agent';
  let prompt = '';
  let tool = '';
  let isDone = false;
  let permission = '';

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--agent' && args[i + 1]) {
      agent = args[++i];
    } else if ((a === '--prompt' || a === '-p') && args[i + 1]) {
      prompt = args[++i];
    } else if ((a === '--tool' || a === '-t') && args[i + 1]) {
      tool = args[++i];
    } else if (a === '--done' || a === '-d') {
      isDone = true;
    } else if ((a === '--permission' || a === '--ask') && args[i + 1]) {
      permission = args[++i];
    } else if (!prompt && !a.startsWith('-')) {
      prompt = a;
    }
  }

  if (isDone) {
    const res = await sendEvent({ type: 'Stop', agent });
    console.log('[MeNotch Hook] Marked session complete.');
    return;
  }

  if (permission) {
    console.log('[MeNotch Hook] Requesting user permission on Notch for: ' + permission);
    const res = await sendEvent({
      type: 'PermissionRequest',
      agent,
      command: permission,
      tool: tool || 'Command Execution'
    });
    console.log('[MeNotch Hook] Decision received:', res);
    return;
  }

  if (prompt) {
    await sendEvent({
      type: 'UserPromptSubmit',
      agent,
      prompt
    });
    console.log('[MeNotch Hook] Sent prompt to MeNotch:', prompt);
  }

  if (tool) {
    await sendEvent({
      type: 'PreToolUse',
      agent,
      tool
    });
    console.log('[MeNotch Hook] Sent active tool to MeNotch:', tool);
  }
}

main().catch(err => console.error('[MeNotch Hook Error]', err));

