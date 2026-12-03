// Plays every level at several team sizes with simple bots and reports anything odd:
// crashes, NaNs, players jumping more than a few units in one step (teleports), players stuck inside
// solid ground, deaths right after spawning, players leaving the level without dying,
// and (online) how far the predicted player's drawn position jumps between frames.
const HP = require('../public/game.js');
const sim = require('./predsim.js');
const SEC = +process.env.SEC || 30, only = process.env.LV ? process.env.LV.split(',').map(Number) : null;
const issues = []; const note = (li, n, what) => issues.push(`L${li + 1} ${HP.LEVELS[li].name} n${n}: ${what}`);
function solidAt(g, x, y) { const tx = Math.floor(x / HP.TS), ty = Math.floor(y / HP.TS); if (tx < 0 || tx >= g.W || ty < 0 || ty >= g.H) return false; return g.grid[ty][tx] === '#'; }
for (let li = 0; li < HP.LEVELS.length; li++) {
  if (only && !only.includes(li + 1)) continue;
  for (const n of [2, 4, 8]) {
    let g; try { g = HP.createGame(li, n); for (let s = 0; s < n; s++) HP.addPlayer(g, s); } catch (e) { note(li, n, 'create threw ' + e.message); continue; }
    const st = {}, prev = {}, embed = {}, spawnAt = {}; let t = 0, crashed = false, tp = 0, maxTp = 0, tpWhere = '';
    const steps = Math.round(SEC / HP.STEP);
    for (let k = 0; k < steps && !g.S.won; k++) {
      // bot: mostly run right, jump at walls/gaps and now and then, sometimes wait or press down
      g.players.forEach((p, i) => {
        const s = st[p.slot] = st[p.slot] || { wait: 0, jt: 0, dir: 1, rnd: (i * 7919 + li * 31) % 97 };
        s.rnd = (s.rnd * 37 + 11) % 997; const r = s.rnd / 997;
        if (s.wait > 0) { s.wait -= HP.STEP; HP.setInput(g, p.slot, 0, false, r < 0.02); return; }
        if (r < 0.002) s.wait = 0.6 + r * 200;
        if (r > 0.996) s.dir = -s.dir; if (r > 0.97 && s.dir < 0) s.dir = 1;
        const ahead = p.x + (s.dir > 0 ? 12 : -3), wall = solidAt(g, ahead, p.y + 6), gap = !solidAt(g, ahead, p.y + 16) && !solidAt(g, ahead, p.y + 26);
        if (p.grounded && (wall || gap || r < 0.03)) s.jt = 0.28;
        const j = s.jt > 0; s.jt -= HP.STEP;
        HP.setInput(g, p.slot, s.dir, j, r > 0.985);
      });
      try { HP.step(g, HP.STEP); HP.clearEdges(g); } catch (e) { note(li, n, 'step threw at ' + t.toFixed(2) + 's: ' + e.stack.split('\n').slice(0, 3).join(' | ')); crashed = true; break; }
      t += HP.STEP;
      const reset = g.fx.some(fx => fx[0] === 'restart' || fx[0] === 'die' || fx[0] === 'adapt' || fx[0] === 'join' || fx[0] === 'cannon' || fx[0] === 'enter');
      g.fx.length = 0;
      for (const p of g.players) {
        if (!isFinite(p.x) || !isFinite(p.y) || !isFinite(p.vx) || !isFinite(p.vy)) { note(li, n, 'NaN on player ' + p.slot); crashed = true; break; }
        const q = prev[p.slot];
        const alive = !p.dead && !p.inside && p.cn < 0;
        if (q && q.alive && alive && !reset && p.fly <= 0 && q.fly <= 0) {
          const d = Math.hypot(p.x - q.x, p.y - q.y);
          if (d > 6) { tp++; if (d > maxTp) { maxTp = d; tpWhere = `p${p.slot} ${q.x.toFixed(0)},${q.y.toFixed(0)}->${p.x.toFixed(0)},${p.y.toFixed(0)} at ${t.toFixed(2)}s` } }
        }
        if (alive && (solidAt(g, p.x + 2, p.y + 4) && solidAt(g, p.x + 8, p.y + 4) && solidAt(g, p.x + 5, p.y + 10))) { embed[p.slot] = (embed[p.slot] || 0) + 1; if (embed[p.slot] === 30) note(li, n, `p${p.slot} stuck inside ground at ${p.x.toFixed(0)},${p.y.toFixed(0)} (${t.toFixed(1)}s)`); } else embed[p.slot] = 0;
        if (alive && (p.y > g.LH + 40 || p.x < -30 || p.x > g.LW + 30)) note(li, n, `p${p.slot} left the level alive at ${p.x.toFixed(0)},${p.y.toFixed(0)} (${t.toFixed(1)}s)`);
        const wasDead = q && !q.alive; if (wasDead && alive) spawnAt[p.slot] = t;
        if (q && q.alive && !alive && p.dead && spawnAt[p.slot] != null && t - spawnAt[p.slot] < 0.4) note(li, n, `p${p.slot} died ${((t - spawnAt[p.slot]) * 1000) | 0}ms after spawning (${g.S.lastCause || '?'}) at ${p.x.toFixed(0)},${p.y.toFixed(0)}`);
        prev[p.slot] = { x: p.x, y: p.y, alive, fly: p.fly, respawn: false };
      }
      if (crashed) break;
      // a level restart moves everyone: don't count that as a teleport
      if (reset) for (const s in prev) prev[s].respawn = true;
    }
    if (tp) note(li, n, `${tp} big position jumps, worst ${maxTp.toFixed(1)} (${tpWhere})`);
    // online: walk and hop with 200ms round trip, measure the drawn position
    if (n === 4) {
      try {
        const R = sim(li, 4, 0, () => { }, tt => ({ x: Math.floor(tt / 3) % 4 === 3 ? -1 : 1, j: (tt % 0.9) < 0.28 }), 14, 24);
        if (R.maxJump > 5 && !R.deaths) note(li, n, `online: drawn position jumps ${R.maxJump.toFixed(1)} in one frame (worst prediction error ${R.maxErr.toFixed(1)})`);
      } catch (e) { note(li, n, 'predsim threw ' + e.message); }
    }
  }
}
console.log(issues.length ? issues.join('\n') : 'no issues');
console.log('issues', issues.length);
