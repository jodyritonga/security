// The CVE list as a split-flap board. Every cell is one character on two hinged
// halves; it turns through a few others before it stops on the right one.
(() => {
  const board = document.querySelector('[data-board]');
  if (!board) return;
  const canvas = board.querySelector('canvas'), gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) return; // the plain list stays
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const links = [...board.querySelectorAll('li')];
  const records = links.map((li) => {
    const t = (name) => (li.querySelector(`[data-f=${name}]`)?.textContent || '').toUpperCase();
    return { li, tags: li.dataset.tags.split(' '), title: li.dataset.title.toUpperCase().replace(/’/g, "'"), id: t('id'), browser: t('browser'), on: t('on'), rating: t('rating'), days: t('days'), date: t('date') };
  });
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-'.,";
  const WIDE = [['id', 0, 'CVE'], ['browser', 17, 'Browser'], ['on', 26, 'On'], ['rating', 35, 'Rated'], ['days', 45, 'Report to fix'], ['date', 56, 'Published']];
  const SLIM = [['id', 0, 'CVE'], ['rating', 16, 'Rated']];
  const TURN = 70; // milliseconds per flap
  const [GROUND, FLAP, BONE, RED] = ['#101110', '#1d1e1b', '#e9e6dd', '#ff5a36'].map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));
  const head = document.createElement('div'); head.className = 'board-cols'; head.setAttribute('aria-hidden', 'true'); board.before(head);

  let cols, plan, scale, cw, ch, gap, top, cells = [], shown = records, titled = -1, timer = 0, running = false, visible = true;

  const text = (record, asTitle) => {
    const row = Array(cols).fill(' ');
    if (record && asTitle) [...record.title].slice(0, cols).forEach((c, i) => { row[i] = c; });
    else if (record) plan.forEach(([key, at]) => [...record[key]].forEach((c, i) => { if (at + i < cols) row[at + i] = c; }));
    return row;
  };
  // Each cell is one rectangle; the graphics card works out how far its flap has turned.
  const program = gl.createProgram();
  [[gl.VERTEX_SHADER, `#version 300 es
    layout(location=0) in vec2 at; layout(location=1) in vec4 state; layout(location=2) in vec2 red;
    uniform vec2 size, cell; out vec2 q; flat out vec4 s; flat out vec2 k;
    void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1); s = state; k = red;
      vec2 p = (at + q * cell) / size; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.); }`],
  [gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float; in vec2 q; flat in vec4 s; flat in vec2 k; out vec4 c;
    uniform sampler2D letters; uniform float now, count, line, turn; uniform vec3 bone, hot, flap, ground;
    vec3 face(float letter, float red, float y) { vec2 a = texture(letters, vec2((letter + q.x) / count, y)).rg; return mix(ground, mix(flap, red > .5 ? hot : bone, a.g), a.r); }
    void main() {
      float t = clamp((now - s.z) / turn, 0., 1.), y = q.y; vec3 v;
      if (y < .5) { float h = 1. - 2. * t; v = h > 0. && y > .5 - .5 * h ? face(s.x, k.x, .5 - (.5 - y) / h) : face(s.y, k.y, y); }
      else { float h = 2. * t - 1.; v = h > 0. && y < .5 + .5 * h ? face(s.y, k.y, .5 + (y - .5) / h) : face(s.x, k.x, y); }
      c = vec4(mix(v, ground, step(abs(y - .5), line)), 1.);
    }`]].forEach(([type, source]) => { const sh = gl.createShader(type); gl.shaderSource(sh, source); gl.compileShader(sh); gl.attachShader(program, sh); });
  gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const uniform = (name) => gl.getUniformLocation(program, name), clock = uniform('now');
  const buffer = gl.createBuffer(), texture = gl.createTexture(); let data;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  [[2, 0], [4, 8], [2, 24]].forEach(([n, from], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, from); gl.vertexAttribDivisor(i, 1); });
  const index = (letter) => LETTERS.indexOf(letter) + 1;
  const draw = (now) => {
    cells.forEach((cell, i) => {
      const next = cell.queue.length ? cell.queue[0] : cell.is;
      data.set([cell.x, cell.y, index(cell.is), index(next), cell.queue.length ? cell.start : now + 1e6, 0, Number(cell.red), Number(cell.queue.length ? cell.wantRed : cell.red)], i * 8);
    });
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.uniform1f(clock, now);
    gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cells.length);
  };
  const frame = (now) => {
    running = false;
    const time = now % 1e7; let busy = false;
    cells.forEach((cell) => {
      while (cell.queue.length && time >= cell.start + TURN) { cell.is = cell.queue.shift(); cell.start += TURN; cell.red = cell.wantRed; }
      busy ||= cell.queue.length > 0;
    });
    draw(time);
    if (busy) run();
  };
  const run = () => { if (!running) { running = true; requestAnimationFrame(frame); } };

  const send = (r, asTitle, spread = 14) => {
    const record = shown[r], row = text(record, asTitle), now = performance.now() % 1e7;
    const rating = plan.find(([key]) => key === 'rating')[1];
    row.forEach((letter, c) => {
      const cell = cells[r * cols + c], wantRed = Boolean(record) && !asTitle && record.rating === 'HIGH' && c >= rating && c < rating + 4;
      const heading = cell.queue.length ? cell.queue.at(-1) : cell.is;
      if (heading === letter && cell.wantRed === wantRed) return;
      cell.wantRed = wantRed;
      if (still.matches) { cell.is = letter; cell.red = wantRed; cell.queue = []; return; }
      const turns = 1 + Math.floor(Math.random() * 4);
      cell.queue = [...Array.from({ length: turns }, () => LETTERS[Math.floor(Math.random() * 36)]), letter];
      cell.start = now + c * spread + Math.random() * 60;
    });
    run();
  };
  const arrange = (spread) => {
    links.forEach((li) => { li.hidden = true; });
    shown.forEach((record, r) => { record.li.hidden = false; record.li.style.top = `${((top + r * (ch + gap * 3)) / canvas.height) * 100}%`; record.li.style.height = `${(ch / canvas.height) * 100}%`; });
    for (let r = 0; r < records.length; r += 1) setTimeout(() => send(r, false), still.matches || !spread ? 0 : r * spread);
  };

  const build = () => {
    scale = Math.min(devicePixelRatio || 1, 2);
    const slim = canvas.clientWidth < 760;
    plan = slim ? SLIM : WIDE; cols = slim ? 24 : 62;
    gap = Math.max(1, Math.round((slim ? 1 : 2) * scale));
    const width = Math.round(canvas.clientWidth * scale);
    cw = Math.floor((width + gap) / cols) - gap; ch = Math.round(Math.max(cw * 1.6, 28 * scale)); top = 0;
    canvas.width = width; canvas.height = top + records.length * (ch + gap * 3);
    canvas.style.height = `${canvas.height / scale}px`;
    const all = ` ${LETTERS}`, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = cw * all.length; c.height = ch; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter';
    g.font = `500 ${Math.round(Math.min(ch * 0.66, cw * 1.12))}px "Geist Mono"`; g.textAlign = 'center';
    [...all].forEach((letter, i) => { g.fillStyle = '#f00'; g.beginPath(); g.roundRect(i * cw, 0, cw, ch, 3 * scale); g.fill(); g.fillStyle = '#0f0'; g.fillText(letter, (i + 0.5) * cw, ch * 0.735); });
    gl.bindTexture(gl.TEXTURE_2D, texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([n, v]) => gl.texParameteri(gl.TEXTURE_2D, n, v));
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...GROUND, 1);
    gl.uniform2f(uniform('size'), canvas.width, canvas.height); gl.uniform2f(uniform('cell'), cw, ch);
    [['count', all.length], ['line', (0.5 * scale) / ch], ['turn', TURN]].forEach(([n, v]) => gl.uniform1f(uniform(n), v));
    [['bone', BONE], ['hot', RED], ['flap', FLAP], ['ground', GROUND]].forEach(([n, v]) => gl.uniform3fv(uniform(n), v));
    head.replaceChildren(...plan.map(([, at, name]) => { const label = document.createElement('span'); label.textContent = name; label.style.left = `${(at * (cw + gap)) / scale}px`; return label; }));
    cells = Array.from({ length: cols * records.length }, (_, i) => { const row = Math.floor(i / cols), col = i % cols; return { x: col * (cw + gap), y: row * (ch + gap * 3), is: ' ', queue: [], start: 0, red: false, wantRed: false }; });
    data = new Float32Array(cells.length * 8); draw(0);
  };

  // A row turns into the story of its bug: under the pointer, or by itself now and then.
  const tell = (r) => {
    if (cols < 60 || titled === r) return;
    if (titled >= 0) send(titled, false, 5);
    titled = r;
    if (r >= 0) send(r, true, 9);
  };
  let hovering = false, turn = 0;
  const wander = () => {
    clearTimeout(timer);
    if (still.matches) return;
    timer = setTimeout(() => {
      if (visible && !hovering && !document.hidden) { tell(titled >= 0 ? -1 : turn % shown.length); if (titled >= 0) turn += 1; }
      wander();
    }, titled >= 0 ? 5200 : 6000);
  };
  links.forEach((li) => {
    const row = () => shown.findIndex((record) => record.li === li);
    li.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovering = true; tell(row()); } });
    li.addEventListener('focusin', () => { hovering = true; tell(row()); });
  });
  board.addEventListener('pointerleave', () => { hovering = false; tell(-1); wander(); });
  board.addEventListener('focusout', () => { hovering = false; });

  document.addEventListener('filter', (e) => {
    const name = e.detail;
    shown = records.filter((record) => !name || record.tags.includes(name));
    titled = -1; turn = 0;
    if (cells.length) { arrange(35); wander(); }
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(board);

  const begin = () => {
    document.documentElement.classList.add('live');
    build(); arrange(90); wander();
    let last = canvas.clientWidth, wait = 0;
    new ResizeObserver(() => { if (canvas.clientWidth !== last) { last = canvas.clientWidth; clearTimeout(wait); wait = setTimeout(() => { titled = -1; build(); arrange(0); }, 150); } }).observe(canvas);
  };
  document.fonts.load('500 20px "Geist Mono"').then(begin, begin);
})();
