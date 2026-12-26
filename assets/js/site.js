(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const between = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const color = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  // The phones on the home page. Scrolling walks from one viewpoint to the other.
  const stage = document.querySelector('[data-scene]');
  const start = () => {
    const canvas = stage.querySelector('canvas'), view = canvas.parentElement, ANGLE = 30;
    const says = [...view.querySelectorAll('.say')];
    const scene = window.Viewpoint(canvas, {
      words: stage.dataset.scene.split('|').map((text, i) => ({ text, lock: i === 0 })), angle: ANGLE,
      colors: { ground: color('#101110'), body: color('#191a18'), ink: color('#e9e6dd'), red: color('#ff5a36') },
      // The row stays between the menu and the text.
      room: () => {
        const v = view.getBoundingClientRect(), text = Math.min(...says.map((e) => e.getBoundingClientRect().top - v.top));
        return { top: (document.querySelector('.top').offsetHeight + 4) / v.height, bottom: (text - 20) / v.height };
      },
    });
    if (!scene) return fallback();
    document.documentElement.classList.add('live');
    scene.build();

    let entered = still.matches || scrollY > 40 ? 1 : 0, began = 0, running = false, aim = 0, x = 0, rest = 0;
    const show = (e, amount) => { e.style.opacity = amount; e.style.visibility = amount ? 'visible' : 'hidden'; };
    const part = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));
    const frame = (now) => {
      running = false;
      const box = stage.getBoundingClientRect(), at = part(0, 1, -box.top / Math.max(1, box.height - view.offsetHeight));
      // Text leaves before the phones move, and comes after they have stopped.
      show(says[0], still.matches ? Number(at < 0.5) : 1 - part(0.01, 0.05, at));
      if (says[1]) show(says[1], still.matches ? Number(at >= 0.5) : part(0.86, 0.91, at));
      const p = still.matches ? Math.round(at) : between(0.05, 0.86, at), middle = Math.sin(Math.PI * p);
      if (entered < 1) { began ||= now; entered = Math.min(1, (now - began) / 1600); }
      x = Math.abs(aim - x) < 0.01 ? aim : x + (aim - x) * 0.1;
      scene.draw(-ANGLE + 2 * ANGLE * p + x * (1 - middle) + (1 - entered) ** 4 * 26, 9 * middle, part(0.24, 0.76, p), middle);
      if (entered < 1 || x !== aim) run();
    };
    const run = () => { if (!running) { running = true; requestAnimationFrame(frame); } };

    addEventListener('scroll', () => { if (stage.getBoundingClientRect().bottom > -50) run(); }, { passive: true });
    // Lean with the pointer, and come back into line when it rests.
    if (matchMedia('(hover: hover) and (pointer: fine)').matches && !still.matches) {
      view.addEventListener('pointermove', (e) => {
        aim = (e.clientX / innerWidth - 0.5) * 7; run();
        clearTimeout(rest); rest = setTimeout(() => { aim = 0; run(); }, 700);
      });
      view.addEventListener('pointerleave', () => { aim = 0; run(); });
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

  // Without a mouse to point at them, the drawings play as they pass the middle of the screen.
  if (matchMedia('(hover: none)').matches) {
    const middle = new IntersectionObserver((list) => list.forEach((e) => e.target.parentElement.classList.toggle('here', e.isIntersecting)), { rootMargin: '-42% 0px -42% 0px' });
    document.querySelectorAll('.plate').forEach((plate) => middle.observe(plate));
  }

  // The rank turns like the wheel of a combination lock when it comes into view.
  const wheel = document.querySelector('[data-wheel]');
  if (wheel) new IntersectionObserver(([e], watch) => { if (e.isIntersecting) { wheel.classList.add('set'); watch.disconnect(); } }, { threshold: 0.6 }).observe(wheel);

  // The 404 address moves out of the way of the pointer, a few times.
  const lost = document.querySelector('[data-lost]');
  if (lost) {
    const pill = lost.querySelector('.runaway');
    let tries = 0, at = 1;
    const flee = (e) => {
      if (tries >= 7) return;
      e.preventDefault(); tries += 1;
      const spots = [[8, 20], [60, 34], [92, 16], [24, 42], [45, 15], [88, 42], [4, 34]];
      at = (at + 2 + Math.floor(Math.random() * 3)) % spots.length;
      pill.style.left = `${spots[at][0]}%`; pill.style.translate = `-${spots[at][0]}% 0`; pill.style.top = `${spots[at][1]}%`; pill.style.rotate = `${(Math.random() - 0.5) * 16}deg`;
      if (tries === 7) { pill.textContent = 'fine. go home'; pill.classList.add('caught'); pill.style.rotate = '0deg'; }
    };
    pill.addEventListener('pointerenter', flee);
    pill.addEventListener('click', (e) => { if (tries < 7) flee(e); });
  }

  // CVE list: filter by platform or browser. The choice lives in the URL (?show=android).
  const list = document.querySelector('[data-records]');
  if (list) {
    const bar = document.querySelector('[data-filters]');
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
      document.dispatchEvent(new CustomEvent('filter', { detail: name }));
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
