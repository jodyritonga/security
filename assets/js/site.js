(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const between = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const color = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  // An address pill as a texture: red channel = pill, green channel = letters.
  function pill(text, lock) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), f = 260;
    const font = `500 ${f}px "Geist Mono"`, pad = f * 0.85, room = lock ? f * 0.95 : 0, h = f * 1.8;
    x.font = font;
    c.width = Math.ceil(x.measureText(text).width + pad * 2 + room) + 8;
    c.height = Math.ceil(h) + 8;
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'lighter';
    x.fillStyle = '#f00'; x.beginPath(); x.roundRect(4, 4, c.width - 8, h, h / 2); x.fill();
    x.fillStyle = x.strokeStyle = '#0f0'; x.font = font;
    x.fillText(text, 4 + pad + room, 4 + h / 2 + f * 0.31);
    if (lock) {
      const X = 4 + pad, Y = 4 + h / 2;
      x.beginPath(); x.roundRect(X, Y - f * 0.06, f * 0.56, f * 0.41, f * 0.07); x.fill();
      x.lineWidth = f * 0.085; x.beginPath();
      x.moveTo(X + f * 0.11, Y - f * 0.06); x.lineTo(X + f * 0.11, Y - f * 0.14);
      x.arc(X + f * 0.28, Y - f * 0.14, f * 0.17, Math.PI, 0); x.lineTo(X + f * 0.45, Y - f * 0.06); x.stroke();
    }
    return c;
  }

  // The phones. Two viewpoints 64 degrees apart; the page scrolls from one to the other.
  const stage = document.querySelector('[data-scene]');
  const start = () => {
    const canvas = stage.querySelector('canvas'), view = canvas.parentElement;
    const words = stage.dataset.scene.split('|'), two = words.length > 1;
    const labels = words.map((w, i) => pill(w, two && i === 0));
    const LEFT = -32, RIGHT = 32, PITCH = 4;
    const scene = window.Viewpoint(canvas, {
      seed: 3, gap: 26, depth: 400, extra: two ? 44 : 30, labels,
      views: [[LEFT, PITCH], [RIGHT, PITCH]],
      colors: { ground: color('#101110'), body: color('#191a18'), ink: color('#e9e6dd'), red: color('#ff5a36') },
      distance: (aspect) => (aspect > 2.6 ? 1050 : 1300 + 700 * Math.min(1, Math.max(0, (1.5 - aspect) / 1))),
      boxes: (aspect) => {
        const widest = Math.max(...labels.map((l) => l.width));
        const scale = Math.min((aspect < 1 ? 1.84 : 1.56) / widest, 0.46 / labels[0].height / aspect);
        return labels.map((l) => [0, two ? 0.16 : 0.12, l.width * scale]);
      },
      clear: () => {
        const v = view.getBoundingClientRect(), out = [];
        view.querySelectorAll('[data-clear]').forEach((e) => {
          const r = e.getBoundingClientRect(), k = Number(e.dataset.clear);
          out.push([k, ((r.left - v.left - 12) / v.width) * 2 - 1, 1 - ((r.bottom - v.top + 12) / v.height) * 2, ((r.right - v.left + 12) / v.width) * 2 - 1, 1 - ((r.top - v.top - 12) / v.height) * 2]);
        });
        const top = document.querySelector('.top').offsetHeight;
        words.forEach((_, k) => out.push([k, -1, 1 - (top / v.height) * 2, 1, 1.2]));
        return out;
      },
    });
    if (!scene) return fallback();
    document.documentElement.classList.add('live');
    scene.build();

    let entered = still.matches || scrollY > 40 ? 1 : 0, began = 0, running = false;
    let aimX = 0, aimY = 0, x = 0, y = 0, rest = 0;
    const frame = (now) => {
      running = false;
      const box = stage.getBoundingClientRect(), room = box.height - view.offsetHeight;
      let p = two ? Math.min(1, Math.max(0, -box.top / room)) : 0;
      p = still.matches ? Math.round(p) : between(0.1, 0.86, p);
      if (entered < 1) { began ||= now; entered = Math.min(1, (now - began) / 1500); }
      const follow = (from, to) => (Math.abs(to - from) < 0.01 ? to : from + (to - from) * 0.12);
      x = follow(x, aimX); y = follow(y, aimY);
      const leaving = two ? 0 : Math.max(0, -box.top / box.height) * 22;
      const arrive = (1 - entered) ** 4 * -19;
      const yaw = LEFT + (RIGHT - LEFT) * p + x + arrive + leaving;
      const turn = (yaw - LEFT) / (RIGHT - LEFT), red = two ? Math.min(1, Math.max(0, (turn - 0.3) / 0.45)) : 0;
      const close = (to) => 1 - Math.min(1, Math.abs(yaw - to) / 2.5);
      scene.draw(yaw, PITCH + y, [red, close(LEFT), close(RIGHT)], 1 - 0.1 * Math.sin(Math.PI * p));
      if (two) stage.dataset.at = p < 0.12 ? 'left' : p > 0.88 ? 'right' : 'between';
      if (entered < 1 || x !== aimX || y !== aimY) run();
    };
    const run = () => { if (!running) { running = true; requestAnimationFrame(frame); } };

    addEventListener('scroll', () => { if (stage.getBoundingClientRect().bottom > -50) run(); }, { passive: true });
    // Lean with the pointer, and come back into line when it rests.
    if (matchMedia('(hover: hover) and (pointer: fine)').matches && !still.matches) {
      view.addEventListener('pointermove', (e) => {
        aimX = (e.clientX / innerWidth - 0.5) * 9; aimY = (e.clientY / innerHeight - 0.5) * -4; run();
        clearTimeout(rest); rest = setTimeout(() => { aimX = aimY = 0; run(); }, 700);
      });
      view.addEventListener('pointerleave', () => { aimX = aimY = 0; run(); });
    }
    let timer = 0;
    new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const scale = Math.min(devicePixelRatio || 1, 2);
        if (canvas.width !== Math.round(canvas.clientWidth * scale) || canvas.height !== Math.round(canvas.clientHeight * scale)) { scene.build(); run(); }
      }, 120);
    }).observe(canvas);
    canvas.addEventListener('webglcontextlost', () => { document.documentElement.classList.remove('live'); fallback(); });
    still.addEventListener('change', run);
    frame(performance.now());
  };
  // No WebGL: show the finished picture instead.
  const fallback = () => {
    const picture = stage.querySelector('noscript');
    if (picture) picture.outerHTML = picture.textContent;
  };
  if (stage) document.fonts.load('500 20px "Geist Mono"').then(start, start);

  // CVE list: filter by platform or browser. The choice lives in the URL (?show=android).
  const list = document.querySelector('[data-records]');
  if (list) {
    const bar = list.querySelector('[data-filters]');
    const buttons = [...bar.querySelectorAll('button')];
    const records = [...list.querySelectorAll('.record')];
    const apply = (name) => {
      let count = 0;
      records.forEach((record) => {
        record.hidden = Boolean(name) && !record.dataset.tags.split(' ').includes(name);
        if (!record.hidden) count += 1;
      });
      buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.filter === name)));
      bar.querySelector('[data-status]').textContent = `Showing ${count} of ${records.length}`;
    };
    buttons.forEach((button) => button.addEventListener('click', () => {
      const name = button.dataset.filter;
      apply(name);
      history.replaceState(null, '', name ? `?show=${name}` : location.pathname);
    }));
    bar.hidden = false;
    const asked = new URLSearchParams(location.search).get('show');
    const match = buttons.find((button) => asked && button.dataset.filter === asked.toLowerCase());
    if (match) apply(match.dataset.filter);
  }
})();
