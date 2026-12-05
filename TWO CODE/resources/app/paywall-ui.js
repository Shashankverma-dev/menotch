'use strict';
// TwoCode itself (license-main.cjs pro(), switched on in wp-admin → Store → "TwoCode betaald maken"):
//  - a founder (had TwoCode before the date set there) is thanked once: free forever;
//  - during the free days: a word once at the start, and once on the last day;
//  - after them, without buying: the small island keeps showing what goes on, but the open island is one calm card:
//    unlock TwoCode once (Stripe, license-main.cjs buy), or "I have a code" (Settings → Apps).
(function paywall() {
  const api = window.twocode;
  const pro = () => window.__twocodeLicense?.()?.pro || null;
  const locked = () => { const p = pro(); return Boolean(p && p.on && !p.allowed); };
  const nl = () => window.__twocodeLang?.() === 'nl';
  let seen = {}; try { seen = JSON.parse(localStorage.getItem('twocode:pro-seen')) || {}; } catch {}
  const mark = k => { seen[k] = Date.now(); try { localStorage.setItem('twocode:pro-seen', JSON.stringify(seen)); } catch {} };
  const days = ms => { const d = Math.max(1, Math.ceil(ms / 86400e3)); return nl() ? (d === 1 ? '1 dag' : d + ' dagen') : (d === 1 ? '1 more day' : d + ' more days'); };

  setInterval(() => {
    const p = pro(), flash = window.__twocodeFlash;
    if (!p || !flash || mode === 'expanded') return;
    if (p.founder && p.cutoff && !seen.founder) {
      mark('founder'); window.__twocodeFeel?.('heart', 2600);
      flash(nl() ? '⭐ Jij bent founder: TwoCode blijft voor jou altijd gratis. Bedankt!' : '⭐ You are a TwoCode Founder: free for you, forever. Thank you!', 7000);
      return;
    }
    if (!p.on || p.founder || p.bought) return;
    const left = p.trialEnds - Date.now();
    if (left > 0 && p.trialDays > 0 && !seen.trial) { mark('trial'); flash(nl() ? `TwoCode is nog ${days(left)} gratis, daarna ${p.price}, één keer` : `TwoCode is free for ${days(left)}, then ${p.price} once`, 6000); return; }
    if (left > 0 && left < 86400e3 && !seen.lastDay) { mark('lastDay'); flash(nl() ? 'Vandaag is je laatste gratis dag van TwoCode' : 'Today is your last free day of TwoCode', 6000); }
  }, 4000);

  // locked: only Home opens (the pages with their own windows on top stay closed), and Home is the card
  setInterval(() => { if (locked() && currentView !== 'home' && typeof setView === 'function') setView('home'); }, 300);
  const hitBuy = {}, hitCode = {};
  const baseExpanded = drawExpanded;
  drawExpanded = function (alpha) {
    if (!locked()) return baseExpanded.apply(this, arguments);
    const a = contentRect(), cx = a.x + a.width / 2, p = pro(), top = a.y + Math.max(6, a.height / 2 - 82);
    ctx.save(); ctx.globalAlpha = alpha;
    // Robo's eyes, a little low
    ctx.fillStyle = '#e3ffd4'; ctx.shadowColor = 'rgba(227,255,212,.5)'; ctx.shadowBlur = 10;
    for (const dx of [-11, 11]) { ctx.beginPath(); ctx.roundRect(cx + dx - 5, top + 10, 10, 11, [3, 3, 5, 5]); ctx.fill(); }
    ctx.shadowBlur = 0;
    const trialWas = (p.trialDays || 0) > 0;
    text(trialWas ? (nl() ? 'Je gratis dagen zijn voorbij' : 'Your free days are over') : (nl() ? 'Je TwoCode-account' : 'Your TwoCode account'), cx, top + 58, 21, '#ffffff', 700, 'center');
    text(nl() ? `Eén keer ${p.price}, dan is TwoCode van jou. Voor altijd, op 3 pc's.` : `${p.price} once, then TwoCode is yours. Forever, on 3 PCs.`, cx, top + 82, 12.5, 'rgba(235,235,245,.62)', 500, 'center');
    const bw = 236, bh = 42, bx = cx - bw / 2, by = top + 102, overBuy = inside(pointer.x, pointer.y, { x: bx, y: by, width: bw, height: bh });
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 21); ctx.fillStyle = overBuy ? '#e6e6ec' : '#ffffff'; ctx.fill();
    text((nl() ? 'Account maken · ' : 'Create account · ') + p.price, cx, by + 26.5, 14.5, '#0b0b0e', 700, 'center');
    Object.assign(hitBuy, { x: bx, y: by, width: bw, height: bh });
    const ty = by + bh + 24, codeRect = { x: cx - 110, y: ty - 15, width: 220, height: 22 }, overCode = inside(pointer.x, pointer.y, codeRect);
    text(nl() ? 'Heb je al een account? Log in' : 'Already have an account? Sign in', cx, ty, 12.5, overCode ? '#ffffff' : 'rgba(235,235,245,.58)', 600, 'center'); // (beta 52)
    Object.assign(hitCode, codeRect);
    ctx.restore();
  };
  canvas.addEventListener('click', e => {
    if (!locked() || mode !== 'expanded') return;
    if (inside(e.clientX, e.clientY, hitBuy)) {
      e.preventDefault(); e.stopImmediatePropagation(); window.__twocodeChime?.('pop');
      api?.licenseBuy?.('twocode').then(r => { if (r && r.ok === false) window.__twocodeFlash?.(nl() ? 'Kopen kan nog niet. Probeer het straks opnieuw.' : 'Buying is not open yet. Try again later.', 4000);
        else api?.settingsOpen?.('account'); }).catch(() => {}); // (after paying you choose your password there)
      return;
    }
    if (inside(e.clientX, e.clientY, hitCode)) { e.preventDefault(); e.stopImmediatePropagation(); api?.settingsOpen?.('account'); }
  }, true);
  window.__twocodePro = Object.freeze({ locked, pro }); // (tests)
})();
