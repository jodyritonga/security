// One wire. It starts as a mess and straightens itself into a name. Push it with the
// pointer and it tangles again where you touch it.
(() => {
  const stage = document.querySelector('[data-wire]');
  if (!stage) return;
  const canvas = stage.querySelector('canvas'), gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const N = 1500;
  // "jody" in one stroke, drawn by hand in a 1000 by 560 box.
  const HAND = [[-160, 330], [-60, 338], [30, 322], [96, 262], [150, 180], [156, 214], [146, 330], [124, 450], [82, 520], [42, 506], [44, 452], [104, 392], [178, 336], [214, 302], [233, 256], [252, 206], [290, 178], [344, 184], [290, 178], [252, 206], [233, 256], [252, 312], [300, 322], [344, 286], [352, 232], [324, 168], [352, 210], [396, 226], [430, 222], [456, 194], [504, 172], [552, 190], [504, 172], [456, 194], [424, 252], [438, 310], [484, 318], [526, 276], [552, 180], [570, 70], [576, 20], [568, 90], [552, 210], [556, 290], [590, 318], [636, 282], [668, 184], [664, 240], [676, 304], [718, 318], [764, 268], [790, 184], [780, 280], [758, 410], [718, 510], [670, 522], [656, 474], [704, 408], [780, 352], [880, 322], [1010, 332], [1160, 330]];
  const DOT = [168, 104];

  const spline = (points, n) => {
    const at = (i) => points[Math.min(points.length - 1, Math.max(0, i))], fine = [];
    for (let i = 0; i < points.length - 1; i += 1) for (let k = 0; k < 24; k += 1) {
      const t = k / 24, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      fine.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
    fine.push(points.at(-1));
    const run = [0];
    for (let i = 1; i < fine.length; i += 1) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
    const out = [];
    for (let i = 0, k = 0; i < n; i += 1) { const want = (run.at(-1) * i) / (n - 1); while (k < run.length - 2 && run[k + 1] < want) k += 1; const t = (want - run[k]) / (run[k + 1] - run[k] || 1); out.push([0, 1].map((j) => fine[k][j] + (fine[k + 1][j] - fine[k][j]) * t)); }
    return out;
  };
  const clean = spline(HAND, N);
  for (let n = 0; n < 60; n += 1) for (const j of [0, 1]) { let last = clean[0][j]; for (let i = 1; i < N - 1; i += 1) { const here = clean[i][j]; clean[i][j] = (last + 2 * here + clean[i + 1][j]) / 4; last = here; } } // rounder than the points it was drawn with
  // The mess: a long loose knot, denser in the middle.
  const mess = clean.map((_, i) => {
    const u = i / (N - 1), a = u * Math.PI * 2, hold = Math.sin(Math.PI * u) ** 0.35;
    return [500 + (u - 0.5) * 1320 * (1 - hold) + hold * (330 * Math.sin(a * 7.3 + 0.4) + 190 * Math.sin(a * 11.7 + 2) + 90 * Math.sin(a * 23.1)),
      274 + hold * (118 * Math.sin(a * 9.1 + 1.1) + 76 * Math.cos(a * 14.3) + 42 * Math.sin(a * 27.7 + 0.7)), Math.sin(a * 5.3 + 1) + 0.5 * Math.sin(a * 9.1)];
  });
  // The wire is one flat ribbon with a wider ribbon in the background colour just
  // behind it, so a strand that passes over another leaves a clean gap.
  const program = gl.createProgram();
  [[gl.VERTEX_SHADER, `#version 300 es
    in vec4 p; uniform vec2 size; uniform float back; void main() {
      gl_Position = vec4((p.xy / size * 2. - 1.) * vec2(1., -1.), -(p.z - back) * .3, 1.); }`],
  [gl.FRAGMENT_SHADER, `#version 300 es
    precision mediump float; uniform vec3 color; out vec4 c; void main() { c = vec4(color, 1.); }`]].forEach(([type, source]) => { const sh = gl.createShader(type); gl.shaderSource(sh, source); gl.compileShader(sh); gl.attachShader(program, sh); });
  gl.bindAttribLocation(program, 0, 'p'); gl.linkProgram(program); gl.useProgram(program);
  const uniform = Object.fromEntries(['size', 'back', 'color'].map((n) => [n, gl.getUniformLocation(program, n)]));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.enable(gl.DEPTH_TEST);
  const ribbon = (points, half, open = 0) => {
    const out = new Float32Array(points.length * 6);
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * half, ny = (dx / l) * half;
      const g = p[3] ?? 1; // how much of the gap this point keeps
      out.set([p[0] + nx * (1 + open * g), p[1] + ny * (1 + open * g), p[2], p[0] - nx * (1 + open * g), p[1] - ny * (1 + open * g), p[2]], i * 6);
    });
    return out;
  };
  const shape = (data, mode, color, back) => { gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.uniform1f(uniform.back, back); gl.uniform3fv(uniform.color, color); gl.drawArrays(mode, 0, data.length / 3); };

  // In the finished name only real crossings get a gap (the two loops). Strokes that
  // meet or run together simply join.
  const LOOPS = [[139, 372], [763, 376]];
  const gap = clean.map((p) => Math.max(...LOOPS.map((c) => 1 - Math.min(1, Math.max(0, (Math.hypot(p[0] - c[0], p[1] - c[1]) - 26) / 16)))));
  const push = clean.map(() => [0, 0, 0, 0]);
  const colors = getComputedStyle(stage), paint = (name) => { const hex = colors.getPropertyValue(name).trim(); return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); };
  const ground = paint('--g'), ink = paint('--i'), dot = paint('--d');
  let S, ox, oy, began = 0, running = false, visible = true, mouse = null;

  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    canvas.width = canvas.clientWidth * d; canvas.height = canvas.clientHeight * d;
    // The name is 500 tall and sits between the menu and the text.
    const top = (document.querySelector('.top').offsetHeight + 10) * d, bottom = (stage.querySelector('.say').offsetTop - 18) * d;
    S = Math.min((canvas.width * 0.86) / 860, (bottom - top) / 530);
    ox = canvas.width / 2 - 410 * S; oy = (top + bottom) / 2 - 274 * S;
   
  };
  const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * t * (t * (6 * t - 15) + 10));

  const frame = (now) => {
    running = false;
    began ||= now;
    const time = still.matches ? 1e9 : now - began - 700, gone = Math.max(0, -stage.getBoundingClientRect().top / stage.offsetHeight);
    let moving = time < 4600;
    const pts = clean.map((c, i) => {
      const u = i / (N - 1), k = ease((time - u * 1900) / 2300) * (1 - ease(gone * 1.5 - u * 0.4));
      const p = push[i], m = mess[i], w = still.matches ? 0 : (1 - k) * 9;
      let X = m[0] + (c[0] - m[0]) * k + w * Math.sin(now / 900 + i * 0.087), Y = m[1] + (c[1] - m[1]) * k + w * Math.cos(now / 1100 + i * 0.07);
      if (mouse && !still.matches) {
        const dx = X + p[0] - mouse[0], dy = Y + p[1] - mouse[1], r = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - r / 120);
        if (f) { p[2] += (dx / r) * f * 5 + mouse[2] * f * 0.22; p[3] += (dy / r) * f * 5 + mouse[3] * f * 0.22; }
      }
      p[2] = (p[2] - p[0] * 0.035) * 0.88; p[3] = (p[3] - p[1] * 0.035) * 0.88; p[0] += p[2]; p[1] += p[3];
      if (Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) + Math.abs(p[3]) > 0.05) moving = true;
      X += p[0]; Y = Math.min(528, Math.max(20, Y + p[1]));
      // In the finished name, later parts of the stroke pass over earlier ones.
      return [ox + X * S, oy + Y * S, m[2] * (1 - k) + (u * 2 - 1) * k, 1 - k + gap[i] * k];
    });
    // Neighbours push each other a little, so a dent stays round.
    for (let n = 0; n < 4; n += 1) for (let i = 1; i < N - 1; i += 1) for (let j = 0; j < 2; j += 1) push[i][j] += (push[i - 1][j] + push[i + 1][j] - 2 * push[i][j]) * 0.3;
    if (mouse) { mouse[2] *= 0.8; mouse[3] *= 0.8; }

    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...ground, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform2f(uniform.size, canvas.width, canvas.height);
    // Both ends run off the screen in one easy curve.
    const run1 = (from, next, edge) => Array.from({ length: 60 }, (_, i) => {
      const t = i / 60, u1 = 1 - t, w = (edge - from[0]) / 3, slope = Math.max(-0.6, Math.min(0.6, (from[1] - next[1]) / (from[0] - next[0] || 1))), level = oy + 326 * S;
      return [0, 1].map((j) => u1 ** 3 * from[j] + 3 * u1 * u1 * t * (from[j] + (j ? slope * w : w)) + 3 * u1 * t * t * (j ? level : edge - w) + t ** 3 * (j ? level : edge)).concat(from[2]);
    });
    const wide = 7.5 * S, all = [...run1(pts[0], pts[8], -40).reverse(), ...pts, ...run1(pts[N - 1], pts[N - 9], canvas.width + 40)];
    shape(ribbon(all, wide, 1.05), gl.TRIANGLE_STRIP, ground, 0.03);
    shape(ribbon(all, wide), gl.TRIANGLE_STRIP, ink, 0);
    // Where the pen turns back on itself, a round end.
    const ends = [];
    for (let i = 6; i < N - 6; i += 1) {
      const [a, p, b] = [pts[i - 1], pts[i], pts[i + 1]], u1 = [p[0] - a[0], p[1] - a[1]], u2 = [b[0] - p[0], b[1] - p[1]];
      if (u1[0] * u2[0] + u1[1] * u2[1] < 0.8 * Math.hypot(...u1) * Math.hypot(...u2)) for (let n = 0; n < 24; n += 1) ends.push(p[0], p[1], p[2], ...[n, n + 1].flatMap((m) => [p[0] + wide * Math.cos((m / 12) * Math.PI), p[1] + wide * Math.sin((m / 12) * Math.PI), p[2]]));
    }
    if (ends.length) shape(new Float32Array(ends), gl.TRIANGLES, ink, 0);
    // The dot of the j is the one small thing that was in there all along.
    const k = ease((time - 500) / 2600) * (1 - ease(gone * 1.5)), knot = pts[Math.round(N * 0.47)];
    const dx = ox + DOT[0] * S, dy = oy + DOT[1] * S, hop = Math.sin(Math.PI * k) * -50 * S;
    const cx = knot[0] + (dx - knot[0]) * k, cy = knot[1] + (dy - knot[1]) * k + hop, disc = [cx, cy, 3];
    for (let i = 0; i <= 48; i += 1) disc.push(cx + 19 * S * Math.cos((i / 24) * Math.PI), cy + 19 * S * Math.sin((i / 24) * Math.PI), 3);
    shape(new Float32Array(disc), gl.TRIANGLE_FAN, dot, 0);
    if ((moving || gone > 0.02) && visible && !still.matches) run();
  };
  const run = () => { if (!running) { running = true; requestAnimationFrame(frame); } };

  addEventListener('scroll', () => { if (visible) run(); }, { passive: true });
  stage.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect(), d = canvas.width / r.width, X = ((e.clientX - r.left) * d - ox) / S, Y = ((e.clientY - r.top) * d - oy) / S;
    mouse = [X, Y, mouse ? X - mouse[0] : 0, mouse ? Y - mouse[1] : 0]; run();
  });
  stage.addEventListener('pointerleave', () => { mouse = null; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); }).observe(stage);
  new ResizeObserver(() => { size(); run(); }).observe(canvas);
  document.documentElement.classList.add('live');
  size(); run();
})();
