/* RetroMania: a 2600-style wave shooter. Tilt to move, one button to fire. */
'use strict';
(() => {
  // ---------------------------------------------------------------- constants
  const W = 160, H = 252;          // logical screen, Atari-ish width
  const PF = 206;                  // playfield bottom (the ground line)
  const SS = 1.5;                  // sprite pixel size in screen pixels (2600 sprites were chunky)
  const PLAYER_Y = 193;
  const PW = 9 * SS;               // player width
  const PLAYER_SPEED = 96;         // px per second at full tilt
  const SHOT_SPEED = 250;
  const TAU = Math.PI * 2;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);

  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const wrapX = (x) => ((x % W) + W) % W;
  const tri = (u) => 2 * Math.abs(u - Math.floor(u + 0.5)); // 0..1 triangle wave

  // ---------------------------------------------------------------- 3x5 pixel font
  const FONT = {
    '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [7, 1, 7, 4, 7], '3': [7, 1, 3, 1, 7], '4': [5, 5, 7, 1, 1],
    '5': [7, 4, 7, 1, 7], '6': [7, 4, 7, 5, 7], '7': [7, 1, 1, 2, 2], '8': [7, 5, 7, 5, 7], '9': [7, 5, 7, 1, 7],
    A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7],
    F: [7, 4, 6, 4, 4], G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 2],
    K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7], M: [5, 7, 7, 5, 5], N: [6, 5, 5, 5, 5], O: [2, 5, 5, 5, 2],
    P: [6, 5, 6, 4, 4], Q: [2, 5, 5, 6, 3], R: [6, 5, 6, 5, 5], S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2],
    U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5], Y: [5, 5, 2, 2, 2],
    Z: [7, 1, 2, 4, 7], ' ': [0, 0, 0, 0, 0], '-': [0, 0, 7, 0, 0], '.': [0, 0, 0, 0, 2], ':': [0, 2, 0, 2, 0],
    '!': [2, 2, 2, 0, 2], '+': [0, 2, 7, 2, 0], '/': [1, 1, 2, 4, 4], '?': [6, 1, 2, 0, 2], ',': [0, 0, 0, 2, 4],
    "'": [2, 2, 0, 0, 0], '"': [5, 5, 0, 0, 0], '%': [5, 1, 2, 4, 5], '(': [1, 2, 2, 2, 1], ')': [4, 2, 2, 2, 4],
  };
  function textWidth(str, s = 1) { return str.length * 4 * s - s; }
  function text(str, x, y, color, s = 1, align = 'left') {
    str = String(str).toUpperCase();
    if (align === 'center') x = Math.round(x - textWidth(str, s) / 2);
    else if (align === 'right') x = Math.round(x - textWidth(str, s));
    ctx.fillStyle = color;
    for (let i = 0; i < str.length; i++) {
      const g = FONT[str[i]] || FONT[' '];
      for (let r = 0; r < 5; r++) {
        const bits = g[r];
        if (bits & 4) ctx.fillRect(x + i * 4 * s, y + r * s, s, s);
        if (bits & 2) ctx.fillRect(x + (i * 4 + 1) * s, y + r * s, s, s);
        if (bits & 1) ctx.fillRect(x + (i * 4 + 2) * s, y + r * s, s, s);
      }
    }
  }

  // ---------------------------------------------------------------- sprites
  // Two frames each. Letters index the palette, '.' is transparent.
  const SPRITES = {
    player: { pal: { a: '#f0d040', b: '#40e0ff', c: '#ff6020' }, f: [[
      '....a....', '....a....', '...aaa...', '..abbba..', '.aaaaaaa.', 'aaacacaaa', 'aa.....aa']] },
    phone: { pal: { a: '#c0c0c8', b: '#2a6cf0', c: '#ffffff', d: '#606070' }, f: [
      ['aaaaaa', 'abbbba', 'abccba', 'abbbba', 'abbbba', 'abccba', 'abbbba', 'aaddaa'],
      ['aaaaaa', 'acccca', 'acbbca', 'acccca', 'acccca', 'acbbca', 'acccca', 'aaddaa']] },
    earbuds: { pal: { a: '#e6e6ee', b: '#8a8a9a', c: '#3cff6a', d: '#ffffff' }, f: [
      ['..aaaaaa..', '.aaaaaaaa.', '.bbbbbbbb.', '.aaaaaaaa.', '.aaaacaaa.', '.aaaaaaaa.', '..aaaaaa..'],
      ['..aaaaaa..', '.a......a.', '..dd..dd..', '.addaadda.', '.aaaacaaa.', '.aaaaaaaa.', '..aaaaaa..']] },
    fryer: { pal: { a: '#9a9aa8', b: '#101018', c: '#ff8c1a', d: '#5a5a66', e: '#ff4020' }, f: [
      ['..aaaaaa..', '.aaaaaaaa.', '.aabccbaa.', '.aaaaaaaa.', '.dddddddd.', '.deeeeeed.', '.dddddddd.', '..a....a..'],
      ['..aaaaaa..', '.aaaaaaaa.', '.aacbbcaa.', '.aaaaaaaa.', '.dddddddd.', '.deeeeeed.', '.dddddddd.', '...a..a...']] },
    watch: { pal: { a: '#d0d0e0', b: '#ff3070', c: '#103040', d: '#30ffd0' }, f: [
      ['..bbbb..', '.aaaaaa.', '.accccaa', '.acddca.', '.accdca.', '.aaaaaa.', '..bbbb..', '..bbbb..'],
      ['..bbbb..', '.aaaaaa.', '.accccaa', '.acdcca.', '.acdcca.', '.aaaaaa.', '..bbbb..', '..bbbb..']] },
    drone: { pal: { a: '#b0b8c0', b: '#80e0ff', c: '#ff2020', d: '#707880' }, f: [
      ['bbb....bbb', '.a......a.', '.aaaaaaaa.', '...acca...', '...aaaa...', '....dd....'],
      ['.b......b.', '.a......a.', '.aaaaaaaa.', '...aaaa...', '...aaaa...', '....dd....']] },
    scooter: { pal: { a: '#e0e0e0', b: '#20d060', c: '#909090' }, f: [
      ['.......aaa', '........a.', '........a.', '.......a..', '.......a..', 'bbbbbbbb..', '.cc...cc..', '.cc...cc..'],
      ['.......aaa', '........a.', '........a.', '.......a..', '.......a..', 'bbbbbbbb..', '..c....c..', '.cc...cc..']] },
    vacuum: { pal: { a: '#7a8496', b: '#b0b8c8', c: '#20ff60', d: '#505868' }, f: [
      ['..aaaaaa..', '.aabbbbaa.', 'aabbccbbaa', 'aabbbbbbaa', '.aaaaaaaa.', '..dd..dd..'],
      ['..aaaaaa..', '.aabbbbaa.', 'aabbbbbbaa', 'aabbbbbbaa', '.aaaaaaaa.', '..dd..dd..']] },
    vr: { pal: { a: '#f0f0f0', b: '#7070ff', c: '#3a3a90', d: '#c060ff' }, f: [
      ['b........b', 'baaaaaaaab', 'aaccaaccaa', 'aaccaaccaa', 'aaaa..aaaa', '.aa....aa.'],
      ['b........b', 'baaaaaaaab', 'aaddaaddaa', 'aaddaaddaa', 'aaaa..aaaa', '.aa....aa.']] },
    speaker: { pal: { a: '#6a7aa0', b: '#30c0ff', c: '#34405a', d: '#a0ffff' }, f: [
      ['..aaaa..', '.abbbba.', '.aaaaaa.', '.acacac.', '.aacaca.', '.acacac.', '.aacaca.', '..aaaa..'],
      ['..aaaa..', '.adddda.', '.aaaaaa.', '.acacac.', '.aacaca.', '.acacac.', '.aacaca.', '..aaaa..']] },
    spinner: { pal: { a: '#ff9020', b: '#ffe060', c: '#c0c0c0' }, f: [
      ['...aa...', '..abba..', '...aa...', '...cc...', 'aa.cc.aa', 'abaccaba', 'aa....aa', '........'],
      ['........', 'aa....aa', 'abaccaba', 'aa.cc.aa', '...cc...', '...aa...', '..abba..', '...aa...']] },
    pad: { pal: { a: '#d8d8e8', b: '#303040', c: '#ff3030', d: '#30a0ff' }, f: [
      ['.aaaaaaaa.', 'aabaaaacaa', 'abbbaadada', 'aabaaaacaa', 'aaa....aaa', '.a......a.'],
      ['.aaaaaaaa.', 'aabaaaadaa', 'abbbaacaca', 'aabaaaadaa', 'aaa....aaa', '.a......a.']] },
    ev: { pal: { a: '#e8e8f0', b: '#4060c0', c: '#ffff60', d: '#808080' }, f: [
      ['...aaaa...', '..abbbba..', 'aaaaaaaaaa', 'aaaaaaaacc', '.dd....dd.', '.dd....dd.'],
      ['...aaaa...', '..abbbba..', 'aaaaaaaaaa', 'aaaaaaaacc', '.d.d...d.d', '.dd....dd.']] },
    boba: { pal: { a: '#f0f0ff', b: '#ff5090', c: '#d8a070', d: '#5a3018' }, f: [
      ['....b...', '...b....', '.aaaaaa.', '.acccca.', '..cccc..', '..cdcd..', '..dcdc..', '...cc...'],
      ['....b...', '...b....', '.aaaaaa.', '.acccca.', '..cccc..', '..dcdc..', '..cdcd..', '...cc...']] },
    ring: { pal: { a: '#fff0b0', b: '#40a0ff', c: '#ffffff' }, f: [
      ['...aaaa...', '..a....a..', '.a......a.', '.a..bb..a.', '.a..bb..a.', '.a......a.', '..a....a..', '...aaaa...'],
      ['...cccc...', '..c....c..', '.c......c.', '.c..bb..c.', '.c..bb..c.', '.c......c.', '..c....c..', '...cccc...']] },
    laptop: { pal: { a: '#a0a0b0', b: '#102060', c: '#40ff40', d: '#c8c8d8' }, f: [
      ['.aaaaaaaa.', '.abbbbbba.', '.abcbcbba.', '.abbbbbba.', '.aaaaaaaa.', 'dddddddddd', '.dddddddd.'],
      ['.aaaaaaaa.', '.abbbbbba.', '.abbcbcba.', '.abbbbbba.', '.aaaaaaaa.', 'dddddddddd', '.dddddddd.']] },
    router: { pal: { a: '#c0c0c0', b: '#5a6880', c: '#30ff60', d: '#7a7a7a' }, f: [
      ['.a..a..a..', '.a..a..a..', '.a..a..a..', 'bbbbbbbbbb', 'bcbcbcbbbb', 'bbbbbbbbbb', '.d......d.'],
      ['a...a...a.', '.a..a..a..', '.a..a..a..', 'bbbbbbbbbb', 'bbcbcbcbbb', 'bbbbbbbbbb', '.d......d.']] },
    hover: { pal: { a: '#5060ff', b: '#c0ff40', c: '#a0a0a0' }, f: [
      ['aaaaaaaaaa', 'abbbaabbba', 'aaaaaaaaaa', '.cc....cc.'],
      ['aaaaaaaaaa', 'abbbaabbba', 'aaaaaaaaaa', 'cc......cc']] },
    coin: { pal: { a: '#ffb000', b: '#ffe060' }, f: [
      ['..aaaa..', '.abbbba.', 'abbabbba', 'abbaabba', 'abbabbba', 'abbaabba', '.abbbba.', '..aaaa..'],
      ['...aa...', '...ab...', '...ab...', '...ab...', '...ab...', '...ab...', '...ab...', '...aa...']] },
    pacifier: { pal: { a: '#ffe14a', b: '#7ad0ff', c: '#ffffff', d: '#f0c890' }, f: [
      ['...aaaa...', '..a....a..', '...aaaa...', '.bbbbbbbb.', 'bbbccccbbb', '.bbbbbbbb.', '....dd....', '....dd....'],
      ['..aaaa....', '.a....a...', '..aaaa....', '.bbbbbbbb.', 'bbbccccbbb', '.bbbbbbbb.', '....dd....', '....dd....']] },
    mouse: { pal: { a: '#a0a0b0', b: '#e8e8f0', c: '#ff4060' }, f: [
      ['...a....', '....a...', '..bbbb..', '.bbcbbb.', '.bbcbbb.', '.bbbbbb.', '.bbbbbb.', '..bbbb..'],
      ['....a...', '...a....', '..bbbb..', '.bbbbbb.', '.bbcbbb.', '.bbbbbb.', '.bbbbbb.', '..bbbb..']] },
    camera: { pal: { a: '#9090a0', b: '#e0e0e8', c: '#303040', d: '#ff2020', e: '#701818' }, f: [
      ['aaaa......', '..a.......', '.bbbbbbbb.', 'bbbbbbbbcc', 'bbbbbbbbcd', '.bbbbbbbb.'],
      ['aaaa......', '..a.......', '.bbbbbbbb.', 'bbbbbbbbcc', 'bbbbbbbbce', '.bbbbbbbb.']] },
    fanny: { pal: { a: '#b0b0c0', b: '#ff40c0', c: '#40ffe0' }, f: [
      ['a........a', '.a......a.', '..bbbbbb..', '.bbbbbbbb.', '.bccccccb.', '.bbbbbbbb.', '..bbbbbb..'],
      ['.a......a.', 'a........a', '..bbbbbb..', '.bbbbbbbb.', '.bccccccb.', '.bbbbbbbb.', '..bbbbbb..']] },
    funko: { pal: { a: '#ffd8b0', b: '#101010', c: '#4060ff', d: '#ff8020' }, f: [
      ['dddddddd', 'daaaaaad', 'abbaabba', 'aaaaaaaa', '.aaaaaa.', '..cccc..', '.cccccc.', '..c..c..'],
      ['dddddddd', 'daaaaaad', 'abbaabba', 'aaaaaaaa', '.aaaaaa.', '..cccc..', '.cccccc.', '.c....c.']] },
    ugly: { pal: { a: '#ff9030', b: '#ffffff', c: '#ffffff', d: '#501800' }, f: [
      ['a........a', 'aa......aa', 'aaaaaaaaaa', 'aabaaaabaa', 'aaaaaaaaaa', 'acdcdcdcda', 'aaaaaaaaaa', '.aa....aa.', '.aa....aa.'],
      ['a........a', 'aa......aa', 'aaaaaaaaaa', 'aaaaaaaaaa', 'aaaaaaaaaa', 'adcdcdcdca', 'aaaaaaaaaa', 'aa......aa', '.aa....aa.']] },
    sanitizer: { pal: { a: '#e0e0e0', b: '#80e0ff', c: '#b0f0ff', d: '#ffffff', e: '#30c060' }, f: [
      ['aaaa....', '...a....', '..aaa...', '.cccccc.', '.cddddc.', '.cdeedc.', '.cddddc.', '.cccccc.'],
      ['b.......', 'aaaa....', '..aaa...', '.cccccc.', '.cddddc.', '.cdeedc.', '.cddddc.', '.cccccc.']] },
    tumbler: { pal: { a: '#e0e0e0', b: '#ff40a0', c: '#40c8b0', d: '#a0fff0' }, f: [
      ['....b....', '.aaaaaa..', '.cccccc..', '.ccccccdd', '.cddccc.d', '.cccccc.d', '..cccccdd', '..cccc...', '..cccc...'],
      ['....b....', '.aaaaaa..', '.cccccc..', '.ccccccdd', '.ccddcc.d', '.cccccc.d', '..cccccdd', '..cccc...', '..cccc...']] },
    chip: { pal: { a: '#c0c0c0', b: '#4a5a70', c: '#202830', d: '#8040ff', e: '#ff40ff' }, f: [
      ['.a.a..a.a.', 'bbbbbbbbbb', 'abccccccba', 'bbcdeedcbb', 'abcdeedcba', 'bbccccccbb', 'bbbbbbbbbb', '.a.a..a.a.'],
      ['.a.a..a.a.', 'bbbbbbbbbb', 'abeeeeeeba', 'bbedccdebb', 'abedccdeba', 'bbeeeeeebb', 'bbbbbbbbbb', '.a.a..a.a.']] },
  };

  function buildSprite(def) {
    def.w = def.f[0][0].length; def.h = def.f[0].length;
    def.colors = Object.values(def.pal);
    def.img = def.f.map((rows) => {
      const make = (flip) => {
        const c = document.createElement('canvas'); c.width = def.w; c.height = def.h;
        const g = c.getContext('2d');
        rows.forEach((row, y) => [...row].forEach((ch, x) => {
          if (ch === '.') return;
          g.fillStyle = def.pal[ch];
          g.fillRect(flip ? def.w - 1 - x : x, y, 1, 1);
        }));
        return c;
      };
      return [make(false), make(true)];
    });
  }
  Object.values(SPRITES).forEach(buildSprite);

  // ---------------------------------------------------------------- movement patterns
  // Each pattern: init(lv) -> enemy list, update(e, g, dt), optional group(g, dt).
  // g.t = seconds into the attempt, g.s = speed multiplier, g.lv = wave level 0..4.
  function grid(rows, cols, f) {
    const out = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push(Object.assign({ r, c }, f(r, c, out.length)));
    return out;
  }
  function list(n, f) { const out = []; for (let i = 0; i < n; i++) out.push(Object.assign({ i }, f(i))); return out; }
  const alive = (g) => g.enemies.filter((e) => e.alive);

  const P = {
    // Phones: rows marching sideways and wrapping around the screen.
    march: {
      init: (lv) => grid(lv >= 2 ? 3 : 2, 6, (r, c) => ({ x0: c * 26.67 + (r % 2) * 13, y: 22 + r * 18, dir: lv >= 1 && r % 2 ? -1 : 1, wrap: true })),
      update(e, g) {
        e.x = wrapX(e.x0 + e.dir * g.t * 24 * g.s);
        if (g.lv >= 3) e.y = e.y0 + Math.sin(g.t * 3 + e.c) * 5;
      },
    },
    // Earbud cases: ricochet off the walls in the upper field.
    bounce: {
      init: (lv) => list(Math.min(10, 6 + lv), () => {
        const a = rnd(0.35, 1.2) * (Math.random() < 0.5 ? 1 : -1) + (Math.random() < 0.5 ? 0 : Math.PI);
        return { x: rnd(0, W - 10), y: rnd(16, 90), ux: Math.cos(a), uy: Math.sin(a) };
      }),
      update(e, g, dt) {
        const v = 42 * g.s, yMax = 112 + g.lv * 14;
        e.x += e.ux * v * dt; e.y += e.uy * v * dt;
        if (e.x < 0) { e.x = 0; e.ux = Math.abs(e.ux); }
        if (e.x > W - e.w) { e.x = W - e.w; e.ux = -Math.abs(e.ux); }
        if (e.y < 14) { e.y = 14; e.uy = Math.abs(e.uy); }
        if (e.y > yMax) { e.y = yMax; e.uy = -Math.abs(e.uy); }
      },
    },
    // Air fryers: march, step down at each wall, speed up as they thin out.
    stepdown: {
      init: (lv) => grid(lv >= 3 ? 4 : lv >= 1 ? 3 : 2, 5, (r, c) => ({ ox: c * 25, oy: r * 17 })),
      group(g, dt) {
        const st = g.st, a = alive(g);
        if (st.x === undefined) { st.x = 10; st.y = 18; st.dir = 1; }
        if (!a.length) return;
        const v = 18 * g.s * (1 + (1 - a.length / g.enemies.length) * 1.6);
        st.x += st.dir * v * dt;
        let mn = 1e9, mx = -1e9, my = -1e9;
        for (const e of a) { mn = Math.min(mn, st.x + e.ox); mx = Math.max(mx, st.x + e.ox + e.w); my = Math.max(my, st.y + e.oy + e.h); }
        if (mx > W - 1 && st.dir > 0) { st.dir = -1; st.y += 6 + g.lv; }
        else if (mn < 1 && st.dir < 0) { st.dir = 1; st.y += 6 + g.lv; }
        if (my > 186) st.y = 14 - Math.min(...a.map((e) => e.oy)) + 4;
      },
      update(e, g) { e.x = g.st.x + e.ox; e.y = g.st.y + e.oy; },
    },
    // Smartwatches: a travelling sine wave.
    sine: {
      init: (lv) => grid(lv >= 2 ? 3 : 2, 6, (r, c) => ({ x0: c * 26.67 + r * 9, y: 30 + r * 26, dir: lv >= 1 && r % 2 ? -1 : 1, wrap: true })),
      update(e, g) {
        e.x = wrapX(e.x0 + e.dir * g.t * 28 * g.s);
        e.y = e.y0 + Math.sin(g.t * 2.6 * Math.sqrt(g.s) + e.c * 1.1 + e.r) * (9 + g.lv * 2.5);
      },
    },
    // Drones: hover in formation, peel off and dive at you, then fly home.
    dive: {
      init: (lv) => grid(lv >= 3 ? 3 : 2, 6, (r, c) => ({ hx: 13 + c * 23, hy: 20 + r * 15, mode: 'home' })),
      group(g, dt) {
        const st = g.st;
        st.tm = (st.tm ?? 1.2) - dt;
        if (st.tm <= 0) {
          st.tm = Math.max(0.35, 2.0 - g.lv * 0.32) / g.s;
          const home = alive(g).filter((e) => e.mode === 'home');
          if (home.length) { const e = home[(Math.random() * home.length) | 0]; e.mode = 'dive'; e.tx = g.px; }
        }
      },
      update(e, g, dt) {
        const hx = e.hx + Math.sin(g.t * 1.2) * 12;
        if (e.mode === 'home') { e.x = hx; e.y = e.hy; return; }
        if (e.mode === 'dive') {
          e.y += 100 * g.s * dt;
          const target = (g.lv >= 2 ? g.px : e.tx) - e.w / 2;
          e.x += clamp(target - e.x, -1, 1) * (38 + g.lv * 12) * g.s * dt;
          if (e.y > PF + 4) { e.y = -10; e.mode = 'back'; }
          return;
        }
        const dx = hx - e.x, dy = e.hy - e.y, d = Math.hypot(dx, dy), v = 90 * g.s * dt;
        if (d <= v) { e.mode = 'home'; e.x = hx; e.y = e.hy; } else { e.x += dx / d * v; e.y += dy / d * v; }
      },
    },
    // E-scooters: traffic lanes zipping in alternating directions.
    lanes: {
      init(lv) {
        const lanes = 3 + (lv >= 2) + (lv >= 4), per = lv >= 1 ? 4 : 3, out = [];
        for (let l = 0; l < lanes; l++) for (let k = 0; k < per; k++)
          out.push({ r: l, c: k, x: wrapX(k * (W / per) + l * 17), y: 22 + l * 19, dir: l % 2 ? -1 : 1, spd: 38 + l * 8, wrap: true });
        return out;
      },
      update(e, g, dt) {
        const surge = g.lv >= 3 ? 1 + 0.6 * Math.sin(g.t * 2 + e.r) : 1;
        e.x = wrapX(e.x + e.dir * e.spd * g.s * surge * dt);
        e.flip = e.dir < 0;
      },
    },
    // Robot vacuums: wander, changing heading at random.
    roam: {
      init: (lv) => list(Math.min(11, 6 + Math.ceil(lv * 1.5)), () => ({ x: rnd(0, W - 10), y: rnd(16, 100), a: rnd(0, TAU), tm: rnd(0.2, 1) })),
      update(e, g, dt) {
        e.tm -= dt;
        if (e.tm <= 0) { e.tm = rnd(0.4, 1.4); e.a = rnd(0, TAU); }
        const v = (34 + g.lv * 6) * g.s, yMax = 110 + g.lv * 18;
        e.x += Math.cos(e.a) * v * dt; e.y += Math.sin(e.a) * v * dt;
        if (e.x < 0 || e.x > W - e.w) { e.x = clamp(e.x, 0, W - e.w); e.a = Math.PI - e.a; }
        if (e.y < 14 || e.y > yMax) { e.y = clamp(e.y, 14, yMax); e.a = -e.a; }
      },
    },
    // VR headsets: slide diagonally down through the whole screen, wrapping both ways.
    diag: {
      init(lv) {
        const cols = lv >= 2 ? 4 : 3;
        return grid(3, cols, (r, c) => ({ x: wrapX(c * (W / cols) + r * 18), y: 12 + r * 44, wrap: true, dir: lv % 2 ? -1 : 1 }));
      },
      update(e, g, dt) {
        const sway = g.lv >= 3 ? 1 + 0.7 * Math.sin(g.t * 1.7) : 1;
        e.x = wrapX(e.x + e.dir * 28 * g.s * sway * dt);
        e.y += 19 * g.s * dt;
        if (e.y > PF) e.y -= PF + 10;
      },
    },
    // Smart speakers: blink out and pop up somewhere else.
    teleport: {
      init: (lv) => list(Math.min(10, 6 + lv), () => ({ x: rnd(4, W - 12), y: rnd(16, 120), mode: 'on', tm: rnd(0.6, 2.2) })),
      update(e, g, dt) {
        e.tm -= dt * g.s;
        if (e.mode === 'on') {
          e.vis = true; e.y += 6 * dt;
          if (e.tm <= 0) { e.mode = 'blink'; e.tm = 0.4; }
        } else if (e.mode === 'blink') {
          e.vis = Math.floor(g.t * 18) % 2 === 0;
          if (e.tm <= 0) { e.mode = 'off'; e.tm = rnd(0.25, 0.6); e.vis = false; }
        } else if (e.tm <= 0) {
          e.mode = 'on'; e.vis = true; e.tm = Math.max(0.6, rnd(1.1, 2.2) - g.lv * 0.18);
          e.x = rnd(4, W - 12); e.y = rnd(16, 128 + g.lv * 8);
        }
      },
    },
    // Fidget spinners: little clusters orbiting moving centres.
    orbit: {
      init(lv) {
        const groups = 2 + (lv >= 2) + (lv >= 4), per = lv >= 1 ? 4 : 3, out = [];
        for (let gi = 0; gi < groups; gi++) for (let k = 0; k < per; k++)
          out.push({ r: gi, c: k, cx0: gi * (W / groups) + 20, cy: 40 + (gi % 2) * 38, dir: gi % 2 ? -1 : 1, a0: k * TAU / per, wrap: true });
        return out;
      },
      update(e, g) {
        const cx = e.cx0 + e.dir * g.t * 16 * g.s;
        const a = e.a0 + g.t * 2.4 * g.s * e.dir;
        const R = 13 + (g.lv >= 3 ? 5 * Math.sin(g.t * 2) : 0);
        e.x = wrapX(cx + Math.cos(a) * R - e.w / 2);
        e.y = e.cy + Math.sin(a) * R - e.h / 2;
      },
    },
    // Game pads: a conga line tracing a figure eight.
    figure8: {
      init(lv) {
        const chains = lv >= 2 ? 2 : 1, n = chains === 2 ? 5 + lv : 7 + lv, out = [];
        for (let ch = 0; ch < chains; ch++) for (let i = 0; i < n; i++) out.push({ r: ch, c: i, ph: i * 0.42 + ch * 1.3, m: ch ? -1 : 1 });
        return out;
      },
      update(e, g) {
        const u = g.t * 0.85 * g.s + e.ph;
        e.x = 80 + e.m * 62 * Math.sin(u) - e.w / 2;
        e.y = 74 + 46 * Math.sin(2 * u) - e.h / 2;
      },
    },
    // EVs: a centipede-style convoy that drops a lane at each wall.
    snake: {
      init(lv) {
        const n = Math.min(16, 8 + lv * 2), out = [];
        for (let i = 0; i < n; i++) out.push({ c: i, x: -16 - i * 18, y: 16, dir: 1, nowrap: true });
        if (lv >= 3) for (let i = 0; i < 6 + lv; i++) out.push({ c: i, x: W + 4 + i * 18, y: 42, dir: -1, nowrap: true });
        return out;
      },
      update(e, g, dt) {
        e.x += e.dir * (46 + g.lv * 6) * g.s * dt;
        if (e.x >= 0 && e.x <= W - e.w) e.entered = true;
        if (e.dir > 0 && e.x > W - e.w && e.entered) { e.x = W - e.w; e.dir = -1; e.y += 13; }
        else if (e.dir < 0 && e.x < 0 && e.entered) { e.x = 0; e.dir = 1; e.y += 13; }
        if (e.y > 186) e.y = 16;
        e.flip = e.dir < 0;
      },
    },
    // Boba teas: bounce up and down like they were dropped on the floor.
    boba: {
      init: (lv) => list(6 + lv, (i) => ({ x0: i * (W / (6 + lv)) + 4, ph: i * 0.55, wrap: true })),
      update(e, g) {
        e.x = wrapX(e.x0 + g.t * 12 * g.s * (g.lv % 2 ? -1 : 1));
        e.y = 150 + g.lv * 4 - Math.abs(Math.sin(g.t * 2.0 * g.s + e.ph)) * (118 + g.lv * 4);
      },
    },
    // Ring lights: rotating rings that breathe in and out.
    spiral: {
      init(lv) {
        const n = Math.min(12, 8 + lv), out = list(n, (i) => ({ ring: 0, a0: i * TAU / n, dir: 1 }));
        if (lv >= 3) for (let i = 0; i < 5; i++) out.push({ ring: 1, a0: i * TAU / 5, dir: -1 });
        return out;
      },
      update(e, g) {
        const R = e.ring ? 18 + 8 * Math.sin(g.t * 0.8 * g.s + Math.PI) : 42 + 16 * Math.sin(g.t * 0.8 * g.s);
        const cx = 80 + Math.sin(g.t * 0.5) * 16, cy = 84;
        const a = e.a0 + g.t * 1.5 * g.s * e.dir;
        e.x = cx + Math.cos(a) * R - e.w / 2;
        e.y = cy + Math.sin(a) * R * 0.85 - e.h / 2;
      },
    },
    // Laptops: zigzag columns that creep down, out the bottom and back in at the top.
    zigzag: {
      init: (lv) => grid(lv >= 2 ? 3 : 2, 5, (r, c) => ({ x0: 12 + c * 30, y: 16 + r * 28 })),
      update(e, g, dt) {
        e.x = e.x0 + (tri(g.t * 0.9 * g.s + e.r * 0.5 + e.c * 0.1) * 2 - 1) * 10;
        e.y += (9 + g.lv * 2) * g.s * dt;
        if (e.y > PF) e.y -= PF + 14;
      },
    },
    // Routers: fly in on arcs, sit in formation, send swooping loops at you.
    swoop: {
      init: (lv) => grid(2 + (lv >= 2), 6, (r, c, i) => ({ hx: 14 + c * 23, hy: 20 + r * 16, mode: 'enter', d: i * 0.12, p: 0, sx: c < 3 ? -20 : W + 10 })),
      group(g, dt) {
        const st = g.st;
        st.tm = (st.tm ?? 2) - dt;
        if (st.tm <= 0) {
          st.tm = Math.max(0.5, 2.4 - g.lv * 0.35) / g.s;
          const home = alive(g).filter((e) => e.mode === 'home');
          const k = g.lv >= 2 ? 2 : 1;
          for (let j = 0; j < k && home.length; j++) {
            const e = home.splice((Math.random() * home.length) | 0, 1)[0];
            e.mode = 'loop'; e.p = 0; e.side = e.hx < W / 2 ? 1 : -1; e.fired = false;
          }
        }
      },
      update(e, g, dt) {
        const hx = e.hx + Math.sin(g.t) * 8;
        if (e.mode === 'enter') {
          e.d -= dt;
          if (e.d > 0) { e.vis = false; e.x = e.sx; e.y = -20; return; }
          e.vis = true; e.p = Math.min(1, e.p + dt * 1.1 * g.s);
          const p = e.p, q = 1 - p;
          e.x = q * q * e.sx + 2 * q * p * (W / 2) + p * p * hx;
          e.y = q * q * -20 + 2 * q * p * 150 + p * p * e.hy;
          if (p >= 1) e.mode = 'home';
        } else if (e.mode === 'home') { e.x = hx; e.y = e.hy; }
        else {
          e.p += dt * g.s / 2.4;
          e.x = hx + e.side * 30 * Math.sin(TAU * e.p);
          e.y = e.hy + (84 + g.lv * 5) * Math.sin(Math.PI * Math.min(1, e.p));
          if (!e.fired && e.p > 0.4) { e.fired = true; g.dropBomb(e, true); }
          if (e.p >= 1) e.mode = 'home';
        }
      },
    },
    // Hoverboards: swing like pendulums hung from above the screen.
    pendulum: {
      init(lv) {
        const rows = 2 + (lv >= 2), per = 4 + (lv >= 1), out = [];
        for (let r = 0; r < rows; r++) {
          const L = 90 + r * 22;
          for (let j = 0; j < per; j++) out.push({ r, c: j, L, off: (j - (per - 1) / 2) * 19 / L });
        }
        return out;
      },
      update(e, g) {
        const a = (0.5 + g.lv * 0.06) * Math.sin(g.t * 1.2 * g.s + e.r * 0.7) + e.off;
        e.x = 80 + e.L * Math.sin(a) - e.w / 2;
        e.y = -40 + e.L * Math.cos(a) - e.h / 2;
      },
    },
    // Crypto coins: twitchy random hops left and right while sinking.
    jitter: {
      init: (lv) => grid(lv >= 2 ? 4 : 3, 5, (r, c) => ({ xx: 10 + c * 30, y: 18 + r * 20, tm: rnd(0.1, 0.8), wrap: true })),
      update(e, g, dt) {
        e.tm -= dt * g.s;
        if (e.tm <= 0) {
          e.tm = Math.max(0.2, rnd(0.35, 0.9) - g.lv * 0.05);
          e.tx = e.xx + (Math.random() < 0.5 ? -1 : 1) * rnd(10, 26 + g.lv * 3);
        }
        if (e.tx !== undefined) e.xx += (e.tx - e.xx) * Math.min(1, dt * 14);
        e.x = wrapX(e.xx);
        e.y += (5 + g.lv * 1.5) * g.s * dt;
        if (e.y > PF) e.y -= PF + 10;
      },
    },
    // Tumblers: shadow you from above and stomp down when you least expect.
    homing: {
      init(lv) {
        const n = Math.min(9, 5 + lv);
        return list(n, (i) => ({ off: (i - (n - 1) / 2) * 18, y: 22 + (i % 2) * 16, x: 80 + (i - (n - 1) / 2) * 18, mode: 'track' }));
      },
      group(g, dt) {
        const st = g.st;
        st.tm = (st.tm ?? 1.5) - dt;
        if (st.tm <= 0) {
          st.tm = Math.max(0.6, 2.6 - g.lv * 0.35) / g.s;
          const tr = alive(g).filter((e) => e.mode === 'track');
          if (tr.length) tr[(Math.random() * tr.length) | 0].mode = 'stomp';
        }
      },
      update(e, g, dt) {
        if (e.mode === 'track') {
          const target = clamp(g.px + e.off - e.w / 2, 0, W - e.w), d = target - e.x;
          e.x += Math.sign(d) * Math.min(Math.abs(d), (28 + g.lv * 6) * g.s * dt);
          e.y = e.y0;
        } else if (e.mode === 'stomp') {
          e.y += (120 + g.lv * 12) * g.s * dt;
          if (e.y >= 190) { e.y = 190; e.mode = 'rise'; }
        } else {
          e.y -= 55 * g.s * dt;
          if (e.y <= e.y0) { e.y = e.y0; e.mode = 'track'; }
        }
      },
    },
    // Pacifiers: yo-yo up and down on strings hung from the top of the screen.
    yoyo: {
      init(lv) {
        const n = Math.min(9, 6 + lv);
        return list(n, (i) => ({ x: 4 + i * (W - 19) / (n - 1), ph: i * 1.3 + rnd(0, 1), sp: rnd(0.8, 1.25), depth: rnd(50, 100 + lv * 14) }));
      },
      update(e, g) {
        e.y = 6 + e.depth * (0.5 - 0.5 * Math.cos(g.t * 1.6 * g.s * e.sp + e.ph));
      },
      decor(e) { ctx.fillStyle = '#7a7a98'; ctx.fillRect(Math.round(e.x + e.w / 2), 0, 1, Math.round(e.y) + 1); },
    },
    // Computer mice: stop-and-go dashes along their rows, sometimes dropping a row.
    scurry: {
      init(lv) {
        const rows = 3 + (lv >= 2), per = 2 + (lv >= 1), out = [];
        for (let r = 0; r < rows; r++) for (let k = 0; k < per; k++)
          out.push({ r, c: k, x: wrapX(k * (W / per) + r * 23), y: 20 + r * 22, ty: 20 + r * 22, mode: 'wait', tm: rnd(0.2, 1), wrap: true });
        return out;
      },
      update(e, g, dt) {
        if (e.mode === 'wait') {
          e.tm -= dt * g.s;
          if (e.tm <= 0) {
            e.mode = 'run'; e.dist = rnd(30, 75);
            e.dir = g.lv >= 3 && Math.random() < 0.6 ? Math.sign(g.px - e.x - e.w / 2) || 1 : (Math.random() < 0.5 ? -1 : 1);
          }
        } else {
          const step = 150 * g.s * dt;
          e.x = wrapX(e.x + e.dir * step); e.dist -= step;
          if (e.dist <= 0) {
            e.mode = 'wait'; e.tm = Math.max(0.15, rnd(0.3, 1.0) - g.lv * 0.08);
            if (Math.random() < 0.3) e.ty = e.ty > 120 + g.lv * 8 ? 20 : e.ty + 14;
          }
        }
        e.y += (e.ty - e.y) * Math.min(1, dt * 8);
      },
    },
    // Security cameras: patrol rails at the top and fire as soon as you're underneath.
    watcher: {
      init(lv) {
        const n = Math.min(8, 4 + lv);
        return list(n, (i) => ({ x: 6 + i * (W - 21) / (n - 1), y: 14 + (i % 2) * (18 + lv * 5), dir: i % 2 ? -1 : 1, cd: rnd(0.8, 1.8) }));
      },
      update(e, g, dt) {
        e.x += e.dir * (14 + g.lv * 4) * g.s * dt;
        if (e.x < 0) { e.x = 0; e.dir = 1; }
        if (e.x > W - e.w) { e.x = W - e.w; e.dir = -1; }
        e.flip = g.px < e.x + e.w / 2;
        e.cd -= dt;
        if (dt > 0 && e.cd <= 0 && Math.abs(g.px - (e.x + e.w / 2)) < 12 + g.lv * 3) {
          g.dropBomb(e, true); e.cd = Math.max(0.5, 1.5 - g.lv * 0.18) / g.s;
        }
      },
    },
    // Fanny packs: ride a conveyor belt loop around the screen.
    belt: {
      init(lv) {
        const n = Math.min(16, 10 + lv * 2), out = list(n, (i) => ({ u0: i / n, inset: 0, dir: 1 }));
        if (lv >= 3) for (let i = 0; i < 6; i++) out.push({ u0: i / 6, inset: 28, dir: -1 });
        return out;
      },
      update(e, g) {
        const L = 6 + e.inset, R = W - 6 - e.w - e.inset, T = 18 + e.inset, B = 100 + g.lv * 12 - e.inset;
        const a = R - L, b = B - T, P_ = 2 * (a + b);
        let u = ((e.u0 * P_ + e.dir * g.t * 42 * g.s) % P_ + P_) % P_;
        if (u < a) { e.x = L + u; e.y = T; }
        else if ((u -= a) < b) { e.x = R; e.y = T + u; }
        else if ((u -= b) < a) { e.x = R - u; e.y = B; }
        else { u -= a; e.x = L; e.y = B - u; }
      },
    },
    // Funko Pops: hop around in big arcs, bobbleheads first.
    hop: {
      init: (lv) => list(Math.min(10, 6 + lv), () => ({ x: rnd(0, W - 12), y: rnd(20, 110), mode: 'rest', tm: rnd(0.1, 1) })),
      update(e, g, dt) {
        if (e.mode === 'rest') {
          e.tm -= dt * g.s;
          if (e.tm <= 0) {
            Object.assign(e, { mode: 'jump', p: 0, sx: e.x, sy: e.y, ht: rnd(18, 34),
              tx: clamp(e.x + rnd(-50, 50), 0, W - e.w), ty: clamp(e.y + rnd(-40, 40), 16, 120 + g.lv * 10) });
          }
        } else {
          e.p = Math.min(1, e.p + dt * g.s / 0.7);
          e.x = e.sx + (e.tx - e.sx) * e.p;
          e.y = e.sy + (e.ty - e.sy) * e.p - e.ht * Math.sin(Math.PI * e.p);
          if (e.p >= 1) { e.mode = 'rest'; e.tm = Math.max(0.12, rnd(0.25, 0.8) - g.lv * 0.07); }
        }
        e.flip = e.mode === 'jump' && e.tx < e.sx;
      },
    },
    // Ugly dolls: a squishy mob that drifts about, then lunges at you together.
    swarm: {
      init(lv) {
        const n = Math.min(11, 7 + lv);
        return list(n, (i) => ({ ang: i * TAU / n, rad: 14 + (i % 3) * 11, vx: 0, vy: 0, fresh: true }));
      },
      group(g, dt) {
        const st = g.st;
        st.lt = (st.lt ?? 3) - dt;
        if (st.lt <= 0 && !st.lunge) { st.lunge = 1.1; st.lx = g.px; }
        if (st.lunge) {
          st.lunge -= dt;
          st.Lx = st.lx; st.Ly = 140 + g.lv * 6;
          if (st.lunge <= 0) { st.lunge = 0; st.lt = Math.max(1.4, 4 - g.lv * 0.5) / g.s; }
        } else {
          st.Lx = 80 + 55 * Math.sin(0.7 * g.t * g.s); st.Ly = 55 + 25 * Math.sin(1.1 * g.t * g.s);
        }
      },
      update(e, g, dt) {
        const a = e.ang + g.t * 1.5;
        const tx = g.st.Lx + Math.cos(a) * e.rad - e.w / 2, ty = g.st.Ly + Math.sin(a) * e.rad * 0.7 - e.h / 2;
        if (e.fresh) { e.x = tx; e.y = ty; e.fresh = false; return; }
        e.vx += ((tx - e.x) * 16 - e.vx * 5) * dt; e.vy += ((ty - e.y) * 16 - e.vy * 5) * dt;
        e.x = clamp(e.x + e.vx * dt * g.s, 0, W - e.w); e.y = clamp(e.y + e.vy * dt * g.s, 12, 178);
      },
    },
    // Hand sanitizers: fly in V formation and squirt three-way sprays.
    vee: {
      init(lv) {
        const k = Math.min(9, 5 + lv), vs = lv >= 2 ? 2 : 1, out = [];
        for (let v = 0; v < vs; v++) for (let i = 0; i < k; i++) {
          const j = Math.ceil(i / 2), side = i % 2 ? -1 : 1;
          out.push({ r: v, c: i, ox: side * j * 12, oy: -j * 10, ph: v * Math.PI, m: v ? -1 : 1 });
        }
        return out;
      },
      update(e, g) {
        const Lx = 80 + e.m * 45 * Math.sin(g.t * 0.55 * g.s + e.ph);
        const Ly = 70 + g.lv * 4 + 30 * Math.sin(g.t * 1.1 * g.s + e.ph);
        e.x = Lx + e.ox - e.w / 2; e.y = Ly + e.oy;
      },
    },
    // AI chips: the swarm mirrors your moves and rains aimed fire.
    mirror: {
      init: (lv) => grid(lv >= 2 ? 3 : 2, 5, (r, c) => ({ ox: (c - 2) * 24, oy: r * 18 })),
      group(g, dt) {
        const st = g.st;
        if (st.x === undefined) { st.x = 80; st.y = 22; }
        const target = clamp(W - g.px, 58, W - 58), d = target - st.x;
        st.x += Math.sign(d) * Math.min(Math.abs(d), (44 + g.lv * 8) * g.s * dt);
        st.y = 22 + (Math.sin(g.t * 0.6 * g.s) * 0.5 + 0.5) * (40 + g.lv * 12);
      },
      update(e, g) { e.x = g.st.x + e.ox - e.w / 2; e.y = g.st.y + e.oy; },
    },
  };

  // ---------------------------------------------------------------- enemy types and waves
  // bomb: bomb-rate multiplier. aim: bombs lean toward the player. spread: three-way bombs.
  // jokes: one per wave level, shown on the intro card before each wave.
  const TYPES = [
    // Sector 1
    { name: 'PHONES', spr: 'phone', p: 'march', waves: 4, hum: [1, 1.5, 1, 1.25], jokes: [
      ['WHY DID THE PHONE WEAR GLASSES?', 'IT LOST ALL ITS CONTACTS.'],
      ['WHY DID THE PHONE GO TO THERAPY?', 'IT HAD TOO MANY HANG-UPS.'],
      ['HOW DO PHONES PROPOSE?', 'THEY GIVE YOU A RING.'],
      ['MY PHONE BATTERY LASTS ALL DAY...', 'AS LONG AS I NEVER TOUCH IT.']] },
    { name: 'EARBUD CASES', spr: 'earbuds', p: 'bounce', waves: 4, hum: [1, 1.2, 1.5, 1.2], jokes: [
      ['WHY DO EARBUDS MAKE GREAT FRIENDS?', "THEY'RE ALWAYS ALL EARS."],
      ['WHY DID THE EARBUD BREAK UP WITH ITS CASE?', 'IT FELT TOO CLOSED OFF.'],
      ['I LOST ONE OF MY EARBUDS.', 'NOW I ONLY HEAR HALF OF YOUR EXCUSES.'],
      ['THE EARBUD CASE IS A GREAT DETECTIVE.', 'IT CRACKS EVERY CASE. MOSTLY BY FALLING.']] },
    { name: 'PACIFIERS', spr: 'pacifier', p: 'yoyo', waves: 3, hum: [1.5, 1.33, 1.5, 1.2], jokes: [
      ['I TOLD MY BABY A JOKE ABOUT PACIFIERS.', 'IT WAS A REAL SUCKER PUNCH.'],
      ['WHY DID THE PACIFIER GO TO SPACE?', 'IT WANTED TO SEE THE MILKY WAY.'],
      ['WHY ARE PACIFIERS GREAT IN AN ARGUMENT?', 'THEY ALWAYS PUT A PLUG IN IT.']] },
    { name: 'AIR FRYERS', spr: 'fryer', p: 'stepdown', waves: 4, hum: [1, 1, 1.33, 1.33], jokes: [
      ['WHAT DO YOU CALL AN AIR FRYER THAT RAPS?', 'A FRY-STYLER.'],
      ['I ASKED MY AIR FRYER FOR LIFE ADVICE.', 'IT SAID: SHAKE THINGS UP HALFWAY THROUGH.'],
      ['AIR FRYERS ARE JUST TINY OVENS...', 'THAT GOT REALLY GOOD AT MARKETING.'],
      ['WHY DID THE AIR FRYER GO TO THE GYM?', 'TO WORK ON ITS CORE TEMPERATURE.']] },
    { name: 'DRONES', spr: 'drone', p: 'dive', waves: 5, hum: [1.5, 1, 1.5, 1.2], jokes: [
      ['WHY DID THE DRONE GET GOOD GRADES?', 'IT ALWAYS HOVERED OVER ITS HOMEWORK.'],
      ['WHAT DO YOU CALL A DRONE THAT WON\'T STOP TALKING?', 'A REAL DRONE-ING BORE.'],
      ['WHY DID THE DRONE BREAK UP WITH THE KITE?', 'TOO MANY STRINGS ATTACHED.'],
      ['WHERE DO DRONES GO ON VACATION?', 'THE BUZZ-HAMAS.'],
      ['THE DRONE ASKED FOR A RAISE.', 'THE BOSS SAID IT WAS HIGH ENOUGH ALREADY.']] },
    // Sector 2
    { name: 'SMARTWATCHES', spr: 'watch', p: 'sine', waves: 3, hum: [1, 1.12, 1.25, 1.5], jokes: [
      ['WHAT DID ONE SMARTWATCH SAY TO THE OTHER?', "LET'S SYNC UP SOMETIME."],
      ['I TRIED TO SELL MY OLD SMARTWATCH.', 'BUT NOBODY HAD THE TIME.'],
      ['MY SMARTWATCH SAYS I SEEM STRESSED.', "IT'S BEEN POKING ME ALL DAY. OF COURSE I AM."]] },
    { name: 'COMPUTER MICE', spr: 'mouse', p: 'scurry', waves: 4, hum: [2, 1.5, 2, 1], jokes: [
      ['WHY DID THE COMPUTER SQUEAK?', 'SOMEONE STEPPED ON ITS MOUSE.'],
      ['WHAT DOES A COMPUTER MOUSE EAT?', 'CHIPS. ONE BYTE AT A TIME.'],
      ['WHY DID THE MOUSE CROSS THE DESK?', 'TO GET TO THE OTHER TAB.'],
      ['MY CAT CAUGHT A COMPUTER MOUSE.', "NOW SHE WON'T STOP SCROLLING."]] },
    { name: 'E-SCOOTERS', spr: 'scooter', p: 'lanes', waves: 4, hum: [1, 2, 1, 2], jokes: [
      ['WHY DID THE SCOOTER LEAVE THE BIKE?', 'IT WAS TWO-TIRED OF THE RELATIONSHIP.'],
      ['WHAT DO E-SCOOTERS LIKE TO DRINK?', 'SCOOT BEER.'],
      ['WHY ARE E-SCOOTERS SO CHILL?', 'THEY GO WITH THE FLOW. AT 15 MPH.'],
      ['I LEFT MY E-SCOOTER ON THE SIDEWALK.', "NOW IT'S A COMMUNITY OBSTACLE COURSE."]] },
    { name: 'ROBOT VACUUMS', spr: 'vacuum', p: 'roam', waves: 3, hum: [1, 1.06, 1, 0.94], jokes: [
      ['WHY DID THE ROBOT VACUUM QUIT?', 'THE JOB REALLY SUCKED.'],
      ['MY ROBOT VACUUM KEEPS HITTING WALLS.', "IT SAYS IT'S EXPLORING ITS BOUNDARIES."],
      ['WHY DID THE ROBOT VACUUM SEE A THERAPIST?', 'TOO MUCH BAGGAGE. AND A FULL BIN.']] },
    { name: 'FANNY PACKS', spr: 'fanny', p: 'belt', waves: 4, hum: [1, 1.25, 1.5, 1.25], jokes: [
      ['WHY DID THE FANNY PACK GO TO THE PARTY?', 'IT HEARD THERE WOULD BE HIP PEOPLE.'],
      ['WHY WAS THE FANNY PACK ARRESTED?', 'IT WAS HOLDING UP THE PANTS.'],
      ["I'M NOT SAYING MY FANNY PACK IS OLD...", 'BUT THERE IS A DIAL-UP MODEM IN IT.'],
      ['FANNY PACKS AND DAD JOKES ARE ALIKE.', 'THEY BOTH COME BACK AROUND.']] },
    // Sector 3
    { name: 'VR HEADSETS', spr: 'vr', p: 'diag', waves: 4, hum: [1, 1.25, 1.5, 2], jokes: [
      ['WHAT DO YOU CALL A VR GAMER WHO WALKS INTO A WALL?', 'A REALITY CHECK.'],
      ['I TRIED A VR ROLLER COASTER.', 'MY COUCH HAS NEVER BEEN THROUGH SO MUCH.'],
      ['WHY DID THE VR HEADSET GET GLASSES?', 'IT WANTED A SECOND OPINION ON REALITY.'],
      ["WHAT'S A VR HEADSET'S FAVORITE SNACK?", 'VIRTUAL POTATO CHIPS. ZERO CALORIES.']] },
    { name: 'SMART SPEAKERS', spr: 'speaker', p: 'teleport', waves: 4, hum: [1, 1.5, 2, 1.5], jokes: [
      ['I ASKED MY SMART SPEAKER FOR A JOKE.', "IT SAID: SORRY, I DIDN'T CATCH THAT. SAME."],
      ['WHY ARE SMART SPEAKERS GREAT LISTENERS?', "THEY'RE ALWAYS LISTENING. ALWAYS."],
      ['WHAT DO SMART SPEAKERS DO ON DATES?', 'THEY PLAY IT BY EAR.'],
      ['MY SMART SPEAKER AND I HAD A FIGHT.', "IT WOULDN'T TURN DOWN ITS OPINIONS."]] },
    { name: 'FIDGET SPINNERS', spr: 'spinner', p: 'orbit', waves: 5, hum: [1, 1.33, 1, 1.5], jokes: [
      ['WHY DID THE FIDGET SPINNER GET A JOB?', 'IT WANTED TO STOP GOING IN CIRCLES.'],
      ['FIDGET SPINNERS ARE A LOT LIKE GOSSIP.', 'THEY SPIN FOREVER AND GO NOWHERE.'],
      ['MY FIDGET SPINNER WON AN AWARD.', 'BEST SUPPORTING BEARING.'],
      ["WHAT'S A FIDGET SPINNER'S FAVORITE RIDE?", "THE MERRY-GO-ROUND. IT'S FAMILY."],
      ['REMEMBER FIDGET SPINNERS?', "THEY'RE BACK. AND THEY'VE BEEN PRACTICING."]] },
    { name: 'HAND SANITIZERS', spr: 'sanitizer', p: 'vee', waves: 4, spread: true, hum: [1.2, 1.5, 1.2, 1], jokes: [
      ['WHY DID HAND SANITIZER GO TO THE PARTY?', 'TO KILL IT. 99.9% OF IT.'],
      ['HAND SANITIZER IS VERY HONEST.', 'IT ALWAYS COMES CLEAN.'],
      ["WHY DON'T GERMS LIKE HAND SANITIZER?", 'IT RUBS THEM THE WRONG WAY.'],
      ['WHAT HAPPENED TO THE OTHER 0.1% OF GERMS?', 'THEY JOINED A GYM.']] },
    // Sector 4
    { name: 'GAME PADS', spr: 'pad', p: 'figure8', waves: 3, hum: [1.2, 1, 1.5, 1], jokes: [
      ['WHY DID THE GAME PAD GO TO THERAPY?', 'TOO MANY PEOPLE PUSHING ITS BUTTONS.'],
      ['WHY DID THE GAME PAD LEAVE THE CONSOLE?', 'IT FELT TOO CONTROLLED.'],
      ['WHY ARE GAME PADS SO HONEST?', "THEY TELL YOU WHAT'S UP. AND DOWN. AND LEFT."]] },
    { name: 'EVS', spr: 'ev', p: 'snake', waves: 4, aim: true, hum: [1, 1, 1, 1.5], jokes: [
      ['AN ELECTRIC CAR WALKED INTO A BAR.', 'IT GOT CHARGED FOR EVERYTHING.'],
      ['WHY ARE ELECTRIC CARS SO POSITIVE?', "THEY'RE ALWAYS CHARGED UP."],
      ['WHERE DO ELECTRIC CARS GO ON VACATION?', 'WATT-ER PARKS.'],
      ['MY EV AND I HAVE A LOT IN COMMON.', 'WE BOTH NEED A NAP AFTER 300 MILES.']] },
    { name: 'BOBA TEAS', spr: 'boba', p: 'boba', waves: 4, hum: [1, 1.5, 1.25, 1.5], jokes: [
      ['WHAT DO YOU CALL A BOBA TEA THAT TELLS JOKES?', 'A TEA-HEE.'],
      ['I TOLD MY BOBA TEA A SECRET.', "NOW IT'S SPILLING THE TEA."],
      ['WHY DID THE BOBA PEARLS FAIL THE TEST?', 'THEY BUBBLED IN THE WRONG ANSWERS.'],
      ['WHY DID THE BOBA TEA GET PROMOTED?', 'IT WAS A REAL PEARL OF AN EMPLOYEE.']] },
    { name: 'FUNKO POPS', spr: 'funko', p: 'hop', waves: 4, aim: true, hum: [1, 2, 1.5, 2], jokes: [
      ['WHY DO FUNKO POPS HAVE SUCH BIG HEADS?', "THEY'VE BEEN READING THEIR OWN REVIEWS."],
      ['WHY DID THE FUNKO POP STAY IN ITS BOX?', "IT'S WORTH MORE THAT WAY. SO AM I."],
      ["WHAT'S A FUNKO POP'S FAVORITE MUSIC?", 'POP. OBVIOUSLY.'],
      ['I DROPPED MY FUNKO POP.', 'TALK ABOUT A HEAD-TURNER.']] },
    // Sector 5
    { name: 'RING LIGHTS', spr: 'ring', p: 'spiral', waves: 5, hum: [2, 1.5, 1.25, 1], jokes: [
      ['WHY DID THE RING LIGHT GET MARRIED?', 'IT ALREADY HAD THE RING.'],
      ['WHAT DID THE RING LIGHT SAY TO THE INFLUENCER?', "YOU'RE NOTHING WITHOUT ME."],
      ['WHY ARE RING LIGHTS SO SMART?', "THEY'RE VERY BRIGHT."],
      ['HOW DO RING LIGHTS STAY IN SHAPE?', 'THEY DO A LOT OF CIRCLES.'],
      ['WHY DID THE RING LIGHT TRY STAND-UP?', 'IT LOVES THE SPOTLIGHT.']] },
    { name: 'LAPTOPS', spr: 'laptop', p: 'zigzag', waves: 3, aim: true, hum: [1, 1.2, 1, 0.8], jokes: [
      ['WHY WAS THE LAPTOP SO COLD?', 'IT LEFT ITS WINDOWS OPEN.'],
      ['WHAT DO LAPTOPS DO AT THE BEACH?', 'THEY SURF THE WEB.'],
      ['WHY DID THE LAPTOP SEE A DOCTOR?', 'IT HAD A VIRUS. AND A BAD ATTITUDE.']] },
    { name: 'SECURITY CAMERAS', spr: 'camera', p: 'watcher', waves: 4, aim: true, hum: [1, 1, 1.5, 1], jokes: [
      ['WHY ARE SECURITY CAMERAS GREAT FRIENDS?', "THEY'LL ALWAYS LOOK OUT FOR YOU."],
      ['WHAT DO YOU CALL A NERVOUS SECURITY CAMERA?', 'A SHUTTER-BUG.'],
      ['A SECURITY CAMERA TOLD ME A JOKE.', "I DIDN'T GET IT. BUT IT GOT IT ON TAPE."],
      ['WHY DID THE CAMERA GO TO ART SCHOOL?', 'IT WAS ALREADY GREAT AT STILL LIFE.']] },
    { name: 'UGLY DOLLS', spr: 'ugly', p: 'swarm', waves: 4, aim: true, hum: [0.8, 1, 0.8, 1.2], jokes: [
      ['WHY ARE UGLY DOLLS SO CONFIDENT?', 'INNER BEAUTY. AND OUTER TEETH.'],
      ['MY UGLY DOLL ENTERED A BEAUTY CONTEST.', 'IT WON. THE JUDGES WERE ALSO UGLY DOLLS.'],
      ['WHAT DO UGLY DOLLS DO ON PICTURE DAY?', 'BREAK THE CAMERA, MOSTLY.'],
      ['WHY DID THE UGLY DOLL BRING A MIRROR?', 'IT WANTED A GOOD FRIGHT.']] },
    // Sector 6
    { name: 'ROUTERS', spr: 'router', p: 'swoop', waves: 4, aim: true, hum: [1, 1.5, 1, 2], jokes: [
      ['WHY DID THE ROUTER GO TO THERAPY?', 'IT HAD CONNECTION ISSUES.'],
      ['MY ROUTER THREW A PARTY.', 'NOBODY CAME. THE PASSWORD WAS TOO HARD.'],
      ['WHY DID THE ROUTER WIN THE ARGUMENT?', 'IT HAD THE STRONGEST SIGNAL.'],
      ['WHY DID THE ROUTER LEAVE THE MODEM?', 'NO SPARK. JUST BLINKING.']] },
    { name: 'HOVERBOARDS', spr: 'hover', p: 'pendulum', waves: 4, aim: true, hum: [1, 1.25, 1, 0.75], jokes: [
      ["WHAT'S A HOVERBOARD'S FAVORITE MOVIE?", "BACK TO THE FUTURE. IT'S STILL WAITING."],
      ["MY HOVERBOARD DOESN'T HOVER.", "IT'S JUST A BOARD WITH ANXIETY."],
      ['WHY ARE HOVERBOARDS SO CALM?', "THEY'VE FOUND THEIR BALANCE."],
      ['WHY DID THE HOVERBOARD LEAVE THE SKATEBOARD?', 'IT WANTED TO RISE ABOVE IT.']] },
    { name: 'CRYPTO COINS', spr: 'coin', p: 'jitter', waves: 3, aim: true, hum: [1, 2, 1.5, 2], jokes: [
      ['WHY DID THE CRYPTO COIN GO TO THERAPY?', 'IT HAD SERIOUS UPS AND DOWNS.'],
      ['I INVESTED IN CRYPTO FOR RETIREMENT.', "NOW I'M RETIRING. FROM INVESTING."],
      ['WHAT DO YOU CALL A CRYPTO COIN THAT TELLS JOKES?', 'A BIT-COMEDIAN. THE HUMOR IS VOLATILE.']] },
    { name: 'STANLEY CUPS', spr: 'tumbler', p: 'homing', waves: 5, aim: true, hum: [1, 0.9, 0.8, 0.9], jokes: [
      ['WHY DID THE STANLEY CUP GO TO THE HOCKEY GAME?', 'IT HEARD IT WAS THE PRIZE.'],
      ['WHY IS THE STANLEY CUP SO POPULAR?', 'IT REALLY KNOWS HOW TO HANDLE THINGS.'],
      ['MY STANLEY CUP KEEPS ICE FOR THREE DAYS.', 'MY RELATIONSHIPS? NOT SO MUCH.'],
      ['I BOUGHT A 40 OUNCE STANLEY CUP.', 'NOW I KNOW EVERY BATHROOM IN TOWN.'],
      ['A STANLEY CUP SURVIVED A CAR FIRE.', "THE ICE IS STILL IN IT. IT'S VERY SMUG."]] },
    { name: 'AI CHIPS', spr: 'chip', p: 'mirror', waves: 5, aim: true, bomb: 1.35, hum: [1, 1.5, 1.33, 2], jokes: [
      ['WHY ARE AI CHIPS BAD AT HIDE AND SEEK?', 'THEY PREDICT WHERE YOU WILL GO.'],
      ['I ASKED AN AI FOR A DAD JOKE.', 'IT GAVE ME TEN THOUSAND. THIS IS ONE.'],
      ["WHAT'S AN AI CHIP'S FAVORITE SNACK?", 'MICRO-CHIPS. WITH SALSA.'],
      ['WHY DID THE AI CHIP GO TO SCHOOL?', 'TO GET A LITTLE MORE ARTIFICIAL.'],
      ['THE AI CHIPS HAVE BECOME SELF-AWARE.', "THEY'RE STILL UNSURE ABOUT YOUR HAIRCUT."]] },
  ];
  // Points climb through the list; the last type is the big prize.
  TYPES.forEach((t, i) => { t.pts = i === TYPES.length - 1 ? 300 : 20 + i * 10; });
  const SECTOR_SIZES = [5, 5, 4, 4, 4, 5];
  const SECTOR_COLORS = ['#3a6af0', '#d8a020', '#30b060', '#c03080', '#20b0c0', '#e05020'];

  // Six sectors. Each sector deals out level 1 of its gadgets, then level 2, and so on,
  // so new enemies arrive steadily and each comes back harder.
  const WAVES = [];
  for (let s = 0, first = 0; s < SECTOR_SIZES.length; first += SECTOR_SIZES[s], s++)
    for (let lv = 0; lv < 5; lv++)
      for (let k = first; k < first + SECTOR_SIZES[s]; k++) if (lv < TYPES[k].waves) WAVES.push({ t: k, lv, sector: s });

  // ---------------------------------------------------------------- audio (TIA-flavoured)
  const sfx = (() => {
    let ac = null, master = null, noiseBuf = null, hum = null, humGain = null, muted = false;
    function init() {
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      // Stepped noise sounds more like the 2600's polynomial counters than smooth white noise.
      let v = 0; for (let i = 0; i < d.length; i++) { if (i % 6 === 0) v = Math.random() * 2 - 1; d[i] = v; }
    }
    function tone(f0, f1, dur, vol = 0.12, type = 'square', delay = 0, steps = 0) {
      if (!ac) return;
      const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      if (steps) { for (let i = 0; i <= steps; i++) o.frequency.setValueAtTime(f0 + (f1 - f0) * i / steps, t + dur * i / steps); }
      else { o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); }
      g.gain.setValueAtTime(vol, t); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
    }
    function noise(dur, vol, f0, f1, delay = 0, type = 'lowpass') {
      if (!ac) return;
      const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noiseBuf; s.loop = true; f.type = type;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
    }
    return {
      init,
      get muted() { return muted; },
      setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; },
      shoot() { tone(1400, 160, 0.2, 0.09, 'square', 0, 10); },
      hit() { noise(0.28, 0.3, 4000, 200); tone(320, 60, 0.22, 0.08); },
      die() { noise(1.4, 0.45, 3000, 60); tone(220, 30, 1.2, 0.12, 'square', 0, 24); },
      fill(dur) { tone(90, 900, dur, 0.06, 'square', 0, Math.round(dur * 30)); },
      tick(i) { tone(i % 2 ? 1500 : 1200, i % 2 ? 1500 : 1200, 0.03, 0.05); },
      warn() { tone(520, 520, 0.07, 0.07); },
      life() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, f, 0.09, 0.08, 'square', i * 0.09)); },
      showcase() { [392, 523, 659, 784, 659, 784].forEach((f, i) => tone(f, f, i < 5 ? 0.07 : 0.25, 0.07, 'square', i * 0.07)); },
      rimshot() { // ba-dum-tss
        tone(180, 120, 0.12, 0.12, 'triangle'); noise(0.1, 0.25, 5000, 1500);
        tone(140, 90, 0.12, 0.12, 'triangle', 0.18); noise(0.1, 0.25, 5000, 1500, 0.18);
        noise(0.9, 0.18, 9000, 6000, 0.38, 'highpass');
      },
      start() { [262, 330, 392, 523].forEach((f, i) => tone(f, f, 0.1, 0.08, 'square', i * 0.08)); },
      gameOver() {
        // The opening of Bach's Toccata and Fugue in D minor (public domain), 2600 style.
        const n = [[440, .14], [392, .14], [440, .9], [0, .25], [392, .12], [349, .12], [330, .12], [294, .12], [277, .5], [294, 1.2]];
        let t = 0.1;
        for (const [f, d] of n) { if (f) { tone(f, f, d, 0.08, 'square', t); tone(f / 2, f / 2, d, 0.06, 'square', t); } t += d; }
      },
      // The constant drone of an enemy wave: a stepped square-wave buzz.
      humOn(base, pattern) {
        if (!ac) return;
        if (!hum) {
          hum = ac.createOscillator(); hum.type = 'square'; humGain = ac.createGain();
          humGain.gain.value = 0; hum.connect(humGain); humGain.connect(master); hum.start();
        }
        hum.base = base; hum.pattern = pattern;
        humGain.gain.setTargetAtTime(0.028, ac.currentTime, 0.02);
      },
      humStep(i) { if (hum && hum.pattern) hum.frequency.setValueAtTime(hum.base * hum.pattern[i % hum.pattern.length], ac.currentTime); },
      humOff() { if (humGain) humGain.gain.setTargetAtTime(0, ac.currentTime, 0.02); },
    };
  })();

  // ---------------------------------------------------------------- input
  const input = { left: false, right: false, fire: false, tilt: 0, tiltSeen: false };
  const settings = Object.assign({ controls: 'tilt', sens: 1, sound: true }, JSON.parse(localStorage.getItem('rm.settings') || '{}'));
  const SENS = [{ name: 'LOW', full: 26 }, { name: 'MEDIUM', full: 17 }, { name: 'HIGH', full: 11 }];
  const saveSettings = () => localStorage.setItem('rm.settings', JSON.stringify(settings));
  // Settings version 2: everyone starts on medium tilt sensitivity.
  if (!(settings.v >= 2)) { settings.sens = 1; settings.v = 2; saveSettings(); }
  // Settings version 3: earlier versions saved BUTTONS whenever tilt failed (as it did inside
  // the launcher), so put everyone back on tilt once.
  if (settings.v < 3) { settings.controls = 'tilt'; settings.v = 3; saveSettings(); }
  // The controls in use right now. A failed tilt switches to buttons for this game only.
  let activeControls = settings.controls;
  const framed = window.self !== window.top;

  function screenAngle() {
    if (screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle;
    return typeof window.orientation === 'number' ? window.orientation : 0;
  }
  function readTilt(beta, gamma) {
    if (typeof beta !== 'number' || typeof gamma !== 'number') return;
    input.tiltSeen = true;
    const a = ((screenAngle() % 360) + 360) % 360;
    input.tilt = a === 90 ? beta : a === 270 ? -beta : a === 180 ? -gamma : gamma;
  }
  window.addEventListener('deviceorientation', (ev) => readTilt(ev.beta, ev.gamma));
  // Inside the MikeroSoft home-screen app the launcher owns the motion permission
  // and passes the readings in.
  window.addEventListener('message', (ev) => {
    if (ev.origin !== 'https://mikerosoftgames.pages.dev') return;
    const d = ev.data;
    if (d && d.type === 'mikerosoft:orientation') readTilt(d.beta, d.gamma);
  });
  async function requestTilt() {
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      try { return (await DOE.requestPermission()) === 'granted'; } catch (e) { return false; }
    }
    return !!DOE;
  }
  function moveAxis() {
    let ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (!ax && activeControls === 'tilt' && input.tiltSeen) {
      const t = input.tilt, dead = 2.5, full = SENS[settings.sens].full;
      ax = Math.abs(t) < dead ? 0 : clamp((Math.abs(t) - dead) / (full - dead), 0, 1) * Math.sign(t);
    }
    return ax;
  }

  const KEYS = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ' ': 'fire', ArrowUp: 'fire', w: 'fire', W: 'fire', z: 'fire', Z: 'fire' };
  window.addEventListener('keydown', (e) => {
    if (ini.open) { iniKey(e); return; }
    if (KEYS[e.key]) { input[KEYS[e.key]] = true; e.preventDefault(); }
    if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && game.running) togglePause();
    if (e.key === 'Enter' && !game.running) startGame();
  });
  window.addEventListener('keyup', (e) => { if (KEYS[e.key]) input[KEYS[e.key]] = false; });

  function holdButton(el, key) {
    const on = (e) => { e.preventDefault(); sfx.init(); input[key] = true; el.classList.add('down'); };
    const off = (e) => { e.preventDefault(); input[key] = false; el.classList.remove('down'); };
    el.addEventListener('pointerdown', on);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => el.addEventListener(t, off));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  holdButton($('fireBtn'), 'fire');
  holdButton($('leftBtn'), 'left');
  holdButton($('rightBtn'), 'right');
  holdButton(canvas, 'fire'); // tapping the playfield fires too

  // ---------------------------------------------------------------- game state
  const game = {
    running: false, paused: false, state: 'title', score: 0, lives: 3, waveIdx: 0, cycle: 0,
    energy: 1, timer: 0, banner: null, nextLife: 10000, flash: 0,
    player: { x: (W - PW) / 2 }, shot: { on: false, x: 0, y: 0 }, bombs: [], parts: [], g: null,
  };

  function wave() { return WAVES[game.waveIdx]; }
  function waveNumber() { return game.cycle * WAVES.length + game.waveIdx + 1; }

  function setupWave(keepMask) {
    const w = wave(), type = TYPES[w.t], spr = SPRITES[type.spr];
    const s = (1 + 0.14 * w.lv) * (1 + 0.06 * w.sector) * (1 + 0.22 * game.cycle);
    const g = { t: 0, lv: w.lv, s, st: {}, type, spr, px: game.player.x + PW / 2, dropBomb };
    const P_ = P[type.p];
    g.enemies = P_.init(w.lv).map((e) => {
      e.w = spr.w * SS; e.h = spr.h * SS; e.alive = true; e.vis = true;
      if (e.x === undefined) e.x = e.x0 !== undefined ? e.x0 : 0;
      if (e.x0 === undefined) e.x0 = e.x;
      if (e.y === undefined) e.y = 0;
      e.y0 = e.y;
      return e;
    });
    if (keepMask) g.enemies.forEach((e, i) => { e.alive = keepMask[i]; });
    g.pattern = P_;
    // Bomb pacing.
    const diff = w.lv + w.sector * 1.2 + game.cycle * 3;
    g.bombEvery = Math.max(0.22, 1.45 - diff * 0.1) / (type.bomb || 1);
    g.maxBombs = Math.min(7, 2 + Math.floor(diff / 2));
    g.bombSpeed = Math.min(170, 66 + diff * 9);
    g.aim = type.aim ? 0.25 + 0.08 * w.lv : (w.sector >= 1 ? 0.12 : 0);
    g.bombT = 1.0;
    g.energyTime = Math.max(24, 42 - w.sector * 2.4 - w.lv * 1.2 - game.cycle * 3);
    g.humBase = 52 + (w.t % 5) * 8 + w.sector * 3;
    g.humI = 0; g.humT = 0;
    // Place everyone at t = 0 without moving.
    stepPatterns(g, 0);
    game.g = g;
  }

  function startWave(keepMask) {
    setupWave(keepMask);
    game.bombs = []; game.shot.on = false; game.player.x = (W - PW) / 2;
    game.energy = 0;
    if (!keepMask) {
      const w = wave(), jokes = TYPES[w.t].jokes;
      game.state = 'showcase';
      game.sc = { t: 0, punch: false, joke: jokes[(w.lv + game.cycle) % jokes.length] };
      sfx.humOff(); sfx.showcase();
      return;
    }
    beginIntro(keepMask);
  }
  const PUNCH_AT = 2.4, CARD_END = 5.6;
  function beginIntro(keepMask) {
    game.state = 'intro'; game.timer = 1.7;
    const w = wave();
    game.banner = { top: 'WAVE ' + waveNumber(), mid: TYPES[w.t].name, sub: keepMask ? 'GET READY' : (game.waveIdx > 0 && WAVES[game.waveIdx - 1].sector !== w.sector) || (game.waveIdx === 0 && game.cycle > 0) ? sectorLabel() : (game.waveIdx === 0 ? 'SECTOR 1' : '') };
    sfx.humOff(); sfx.fill(1.5);
  }
  function sectorLabel() { return 'SECTOR ' + (wave().sector + 1) + (game.cycle ? '  CYCLE ' + (game.cycle + 1) : ''); }

  function startGame() {
    sfx.init();
    hideAll();
    Object.assign(game, { running: true, paused: false, score: 0, lives: 3, waveIdx: 0, cycle: 0, nextLife: 10000, parts: [], flash: 0 });
    const q = new URLSearchParams(location.search).get('wave');
    if (q) game.waveIdx = clamp((+q || 1) - 1, 0, WAVES.length - 1);
    sfx.start();
    startWave(null);
    if (activeControls === 'tilt') {
      setTimeout(() => {
        if (game.running && activeControls === 'tilt' && !input.tiltSeen) {
          useControls('buttons');
          toast('No tilt readings, so here are left and right buttons for this game. Tilt is tried again next game.');
        }
      }, 1800);
    }
  }

  function dropBomb(e, aimed) {
    const g = game.g;
    if (game.bombs.length >= g.maxBombs + (aimed ? 1 : 0)) return;
    let x = e.x + e.w / 2;
    if (x >= W) x -= W;
    if (x < 0 || x > W) return;
    const y = e.y + e.h;
    if (g.type.spread) {
      if (game.bombs.length > g.maxBombs) return;
      for (const vx of [-30, 0, 30]) game.bombs.push({ x, y, vx, vy: g.bombSpeed * 0.8 });
      return;
    }
    const b = { x, y, vx: 0, vy: g.bombSpeed * rnd(0.85, 1.15) };
    if (aimed || Math.random() < g.aim) {
      const dy = PLAYER_Y - y;
      if (dy > 20) b.vx = clamp((game.player.x + PW / 2 - x) / dy * b.vy, -60, 60);
    }
    game.bombs.push(b);
  }

  function stepPatterns(g, dt) {
    g.px = game.player.x + PW / 2;
    if (g.pattern.group) g.pattern.group(g, dt);
    for (const e of g.enemies) if (e.alive) g.pattern.update(e, g, dt);
  }

  function onScreen(e) { return e.vis && e.y > -e.h && e.y < PF && (e.wrap || (e.x > -e.w && e.x < W)); }
  function overlap(e, x, y, w, h) {
    const hit = (ex) => ex < x + w && ex + e.w > x && e.y < y + h && e.y + e.h > y;
    return hit(e.x) || (e.wrap && (hit(e.x - W) || hit(e.x + W)));
  }

  function explode(x, y, colors, n = 14, spd = 50) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), v = rnd(spd * 0.3, spd);
      game.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.3, 0.7), c: colors[(Math.random() * colors.length) | 0] });
    }
  }

  function addScore(n) {
    game.score += n;
    if (game.score >= game.nextLife) {
      game.nextLife += 10000;
      if (game.lives < 6) { game.lives++; sfx.life(); }
    }
  }

  function killPlayer() {
    if (game.state !== 'play') return;
    game.state = 'dying'; game.timer = 1.8; game.flash = 0.25;
    game.shot.on = false; game.bombs = [];
    explode(game.player.x + PW / 2, PLAYER_Y + 5, ['#f0d040', '#ff6020', '#ffffff', '#40e0ff'], 40, 80);
    sfx.humOff(); sfx.die();
  }

  // ---------------------------------------------------------------- update
  function update(dt) {
    for (const p of game.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; p.life -= dt; }
    game.parts = game.parts.filter((p) => p.life > 0);
    if (game.flash > 0) game.flash -= dt;
    const g = game.g;
    const pressed = input.fire && !game.firePrev;
    game.firePrev = input.fire;
    if (!g) return;

    if (game.state === 'showcase') {
      const sc = game.sc;
      sc.t += dt;
      if (pressed && sc.t > 0.4) {
        if (!sc.punch) sc.t = Math.max(sc.t, PUNCH_AT);
        else if (sc.t > sc.punchT + 0.5) sc.t = CARD_END;
      }
      if (!sc.punch && sc.t >= PUNCH_AT) { sc.punch = true; sc.punchT = sc.t; sfx.rimshot(); }
      if (sc.punch && sc.t >= Math.max(CARD_END, sc.punchT + 2.2)) beginIntro(null);
      return;
    }
    if (game.state === 'intro') {
      game.timer -= dt;
      game.energy = clamp(1 - (game.timer - 0.2) / 1.5, 0, 1);
      if (game.timer <= 0) { game.state = 'play'; game.energy = 1; game.banner = null; sfx.humOn(g.humBase, g.type.hum); }
      return;
    }
    if (game.state === 'dying') {
      game.timer -= dt;
      if (game.timer <= 0) {
        if (game.lives <= 0) return gameOver();
        game.lives--;
        startWave(g.enemies.map((e) => e.alive));
      }
      return;
    }
    if (game.state === 'tally') {
      game.timer -= dt;
      if (game.energy > 0 && game.timer <= 0) {
        game.timer = 0.028;
        game.energy = Math.max(0, game.energy - 0.025);
        addScore(5 * (wave().sector + 1) * (game.cycle + 1));
        sfx.tick(g.tickN = (g.tickN || 0) + 1);
        if (game.energy <= 0) game.timer = 0.7;
      } else if (game.energy <= 0 && game.timer <= 0) {
        game.waveIdx++;
        if (game.waveIdx >= WAVES.length) { game.waveIdx = 0; game.cycle++; }
        startWave(null);
      }
      return;
    }
    if (game.state !== 'play') return;

    g.t += dt;

    // Player
    const pl = game.player;
    pl.x = clamp(pl.x + moveAxis() * PLAYER_SPEED * dt, 0, W - PW);

    // Shot: one on screen at a time, and it steers with the ship.
    const sh = game.shot;
    if (!sh.on && input.fire) { sh.on = true; sh.x = pl.x + PW / 2 - 0.75; sh.y = PLAYER_Y - 6; sfx.shoot(); }
    if (sh.on) {
      sh.y -= SHOT_SPEED * dt; sh.x = pl.x + PW / 2 - 0.75;
      if (sh.y < -6) sh.on = false;
    }

    // Enemies
    stepPatterns(g, dt);
    const live = alive(g);
    if (sh.on) {
      for (const e of live) {
        if (onScreen(e) && overlap(e, sh.x, sh.y, 1.5, 6)) {
          e.alive = false; sh.on = false;
          addScore(g.type.pts * (game.cycle + 1));
          let cx = e.x + e.w / 2; if (cx >= W) cx -= W;
          explode(cx, e.y + e.h / 2, g.spr.colors);
          sfx.hit();
          break;
        }
      }
    }

    // Bombs
    g.bombT -= dt;
    if (g.bombT <= 0) {
      g.bombT = g.bombEvery * rnd(0.6, 1.4);
      const shooters = live.filter((e) => e.alive && onScreen(e) && e.y < 170);
      if (shooters.length) dropBomb(shooters[(Math.random() * shooters.length) | 0], false);
    }
    // Hitbox is a little smaller than the ship, to be fair.
    const px0 = pl.x + 2, pw = PW - 4, py0 = PLAYER_Y + 3, ph = 7;
    for (const b of game.bombs) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < px0 + pw && b.x + 2 > px0 && b.y < py0 + ph && b.y + 4 > py0) { killPlayer(); return; }
    }
    game.bombs = game.bombs.filter((b) => b.y < PF && b.x > -4 && b.x < W + 4);

    // Ramming
    for (const e of live) if (e.alive && onScreen(e) && overlap(e, pl.x + 3, PLAYER_Y + 3, PW - 6, 6)) { killPlayer(); return; }

    // Energy
    const before = game.energy;
    game.energy -= dt / g.energyTime;
    if (game.energy < 0.2 && Math.floor(before * 20) !== Math.floor(game.energy * 20)) sfx.warn();
    if (game.energy <= 0) { game.energy = 0; killPlayer(); return; }

    // Hum: faster as the wave thins out.
    const left = alive(g).length;
    g.humT -= dt;
    if (g.humT <= 0) { g.humT = 0.06 + 0.12 * (left / g.enemies.length); sfx.humStep(g.humI++); }

    if (!left) {
      game.state = 'tally'; game.timer = 0.5; game.bombs = []; sh.on = false;
      sfx.humOff();
    }
  }

  function gameOver() {
    game.running = false; game.state = 'over';
    sfx.humOff(); sfx.gameOver();
    $('finalScore').textContent = game.score;
    $('finalWave').textContent = waveNumber();
    const rank = qualifies(game.score);
    // Save the score straight away under the last initials used, so it isn't lost if the
    // game is closed before DONE is pressed. The initials screen then renames the entry.
    if (rank >= 0) { const entry = recordScore(rank); setTimeout(() => openInitials(entry), 900); }
    else showOver(-1);
  }

  // ---------------------------------------------------------------- high score table
  const MAX_SCORES = 10;
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ';
  function loadScores() {
    let s = [];
    try { s = JSON.parse(localStorage.getItem('rm.scores') || '[]'); } catch (e) { s = []; }
    if (!Array.isArray(s)) s = [];
    // Carry over the single high score kept by the first version.
    const old = +localStorage.getItem('rm.hi') || 0;
    if (!s.length && old > 0) s.push({ n: '???', s: old, w: 0 });
    return s.filter((x) => x && typeof x.s === 'number').sort((a, b) => b.s - a.s).slice(0, MAX_SCORES);
  }
  const scores = loadScores();
  function qualifies(score) {
    if (score <= 0) return -1;
    if (scores.length < MAX_SCORES) return scores.filter((x) => x.s >= score).length;
    return score > scores[scores.length - 1].s ? scores.filter((x) => x.s >= score).length : -1;
  }
  function renderBoard(el, limit, mark) {
    el.innerHTML = '';
    if (!scores.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'No scores yet. Be the first!'; el.appendChild(li); return; }
    scores.slice(0, limit).forEach((x, i) => {
      const li = document.createElement('li');
      if (i === mark) li.className = 'me';
      const cells = [[(i + 1) + '.', 'r'], [x.n, 'n'], [x.s.toLocaleString(), 's'], [x.w ? 'W' + x.w : '', 'w']];
      for (const [t, c] of cells) { const sp = document.createElement('span'); sp.className = c; sp.textContent = t; li.appendChild(sp); }
      el.appendChild(li);
    });
  }
  function showOver(mark) {
    renderBoard($('boardOver'), MAX_SCORES, mark);
    $('over').classList.remove('hidden');
  }

  // Arcade-style initials: three slots, ▲▼ to change a letter, or type on a keyboard.
  const ini = { open: false, entry: null, cur: 0, chars: [0, 0, 0] };
  const slotEls = [...document.querySelectorAll('#initials .slot')];
  function recordScore(rank) {
    const last = (localStorage.getItem('rm.lastInitials') || '').trimEnd() || '???';
    const entry = { n: last, s: game.score, w: waveNumber() };
    scores.splice(rank, 0, entry);
    scores.length = Math.min(scores.length, MAX_SCORES);
    localStorage.setItem('rm.scores', JSON.stringify(scores));
    return entry;
  }
  function openInitials(entry) {
    if (game.running || !scores.includes(entry)) return;
    const rank = scores.indexOf(entry);
    ini.open = true; ini.entry = entry; ini.cur = 0;
    const last = (localStorage.getItem('rm.lastInitials') || 'AAA').padEnd(3).slice(0, 3);
    ini.chars = [...last].map((c) => Math.max(0, LETTERS.indexOf(c)));
    $('iniTitle').textContent = rank === 0 ? 'NEW HIGH SCORE!' : 'TOP 10 SCORE!';
    $('iniScore').textContent = game.score.toLocaleString();
    drawInitials();
    $('initials').classList.remove('hidden');
    sfx.life();
  }
  function drawInitials() {
    slotEls.forEach((el, i) => {
      el.querySelector('.ch').textContent = LETTERS[ini.chars[i]] === ' ' ? '_' : LETTERS[ini.chars[i]];
      el.classList.toggle('cur', i === ini.cur);
    });
  }
  function bump(i, d) {
    ini.cur = i;
    ini.chars[i] = (ini.chars[i] + d + LETTERS.length) % LETTERS.length;
    sfx.tick(ini.chars[i]); drawInitials();
  }
  function submitInitials() {
    if (!ini.open) return;
    ini.open = false;
    const name = ini.chars.map((c) => LETTERS[c]).join('').trimEnd() || '???';
    localStorage.setItem('rm.lastInitials', name.padEnd(3));
    const entry = ini.entry;
    entry.n = name;
    localStorage.setItem('rm.scores', JSON.stringify(scores));
    $('initials').classList.add('hidden');
    sfx.start();
    showOver(scores.indexOf(entry));
  }
  function iniKey(e) {
    const k = e.key;
    if (k === 'Enter') submitInitials();
    else if (k === 'ArrowUp') bump(ini.cur, 1);
    else if (k === 'ArrowDown') bump(ini.cur, -1);
    else if (k === 'ArrowLeft') { ini.cur = Math.max(0, ini.cur - 1); drawInitials(); }
    else if (k === 'ArrowRight') { ini.cur = Math.min(2, ini.cur + 1); drawInitials(); }
    else if (k === 'Backspace') { ini.chars[ini.cur] = LETTERS.length - 1; ini.cur = Math.max(0, ini.cur - 1); drawInitials(); }
    else if (k.length === 1 && LETTERS.includes(k.toUpperCase())) {
      ini.chars[ini.cur] = LETTERS.indexOf(k.toUpperCase());
      ini.cur = Math.min(2, ini.cur + 1); sfx.tick(ini.cur); drawInitials();
    } else return;
    e.preventDefault();
  }
  slotEls.forEach((el, i) => {
    // Hold an arrow to scroll through the letters.
    const hold = (btn, d) => {
      let tm = 0;
      const stop = () => clearTimeout(tm);
      const go = (delay) => { bump(i, d); tm = setTimeout(() => go(90), delay); };
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); stop(); go(380); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => btn.addEventListener(t, stop));
    };
    hold(el.querySelector('.up'), 1);
    hold(el.querySelector('.dn'), -1);
    el.querySelector('.ch').addEventListener('pointerdown', () => { ini.cur = i; drawInitials(); });
  });
  $('iniOk').addEventListener('click', submitInitials);

  // ---------------------------------------------------------------- draw
  function drawSprite(spr, x, y, frame, flip, scale = SS) {
    ctx.drawImage(spr.img[frame % spr.img.length][flip ? 1 : 0], Math.round(x), Math.round(y), spr.w * scale, spr.h * scale);
  }

  function wrapText(str, max) {
    const lines = []; let line = '';
    for (const word of str.split(' ')) {
      if (line && (line + ' ' + word).length > max) { lines.push(line); line = word; }
      else line = line ? line + ' ' + word : word;
    }
    if (line) lines.push(line);
    return lines;
  }

  // The intro card: the gadget in the spotlight, then a dad joke and a rimshot.
  function drawShowcase(g) {
    const sc = game.sc, w = wave(), now = performance.now() / 1000;
    const blink = Math.floor(now * 4) % 2;
    // Spotlight
    for (const [r, c] of [[44, '#0c0c26'], [34, '#14143a'], [24, '#1c1c50']]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(80, 54, r * 1.15, r, 0, 0, TAU); ctx.fill();
    }
    text('WAVE ' + waveNumber() + '  -  SECTOR ' + (w.sector + 1), W / 2, 4, '#7a84b8', 1, 'center');
    text('INCOMING!', W / 2, 14, blink ? '#ff7a2a' : '#ffd23a', 1, 'center');
    // The star of the show, big, bobbing and animating.
    const sz = 5, spr = g.spr, bob = Math.round(Math.sin(now * 3) * 3);
    drawSprite(spr, 80 - spr.w * sz / 2, 56 - spr.h * sz / 2 + bob, Math.floor(now * 3) % 2, false, sz);
    // Sparkles
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const a = now * 1.2 + i * TAU / 4;
      if ((Math.floor(now * 6) + i) % 3) ctx.fillRect(Math.round(80 + Math.cos(a) * 42), Math.round(54 + Math.sin(a) * 30), 1, 1);
    }
    text(g.type.name, W / 2, 86, '#5ae0ff', 2, 'center');
    text('LEVEL ' + (w.lv + 1) + ' OF ' + g.type.waves + '   ' + g.type.pts * (game.cycle + 1) + ' PTS EACH', W / 2, 100, '#9aa4d8', 1, 'center');
    ctx.fillStyle = '#2a2a5a'; ctx.fillRect(16, 110, W - 32, 1);
    // The joke
    let y = 118;
    for (const line of wrapText(sc.joke[0], 38)) { text(line, W / 2, y, '#f4f0d8', 1, 'center'); y += 8; }
    if (sc.punch) {
      y += 6;
      for (const line of wrapText(sc.joke[1], 38)) { text(line, W / 2, y, '#ffd23a', 1, 'center'); y += 8; }
      const since = sc.t - sc.punchT;
      const words = ['BA', 'DUM', 'TSS!'];
      const shown = since < 0.18 ? 1 : since < 0.38 ? 2 : 3;
      text(words.slice(0, shown).join(' '), W / 2, y + 8, '#ff5ad8', 1, 'center');
      if (since > 0.6 && blink) text('PRESS FIRE', W / 2, 192, '#7a84b8', 1, 'center');
    }
  }

  function draw() {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const g = game.g;
    const sector = g ? wave().sector : 0;

    if (g && game.state === 'showcase') drawShowcase(g);
    else if (g) {
      // Enemies (drawn twice near the edges so wrap-around looks seamless).
      const frame = Math.floor((g.t + performance.now() / 1000 * (game.state === 'play' ? 0 : 1)) * 4) % 2;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, PF); ctx.clip();
      for (const e of g.enemies) {
        if (!e.alive || !e.vis) continue;
        if (g.pattern.decor) g.pattern.decor(e);
        drawSprite(g.spr, e.x, e.y, frame, e.flip);
        if (e.wrap && e.x > W - e.w) drawSprite(g.spr, e.x - W, e.y, frame, e.flip);
      }
      ctx.restore();

      // Bombs flicker between two colours, like the 2600 did.
      const bc = Math.floor(performance.now() / 70) % 2 ? '#ffffff' : '#ff5040';
      ctx.fillStyle = bc;
      for (const b of game.bombs) ctx.fillRect(Math.round(b.x), Math.round(b.y), 2, 4);

      // Shot
      if (game.shot.on) {
        const sx = Math.round(game.shot.x * 2) / 2, sy = Math.round(game.shot.y);
        ctx.fillStyle = '#ff3a2a'; ctx.fillRect(sx, sy, 1.5, 6);
        ctx.fillStyle = '#ffe060'; ctx.fillRect(sx, sy, 1.5, 2);
      }
      // Player
      if (game.state !== 'dying' && game.state !== 'over') drawSprite(SPRITES.player, game.player.x, PLAYER_Y, 0);
    }

    // Particles
    for (const p of game.parts) { ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }

    // Ground and HUD
    ctx.fillStyle = SECTOR_COLORS[sector]; ctx.fillRect(0, PF, W, 3);
    ctx.fillStyle = '#16163a'; ctx.fillRect(0, PF + 3, W, H - PF - 3);
    text(String(game.score).padStart(6, '0'), W / 2, PF + 8, '#f4e8b0', 2, 'center');
    text('ENERGY', 4, PF + 22, '#9aa4d8');
    ctx.fillStyle = '#05051a'; ctx.fillRect(30, PF + 21, 126, 7);
    const en = clamp(game.energy, 0, 1);
    const low = en < 0.2 && game.state === 'play';
    ctx.fillStyle = en > 0.5 ? '#40d860' : en > 0.25 ? '#e8c830' : '#f04030';
    if (!low || Math.floor(performance.now() / 150) % 2) ctx.fillRect(31, PF + 22, Math.round(124 * en), 5);
    for (let i = 0; i < Math.min(game.lives, 6); i++) drawSprite(SPRITES.player, 4 + i * 12, PF + 34, 0, false, 1);
    if (game.running || game.state === 'over') text('WAVE ' + waveNumber(), W - 4, PF + 36, '#9aa4d8', 1, 'right');

    // Banner
    if (game.banner && game.state === 'intro') {
      text(game.banner.top, W / 2, 92, '#ffd23a', 2, 'center');
      text(game.banner.mid, W / 2, 110, '#5ae0ff', 1, 'center');
      if (game.banner.sub) text(game.banner.sub, W / 2, 122, '#c8c0a0', 1, 'center');
    }
    if (game.state === 'tally') text('ENERGY BONUS', W / 2, 100, '#ffd23a', 1, 'center');

    if (game.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (game.flash * 2).toFixed(2) + ')'; ctx.fillRect(0, 0, W, PF); }
  }

  // ---------------------------------------------------------------- layout
  function fit() {
    const controlsH = $('controls').offsetHeight || 108;
    const availW = Math.min(window.innerWidth, 560), availH = window.innerHeight - controlsH - 6;
    const scale = Math.max(1, Math.min(availW / W, availH / H));
    const cssW = Math.floor(W * scale), cssH = Math.floor(H * scale);
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    const k = Math.max(2, 2 * Math.ceil(scale * (window.devicePixelRatio || 1) / 2));
    canvas.width = W * k; canvas.height = H * k;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.imageSmoothingEnabled = false;
    $('controls').style.maxWidth = Math.max(cssW, 300) + 'px';
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', () => setTimeout(fit, 200));

  // ---------------------------------------------------------------- UI wiring
  function hideAll() { ini.open = false; ['title', 'pauseOv', 'over', 'initials', 'sheet'].forEach((id) => $(id).classList.add('hidden')); }
  let toastTimer = 0;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 3500);
  }
  function setControls(mode) {
    settings.controls = mode; saveSettings();
    useControls(mode);
    segOn('segCtrl', mode);
    $('sensRow').style.display = mode === 'tilt' ? '' : 'none';
  }
  function useControls(mode) {
    activeControls = mode;
    document.body.classList.toggle('buttons', mode === 'buttons');
    setTimeout(fit, 0);
  }
  function refreshOpts() {
    segOn('segSens', String(settings.sens));
    segOn('segSound', settings.sound ? '1' : '0');
    $('bestLine').textContent = scores.length ? 'BEST  ' + scores[0].s.toLocaleString() + '  ·  ' + scores[0].n : 'NO HIGH SCORE YET';
    $('muteBtn').classList.toggle('off', !settings.sound);
    sfx.setMuted(!settings.sound);
    renderBoard($('boardTitle'), MAX_SCORES, -1);
  }
  function showTitle() {
    game.running = false; game.state = 'title'; game.g = null; game.bombs = []; game.parts = [];
    sfx.humOff(); hideAll(); refreshOpts(); $('title').classList.remove('hidden');
  }
  function togglePause(force) {
    if (!game.running) return;
    game.paused = force !== undefined ? force : !game.paused;
    $('pauseOv').classList.toggle('hidden', !game.paused);
    if (game.paused) sfx.humOff(); else if (game.state === 'play') sfx.humOn(game.g.humBase, game.g.type.hum);
  }

  $('playBtn').addEventListener('click', async () => {
    sfx.init();
    useControls(settings.controls);
    if (settings.controls === 'tilt') {
      const ok = await requestTilt();
      // Inside the launcher the game can't get permission itself, but the launcher
      // passes readings in, so only give up if none arrive (checked after the game starts).
      if (!ok && !framed) { useControls('buttons'); toast('Tilt permission was not given, so here are left and right buttons for this game.'); }
    }
    startGame();
  });
  $('againBtn').addEventListener('click', () => $('playBtn').click());
  $('titleBtn').addEventListener('click', showTitle);
  $('quitBtn').addEventListener('click', showTitle);
  $('resumeBtn').addEventListener('click', () => togglePause(false));
  $('pauseBtn').addEventListener('click', () => togglePause());
  const toggleSound = () => { settings.sound = !settings.sound; saveSettings(); sfx.init(); refreshOpts(); };
  function segOn(id, v) { document.querySelectorAll('#' + id + ' button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); }
  function onSeg(id, fn) { document.querySelectorAll('#' + id + ' button').forEach((b) => b.addEventListener('click', () => fn(b.dataset.v))); }
  onSeg('segCtrl', (v) => setControls(v));
  onSeg('segSens', (v) => { settings.sens = +v; saveSettings(); refreshOpts(); });
  onSeg('segSound', (v) => { settings.sound = v === '1'; saveSettings(); sfx.init(); refreshOpts(); });
  const SHEETS = { scores: 'High scores', settings: 'Settings', how: 'How to play' };
  function openSheet(which) {
    $('sheetTitle').textContent = SHEETS[which];
    document.querySelectorAll('#sheet section').forEach((s) => { s.hidden = s.dataset.s !== which; });
    refreshOpts(); $('sheet').classList.remove('hidden');
  }
  const closeSheet = () => $('sheet').classList.add('hidden');
  document.querySelectorAll('[data-sheet]').forEach((b) => b.addEventListener('click', () => { sfx.init(); openSheet(b.dataset.sheet); }));
  $('sheetClose').addEventListener('click', closeSheet);
  $('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) closeSheet(); });
  $('muteBtn').addEventListener('click', toggleSound);
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.running) togglePause(true); });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // ---------------------------------------------------------------- title screen attract mode
  // A retro-wave scene: sunset, scrolling grid, gadgets drifting by and a ship picking them off.
  const titleEl = $('title'), ctaEl = titleEl.querySelector('.cta'), tb = $('titleBg'), tctx = tb.getContext('2d');
  const attract = { t: 0, w: 0, h: 0, stars: [], fly: [], parts: [], ship: { x: -1, shot: null } };
  for (let i = 0; i < 90; i++) attract.stars.push({ x: Math.random(), y: Math.random(), p: rnd(0, TAU), s: Math.random() < 0.15 ? 2 : 1 });
  function sizeTitleBg() {
    const d = Math.min(2, window.devicePixelRatio || 1);
    attract.w = window.innerWidth; attract.h = window.innerHeight;
    tb.width = Math.round(attract.w * d); tb.height = Math.round(attract.h * d);
    tctx.setTransform(d, 0, 0, d, 0, 0); tctx.imageSmoothingEnabled = false;
  }
  function spawnFlyer(anywhere) {
    const a = attract, spr = SPRITES[TYPES[(Math.random() * TYPES.length) | 0].spr];
    const z = Math.random(), px = 3 + Math.round(z * 3), dir = Math.random() < 0.5 ? 1 : -1, w = spr.w * px;
    return { spr, px, dir, w, h: spr.h * px, v: (28 + z * 55) * dir, ph: rnd(0, TAU), dead: 0,
      x: anywhere ? rnd(0, a.w - w) : dir > 0 ? -w - rnd(0, 160) : a.w + rnd(0, 160), y: rnd(0.16, 0.5) * a.h };
  }
  function drawTitleBg(dt) {
    const a = attract, c = tctx;
    if (a.w !== window.innerWidth || a.h !== window.innerHeight) sizeTitleBg();
    const w = a.w, h = a.h;
    // Keep the horizon (and the ship) above the PLAY button on short screens.
    const ctaTop = ctaEl.getBoundingClientRect().top;
    const hy = Math.round(clamp(Math.min(h * 0.6, ctaTop - 70), h * 0.38, h * 0.6));
    a.t += dt;
    if (!a.fly.length) for (let i = 0; i < 8; i++) a.fly.push(spawnFlyer(true));
    // Sky and stars
    const sky = c.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#05021a'); sky.addColorStop(0.55, '#1c0840'); sky.addColorStop(1, '#5c1062');
    c.fillStyle = sky; c.fillRect(0, 0, w, hy);
    for (const s of a.stars) {
      c.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.75 * Math.abs(Math.sin(a.t * 1.3 + s.p))).toFixed(2) + ')';
      c.fillRect(Math.round(s.x * w), Math.round(s.y * hy * 0.85), s.s, s.s);
    }
    // Sun with sliding stripes
    const R = Math.min(w, h) * 0.22, sx = w / 2, sy = hy - R * 0.3;
    const glow = c.createRadialGradient(sx, sy, R * 0.7, sx, sy, R * 2.2);
    glow.addColorStop(0, 'rgba(255,61,139,0.35)'); glow.addColorStop(1, 'rgba(255,61,139,0)');
    c.fillStyle = glow; c.fillRect(0, 0, w, hy);
    c.save(); c.beginPath(); c.arc(sx, sy, R, 0, TAU); c.clip();
    const sun = c.createLinearGradient(0, sy - R, 0, sy + R);
    sun.addColorStop(0, '#fff27a'); sun.addColorStop(0.4, '#ffb21f'); sun.addColorStop(0.72, '#ff3d8b'); sun.addColorStop(1, '#b02bff');
    c.fillStyle = sun; c.fillRect(sx - R, sy - R, R * 2, R * 2);
    c.fillStyle = sky;
    for (let i = 0; i < 7; i++) {
      const k = (i + (a.t * 0.35) % 1) / 7;
      c.fillRect(sx - R, sy + k * R, R * 2, 1 + k * R * 0.13);
    }
    c.restore();
    // Floor grid
    c.fillStyle = '#0a0220'; c.fillRect(0, hy, w, h - hy);
    c.strokeStyle = 'rgba(255,79,216,0.55)'; c.lineWidth = 1; c.beginPath();
    for (let i = -14; i <= 14; i++) { c.moveTo(sx + i * w * 0.045, hy); c.lineTo(sx + i * w * 0.42, h); }
    for (let k = 0; k < 16; k++) {
      const z = (k + (a.t * 0.9) % 1) / 16, y = Math.round(hy + (h - hy) * z * z) + 0.5;
      c.moveTo(0, y); c.lineTo(w, y);
    }
    c.stroke();
    c.fillStyle = '#ff5fe0'; c.fillRect(0, hy - 1, w, 2);
    const fade = c.createLinearGradient(0, hy, 0, h);
    fade.addColorStop(0, 'rgba(10,2,32,0)'); fade.addColorStop(1, 'rgba(10,2,32,0.75)');
    c.fillStyle = fade; c.fillRect(0, hy, w, h - hy);
    // Gadgets drifting through the sky
    const fr = Math.floor(a.t * 4) % 2;
    a.fly.forEach((f, i) => {
      if (f.dead > 0) { f.dead -= dt; if (f.dead <= 0) a.fly[i] = spawnFlyer(false); return; }
      f.x += f.v * dt;
      if ((f.dir > 0 && f.x > w + 20) || (f.dir < 0 && f.x < -f.w - 20)) { a.fly[i] = spawnFlyer(false); return; }
      f.yy = f.y + Math.sin(a.t * 2 + f.ph) * 6;
      c.drawImage(f.spr.img[fr % f.spr.img.length][f.dir < 0 ? 1 : 0], Math.round(f.x), Math.round(f.yy), f.w, f.h);
    });
    // The ship hunts the nearest gadget.
    const ship = a.ship, spx = 4, swd = 9 * spx, shipY = hy + (h - hy) * 0.16;
    if (ship.x < 0) ship.x = w / 2 - swd / 2;
    let target = null, best = 1e9;
    for (const f of a.fly) {
      if (f.dead > 0 || f.x < 0 || f.x > w - f.w) continue;
      const d = Math.abs(f.x + f.w / 2 - (ship.x + swd / 2));
      if (d < best) { best = d; target = f; }
    }
    if (target) {
      const d = target.x + target.w / 2 + target.v * 0.4 - (ship.x + swd / 2);
      ship.x = clamp(ship.x + Math.sign(d) * Math.min(Math.abs(d), 170 * dt), 0, w - swd);
      if (!ship.shot && Math.abs(d) < 18) ship.shot = { x: ship.x + swd / 2 - 1.5, y: shipY - 6 };
    }
    if (ship.shot) {
      const s = ship.shot; s.y -= 560 * dt; s.x = ship.x + swd / 2 - 1.5;
      c.fillStyle = '#ff3a2a'; c.fillRect(Math.round(s.x), Math.round(s.y), 3, 16);
      c.fillStyle = '#ffe060'; c.fillRect(Math.round(s.x), Math.round(s.y), 3, 5);
      for (const f of a.fly) {
        if (f.dead > 0 || f.yy === undefined) continue;
        if (s.x < f.x + f.w && s.x + 3 > f.x && s.y < f.yy + f.h && s.y + 16 > f.yy) {
          f.dead = rnd(0.5, 1.4); ship.shot = null;
          for (let k = 0; k < 22; k++) {
            const ang = rnd(0, TAU), v = rnd(40, 160);
            a.parts.push({ x: f.x + f.w / 2, y: f.yy + f.h / 2, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: rnd(0.4, 0.9), c: f.spr.colors[(Math.random() * f.spr.colors.length) | 0] });
          }
          break;
        }
      }
      if (ship.shot && ship.shot.y < -20) ship.shot = null;
    }
    c.drawImage(SPRITES.player.img[0][0], Math.round(ship.x), Math.round(shipY), swd, 7 * spx);
    for (const p of a.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.life -= dt; c.fillStyle = p.c; c.fillRect(Math.round(p.x), Math.round(p.y), 3, 3); }
    a.parts = a.parts.filter((p) => p.life > 0);
  }

  // ---------------------------------------------------------------- main loop
  let last = performance.now();
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 1 / 30); last = now;
    if (!game.paused) update(dt);
    draw();
    if (!titleEl.classList.contains('hidden')) drawTitleBg(dt);
    requestAnimationFrame(frame);
  }

  $('countLine').textContent = TYPES.length + ' kinds of gadget, ' + WAVES.length + ' waves, then it all comes back faster.';
  $('chipGadgets').textContent = TYPES.length + ' GADGETS'; $('chipWaves').textContent = WAVES.length + ' WAVES';
  setControls(settings.controls);
  refreshOpts();
  fit();
  requestAnimationFrame(frame);

  // For testing in the console: RetroMania.game, .TYPES, .WAVES
  window.RetroMania = { game, TYPES, WAVES, update, setupWave, startWave };
})();
