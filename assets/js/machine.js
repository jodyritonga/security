// How I work, as a marble machine. Every marble is an idea. A small physics
// simulation drops them through five stations; most do not survive the third.
(() => {
  const root = document.querySelector('[data-machine]');
  if (!root) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const slots = [...root.querySelectorAll('[data-station]')];
  const names = JSON.parse(root.dataset.machine);
  const css = getComputedStyle(root), rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [INK, RED, PAPER, SOFT] = [css.getPropertyValue('--text').trim(), css.getPropertyValue('--red').trim(), css.getPropertyValue('--paper').trim(), '#b9b5a8'].map(rgb);
  const W = 440, R = 7.5, G = 900, STEP = 1 / 240;

  // ---- Stations. Local units: 440 wide, marbles come in at x 220 and leave at x 220.
  const TALL = [470, 430, 470, 450, 330];
  const solid = [], art = [], pegs = [];
  const base = []; TALL.reduce((y, t, i) => { base[i] = y; return y + t; }, 0);
  const total = TALL.reduce((a, b) => a + b, 0);
  const wall = (i, ...p) => { for (let k = 0; k + 3 < p.length; k += 2) { const s = { x1: p[k], y1: p[k + 1] + base[i], x2: p[k + 2], y2: p[k + 3] + base[i], i }; solid.push(s); } art.push({ i, p }); return solid.at(-1); };
  // 1. A funnel and pegs: everything gets in, and comes out in one line.
  wall(0, 40, 14, 40, 60, 186, 128, 186, 150); wall(0, 400, 14, 400, 60, 254, 128, 254, 150);
  for (let r = 0; r < 5; r += 1) for (let c = 0; c < (r % 2 ? 6 : 5); c += 1) pegs.push({ x: 220 + (c - (r % 2 ? 2.5 : 2)) * 48, y: 186 + r * 38, i: 0 });
  wall(0, 186, 150, 84, 150, 84, 372, 202, 432, 202, 470); wall(0, 254, 150, 356, 150, 356, 372, 238, 432, 238, 470);
  // 2. One thin path, back and forth.
  wall(1, 202, 0, 202, 20, 60, 20, 60, 362, 202, 402, 202, 430); wall(1, 238, 0, 238, 20, 380, 20, 380, 330, 238, 380, 238, 430);
  wall(1, 60, 58, 338, 86); wall(1, 380, 122, 102, 150); wall(1, 60, 186, 338, 214); wall(1, 380, 250, 102, 278); wall(1, 60, 314, 180, 326);
  // 3. The test: a trapdoor. Most ideas fall into the bin.
  wall(2, 202, 0, 202, 74, 176, 74, 176, 132); wall(2, 238, 0, 238, 74, 261, 74);
  const door = { x1: 178, y1: base[2] + 128, x2: 262, y2: base[2] + 136, i: 2, open: 0 }; solid.push(door);
  const shut = { x1: 264, y1: base[2] + 74, x2: 264, y2: base[2] + 138 }; // the gate as a marble that failed meets it
  const gate = { x1: 264, y1: base[2] + 74, x2: 264, y2: base[2] + 138, i: 2, up: 0 }; solid.push(gate);
  wall(2, 266, 137, 372, 158); wall(2, 404, 110, 404, 330, 238, 404, 238, 470); wall(2, 372, 158, 372, 300, 208, 372, 202, 380, 202, 470);
  wall(2, 288, 141, 288, 214, 176, 262); wall(2, 176, 132, 60, 240, 36, 240, 36, 440, 176, 440, 176, 262);
  // 4. The impact: the marble tips a beam, and something on the other side goes off.
  wall(3, 202, 0, 202, 26, 116, 70); wall(3, 238, 0, 238, 44, 152, 88, 152, 104); wall(3, 116, 70, 116, 104);
  const beam = { x1: 0, y1: 0, x2: 0, y2: 0, i: 3, angle: 0.1, speed: 0, hit: -9 }; solid.push(beam);
  const lip = { x1: 0, y1: 0, x2: 0, y2: 0, i: 3 }; solid.push(lip); // keeps the marble on its side
  wall(3, 30, 150, 30, 318, 202, 392, 202, 450); wall(3, 238, 450, 238, 372, 96, 312);
  // 5. The box on the belt.
  wall(4, 202, 0, 202, 60); wall(4, 238, 0, 238, 60);
  const hatch = { x1: 202, y1: base[4] + 58, x2: 238, y2: base[4] + 58, i: 4 }; solid.push(hatch);
  const BELT = base[4] + 262, BOX = { w: 132, h: 96 };
  const belt = { x1: -900, y1: BELT, x2: 4000, y2: BELT, i: 4 }; solid.push(belt);
  const boxes = [{ x: 220, state: 'open', t: 0 }];
  let shipped = 0, rolled = 0; // rolled: how far the belt has turned

  // ---- Physics
  const marbles = []; let clock = 0, nextIdea = 0, tested = 0, lamp = -9, testing = null;
  const spawn = (x = 220 + (Math.random() - 0.5) * 200, y = -70 - Math.random() * 40) => { if (marbles.length < 130) marbles.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: 0, r: R * (0.86 + Math.random() * 0.24), red: false, lazy: 0, bin: false }); };
  const against = (m, s, vx = 0, vy = 0) => {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1, l = dx * dx + dy * dy; if (!l) return false;
    const t = Math.max(0, Math.min(1, ((m.x - s.x1) * dx + (m.y - s.y1) * dy) / l)), nx = m.x - s.x1 - dx * t, ny = m.y - s.y1 - dy * t, d = Math.hypot(nx, ny);
    if (d >= m.r + 1 || !d) return false;
    const ux = nx / d, uy = ny / d, into = (m.vx - vx) * ux + (m.vy - vy) * uy;
    m.x += ux * (m.r + 1 - d); m.y += uy * (m.r + 1 - d);
    if (into < 0) { m.vx -= ux * into * 1.24; m.vy -= uy * into * 1.24; }
    return true;
  };
  const step = () => {
    clock += STEP;
    if (clock > nextIdea) { spawn(); nextIdea = clock + 0.62 + Math.random() * 0.5; }

    // Station 3: hold each marble a moment, then decide.
    let inDoor = null; // the one in front goes first
    for (const m of marbles) if (!m.bin && !m.done && m.y > base[2] + 90 && m.y < base[2] + 134 && m.x > 176 && m.x < 264 && (!inDoor || m.x > inDoor.x)) inDoor = m;
    if (testing && clock > testing.until) {
      const { m } = testing;
      if (m.y > base[2] + 196 || m.x > 272 || clock > testing.until + 1.6) { if (m.y < base[2] + 142 && m.x < 264) { m.done = false; m.red = false; } testing = null; }
    }
    if (!testing && inDoor && door.open < 0.05 && gate.up < 0.05) { tested += 1; const pass = tested % 6 === 0; testing = { m: inDoor, pass, until: clock + 0.36 }; }
    const decided = testing && clock > testing.until;
    if (decided && testing.pass && !testing.m.red) testing.m.red = true;
    if (decided) testing.m.done = true;
    door.open += ((decided && !testing.pass ? 1 : 0) - door.open) * 0.09; gate.up += ((decided && testing.pass ? 1 : 0) - gate.up) * 0.09;
    const a = 0.1 + door.open * 1.25; door.x2 = door.x1 + 84 * Math.cos(a); door.y2 = door.y1 + 84 * Math.sin(a);
    gate.y1 = base[2] + 74 - gate.up * 42; gate.y2 = base[2] + 138 - gate.up * 42;

    // Station 4: a beam with a weight on the right.
    let load = 0;
    const px = 214, py = base[3] + 196, L = 128, c = Math.cos(beam.angle), s = Math.sin(beam.angle);
    beam.x1 = px - L * c; beam.y1 = py - L * s; beam.x2 = px + L * c; beam.y2 = py + L * s;
    lip.x1 = px - 46 * c; lip.y1 = py - 46 * s; lip.x2 = lip.x1 + 30 * s; lip.y2 = lip.y1 - 30 * c;

    // Station 5: close, label, send away, bring the next box.
    boxes.forEach((b) => {
      b.t += STEP;
      if (b.state === 'closing' && b.t > 0.9) { b.state = 'leaving'; b.t = 0; boxes.push({ x: 220 - 420, state: 'coming', t: 0 }); }
      if (b.state === 'leaving') { b.v = Math.min(210, (b.v || 0) + 260 * STEP); b.x += b.v * STEP; if (b === boxes.findLast((o2) => o2.state === 'leaving')) rolled += (b.v * STEP) / 13; }
      if (b.state === 'coming') { const go = Math.min(210, Math.max(12, (220 - b.x) * 3)); b.x += go * STEP; if (b.x >= 219.5) { b.x = 220; b.state = 'open'; } }
    });
    while (boxes[0].x > 3200) boxes.shift(); // off the page
    const open = boxes.find((b) => b.state === 'open');
    hatch.x2 = open ? 202 : 238;

    for (let k = marbles.length - 1; k >= 0; k -= 1) {
      const m = marbles[k];
      m.vy += G * STEP; m.vx *= 0.9994; m.vy *= 0.9994;
      const v = Math.hypot(m.vx, m.vy); if (v > 620) { m.vx *= 620 / v; m.vy *= 620 / v; }
      m.x += m.vx * STEP; m.y += m.vy * STEP;
      for (const w of solid) {
        if (w === gate) { against(m, m.red ? gate : shut); continue; }
        if (Math.min(w.y1, w.y2) - 12 > m.y || Math.max(w.y1, w.y2) + 12 < m.y) continue;
        if (w === beam) { const d = (m.x - px) * c + (m.y - py) * s; if (against(m, w, -beam.speed * d * s, beam.speed * d * c)) load += d; } else against(m, w);
      }
      if (m.y < base[1]) for (const p of pegs) { const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy), min = m.r + 5; if (d < min && d) { const ux = dx / d, uy = dy / d, into = m.vx * ux + m.vy * uy; m.x += ux * (min - d); m.y += uy * (min - d); if (into < 0) { m.vx -= ux * into * 1.45; m.vy -= uy * into * 1.45; } } }
      if (!m.bin && m.y > base[2] + 255 && m.x < 176 && m.y < base[3]) { m.bin = true; m.red = false; }
      const box = m.y > BELT - 60 && boxes.find((b) => b.state !== 'coming' && Math.abs(m.x - b.x) < BOX.w / 2);
      if (box && (box.state !== 'open' || m.y > BELT - 34)) {
        if (box.state === 'open') { box.state = 'closing'; box.t = 0; box.name = names[shipped % names.length]; shipped += 1; }
        marbles.splice(k, 1); continue;
      }
      // Anything stuck or lost goes back to being an idea.
      m.lazy = v < 6 && !m.bin && !(m.y > base[4] - 40) && m.y > 160 ? m.lazy + STEP : 0;
      if (m.y > total + 60 || m.x < -60 || m.x > 500 || m.lazy > 7) marbles.splice(k, 1);
    }
    beam.speed += (6.6 + load * 0.9 - beam.angle * 40) * STEP; beam.speed *= 0.985; beam.angle += beam.speed * STEP;
    if (beam.angle < -0.24) { beam.angle = -0.24; beam.speed *= -0.2; if (clock - beam.hit > 1) { beam.hit = clock; lamp = clock; } }
    if (beam.angle > 0.2) { beam.angle = 0.2; beam.speed *= -0.2; }

    for (let a1 = 0; a1 < marbles.length; a1 += 1) for (let b1 = a1 + 1; b1 < marbles.length; b1 += 1) {
      const p = marbles[a1], q = marbles[b1], dy = q.y - p.y; if (dy > 17 || dy < -17) continue;
      const dx = q.x - p.x, d = Math.hypot(dx, dy), min = p.r + q.r; if (d >= min || !d) continue;
      const ux = dx / d, uy = dy / d, push = (min - d) / 2, into = (q.vx - p.vx) * ux + (q.vy - p.vy) * uy;
      p.x -= ux * push; p.y -= uy * push; q.x += ux * push; q.y += uy * push;
      if (into < 0) { p.vx += ux * into * 0.6; p.vy += uy * into * 0.6; q.vx -= ux * into * 0.6; q.vy -= uy * into * 0.6; }
    }
    const bin = marbles.filter((m) => m.bin); if (bin.length > 34) marbles.splice(marbles.indexOf(bin[0]), 1);
  };

  // ---- Drawing: one small WebGL canvas per station, drawn only while it is on screen.
  // Everything is a stroke (round or square ends), a dot or a ring.
  const ROUND = 0, SQUARE = 1, RING = 2;
  const pen = (canvas) => {
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true });
    if (!gl) return null;
    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, `#version 300 es
      layout(location=0) in vec4 ends; layout(location=1) in vec2 kind; layout(location=2) in vec3 rgb;
      uniform vec2 size, from; uniform float k; out vec2 p; flat out vec4 e; flat out vec2 t; flat out vec3 c;
      void main() {
        vec2 a = ends.xy, b = kind.y > 1.5 ? ends.xy : ends.zw, d = b - a; float l = length(d); d = l > 0. ? d / l : vec2(1., 0.);
        float pad = kind.x + (kind.y > 1.5 ? ends.z : 0.) + 1.5 / k; vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
        p = (a + b) * .5 + d * q.x * (l * .5 + pad) + vec2(-d.y, d.x) * q.y * pad; e = ends; t = kind; c = rgb;
        vec2 s = (p * k + from) / size; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0., 1.); }`],
    [gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float; in vec2 p; flat in vec4 e; flat in vec2 t; flat in vec3 c; uniform float k; out vec4 o;
      void main() {
        float d;
        if (t.y > 1.5) d = abs(length(p - e.xy) - e.z) - t.x;
        else { vec2 v = e.zw - e.xy, w = p - e.xy; float l = length(v);
          if (t.y > .5) { vec2 u = v / l; vec2 h = vec2(abs(dot(w, u) - l * .5) - l * .5, abs(dot(w, vec2(-u.y, u.x))) - t.x); d = max(h.x, h.y); }
          else d = length(w - v * (l > 0. ? clamp(dot(w, v) / (l * l), 0., 1.) : 0.)) - t.x; }
        float a = clamp(.5 - d * k, 0., 1.); if (a <= 0.) discard; o = vec4(c * a, a); }`]].forEach(([type, source]) => { const sh = gl.createShader(type); gl.shaderSource(sh, source); gl.compileShader(sh); gl.attachShader(program, sh); });
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    [[4, 0], [2, 16], [3, 24]].forEach(([n, from], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, from); gl.vertexAttribDivisor(i, 1); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const [size, from, k] = ['size', 'from', 'k'].map((n) => gl.getUniformLocation(program, n)), data = new Float32Array(9 * 700); let n = 0;
    const put = (x1, y1, x2, y2, half, kind, color) => { if (n < 700) { data.set([x1, y1, x2, y2, half, kind, ...color], n * 9); n += 1; } };
    return {
      line: (color, width, ...p) => { for (let i = 0; i + 3 < p.length; i += 2) put(p[i], p[i + 1], p[i + 2], p[i + 3], width / 2, ROUND, color); },
      bar: (color, width, x1, y1, x2, y2) => put(x1, y1, x2, y2, width / 2, SQUARE, color),
      dot: (color, x, y, radius) => put(x, y, x, y, radius, ROUND, color),
      ring: (color, width, x, y, radius) => put(x, y, radius, 0, width / 2, RING, color),
      show(scale, ox, oy) {
        gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(size, canvas.width, canvas.height); gl.uniform2f(from, ox, oy); gl.uniform1f(k, scale);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 9), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); n = 0;
      },
    };
  };

  const views = slots.map((slot, i) => { const canvas = slot.querySelector('canvas'); return { slot, i, canvas, pen: pen(canvas), seen: false }; });
  if (views.some((v) => !v.pen)) return;
  // Words are ordinary text on top of the drawing.
  const tag = (i, words, x = 0, y = 0, name = 'tag') => { const e = document.createElement('span'); e.className = name; e.textContent = words; e.style.left = `${(x / W) * 100}%`; e.style.top = `${(y / TALL[i]) * 100}%`; e.setAttribute('aria-hidden', 'true'); slots[i].append(e); return e; };
  tag(1, 'Source', 390, 26); tag(1, 'Sink', 250, 404); tag(2, 'Test', 284, 78); tag(2, 'Didn’t survive', 38, 448, 'tag soft');
  const labels = [0, 1, 2, 3].map(() => tag(4, '', 0, 0, 'tag parcel'));

  const size = () => views.forEach((v) => {
    const d = Math.min(devicePixelRatio || 1, 2), s = v.slot.getBoundingClientRect();
    // On whole pixels, so pipes meet exactly from one station to the next. The belt crosses the page.
    const page = document.documentElement.clientWidth, [from, to] = v.i === 4 ? [0, page] : [Math.max(0, Math.round(s.left) - 60), Math.min(page, Math.round(s.right) + 60)];
    v.canvas.style.left = `${from - s.left}px`; v.canvas.style.width = `${to - from}px`;
    const r = v.canvas.getBoundingClientRect();
    v.canvas.width = Math.round(r.width * d); v.canvas.height = Math.round(r.height * d);
    v.css = s.width / W; v.k = v.css * d; v.ox = (s.left - r.left) * d; v.oy = (s.top - r.top) * d;
  });
  const paint = (v) => {
    const { pen: g, k, i } = v, y0 = base[i];
    const line = (...p) => g.line(INK, 2, ...p);
    if (i === 3) {
      const on = Math.max(0, 1 - (clock - lamp) / 1.8), cx = 330, cy = y0 + 92;
      line(cx, cy + 38, cx, beam.y2 - 2);
      if (on) { g.dot(RED, cx, cy, 28 * Math.min(1, on * 2.4)); for (let n = 0; n < 12 && on > 0.4; n += 1) { const a = (n / 12) * Math.PI * 2, far = 38 + 18 * Math.min(1, (on - 0.4) * 3); g.line(RED, 2, cx + 38 * Math.cos(a), cy + 38 * Math.sin(a), cx + far * Math.cos(a), cy + far * Math.sin(a)); } }
      g.ring(INK, 2, cx, cy, 28); line(cx - 12, cy + 26, cx - 12, cy + 38, cx + 12, cy + 38, cx + 12, cy + 26);
      line(214, y0 + 196, 190, y0 + 262, 238, y0 + 262, 214, y0 + 196);
      g.line(INK, 7, beam.x1, beam.y1, beam.x2, beam.y2); g.line(INK, 4, lip.x1, lip.y1, lip.x2, lip.y2);
      const c = Math.cos(beam.angle), s = Math.sin(beam.angle), wx = beam.x2 - 22 * c + 2 * s, wy = beam.y2 - 22 * s - 2 * c; g.bar(INK, 26, wx, wy, wx + 24 * s, wy - 24 * c);
      g.dot(PAPER, 214, y0 + 196, 7); g.ring(INK, 2, 214, y0 + 196, 7);
    }
    if (i === 4) {
      const right = (v.canvas.width - v.ox) / k + 10, left = -v.ox / k - 10;
      g.bar(INK, 2, left, BELT + 1, right, BELT + 1); g.bar(INK, 2, left, BELT + 34, right, BELT + 34);
      for (let n = Math.floor(left / 44) * 44; n < right; n += 44) { g.ring(INK, 2, n, BELT + 17.5, 12); line(n, BELT + 17.5, n + 11 * Math.cos(rolled), BELT + 17.5 + 11 * Math.sin(rolled)); }
    }
    art.forEach((a) => { if (a.i === i) line(...a.p.map((n, j) => (j % 2 ? n + y0 : n))); });
    pegs.forEach((p) => { if (p.i === i) g.dot(INK, p.x, p.y, 4); });
    if (i === 2) { g.line(INK, 4, door.x1, door.y1, door.x2, door.y2); g.line(INK, 4, gate.x1, gate.y1, gate.x2, gate.y2); g.dot(PAPER, door.x1, door.y1, 5); g.ring(INK, 2, door.x1, door.y1, 5); }
    marbles.forEach((m) => { if (m.y > y0 - 90 && m.y < y0 + TALL[i] + 20) g.dot(m.red ? RED : m.bin ? SOFT : INK, m.x, m.y, m.r); });
    if (i === 4) {
      const named = [];
      boxes.forEach((b) => {
        const l = b.x - BOX.w / 2, t = BELT - BOX.h, shut_ = b.state === 'leaving' ? 1 : b.state === 'closing' ? Math.min(1, b.t / 0.35) : 0, flap = BOX.w / 2, a = -2.2 + 2.2 * shut_;
        g.bar(PAPER, BOX.w, b.x, t, b.x, BELT); line(l, t, l, BELT, l + BOX.w, BELT, l + BOX.w, t, l, t);
        line(l, t, l + flap * Math.cos(a), t + flap * Math.sin(a) * 0.7); line(l + BOX.w, t, l + BOX.w - flap * Math.cos(a), t + flap * Math.sin(a) * 0.7);
        if (b.name && shut_ === 1) { g.bar(RED, 30, l + 1, t + 47, l + BOX.w - 1, t + 47); named.push(b); }
      });
      labels.forEach((e, n) => { const b = named[named.length - 1 - n]; e.hidden = !b; if (b) { if (e.textContent !== b.name) e.textContent = b.name; e.style.transform = `translate(${b.x * v.css}px, ${(BELT - BOX.h + 47 - y0) * v.css}px) translate(-50%, -50%)`; } });
      if (hatch.x2 > 210) g.line(INK, 4, hatch.x1, hatch.y1, hatch.x2, hatch.y2);
    }
    g.show(k, v.ox, v.oy - y0 * k);
  };

  let last = 0, running = false, debt = 0;
  const frame = (now) => {
    running = false;
    if (!views.some((v) => v.seen) || document.hidden) return;
    debt = Math.min(0.05, debt + Math.min(0.05, (now - (last || now)) / 1000)); last = now;
    while (debt >= STEP) { step(); debt -= STEP; }
    views.forEach((v) => { if (v.seen) paint(v); });
    run();
  };
  const run = () => { if (!running && !still.matches) { running = true; requestAnimationFrame(frame); } };
  const begin = () => {
    size();
    for (let n = 0; n < 34 / STEP; n += 1) step(); // start with the machine already at work
    views.forEach(paint);
    for (let n = 0; n < 12; n += 1) spawn(undefined, -70 - n * 26);
    const watch = new IntersectionObserver((list) => { list.forEach((e) => { views.find((v) => v.canvas === e.target).seen = e.isIntersecting; }); last = 0; run(); }, { rootMargin: '80px' });
    views.forEach((v) => watch.observe(v.canvas));
    document.addEventListener('visibilitychange', () => { last = 0; run(); });
    let wait = 0; new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(() => { size(); views.forEach(paint); }, 100); }).observe(root);
    const more = root.querySelector('[data-more]');
    if (still.matches) more.hidden = true;
    more.addEventListener('click', () => { for (let n = 0; n < 14; n += 1) spawn(undefined, -64 - n * 15); });
  };
  document.fonts.load('500 20px "Geist Mono"').then(begin, begin);
})();
