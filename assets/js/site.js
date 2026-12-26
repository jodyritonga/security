// The page is complete without this file: the phone is shown whole, and the
// CVE list shows every record.
(() => {
  // Home: the phone opens over the first screen of scrolling, then the layer
  // being read about lights up. All frames are decoded up front, so scrolling
  // only copies a picture that is already in memory.
  const stage = document.querySelector('[data-stage]');
  if (stage) {
    const count = 30;
    const context = stage.querySelector('[data-canvas]').getContext('2d', { alpha: false });
    const stills = [...stage.querySelectorAll('[data-still]')];
    const steps = [...stage.querySelectorAll('[data-step]')];
    const labels = [...stage.querySelectorAll('.labels a')];
    const frames = new Array(count).fill(null);
    let tops = [];
    let openAt = 1; // scroll distance over which the phone opens
    let shown = '';
    let drawn = -1;
    let queued = false;

    const show = (name) => {
      if (name === shown) return;
      shown = name;
      stage.dataset.show = name;
      // A lit layer sits over the opened phone, so the change is a plain fade.
      stills.forEach((still) => still.classList.toggle('on', still.dataset.still === name || (still.dataset.still === 'apart' && steps.some((step) => step.dataset.step === name))));
      labels.forEach((label) => label.classList.toggle('on', label.hash === `#part-${name}`));
    };
    const measure = () => {
      tops = steps.map((step) => step.getBoundingClientRect().top + scrollY);
      openAt = Math.max(1, (tops[1] - innerHeight * 0.55) * 0.86);
    };
    const update = () => {
      queued = false;
      const opened = Math.min(1, Math.max(0, scrollY / openAt));
      if (opened < 1) {
        const wanted = Math.round(opened * (count - 1));
        let i = wanted;
        while (i > 0 && !frames[i]) i -= 1; // still loading: the closest earlier frame
        if (frames[i] && i !== drawn) { context.drawImage(frames[i], 0, 0); drawn = i; }
        show(opened === 0 || !frames[i] ? 'whole' : 'opening');
        return;
      }
      const line = scrollY + innerHeight * 0.55;
      let at = 0;
      tops.forEach((top, n) => { if (top <= line) at = n; });
      show(steps[at].dataset.step || 'apart');
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };

    measure();
    update();
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', () => { measure(); queue(); });
    addEventListener('load', () => { measure(); queue(); });
    if (window.createImageBitmap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      frames.forEach((_, i) => {
        fetch(`${stage.dataset.frames}${String(i).padStart(2, '0')}.avif`)
          .then((response) => response.blob())
          .then((blob) => createImageBitmap(blob))
          .then((image) => { frames[i] = image; queue(); })
          .catch(() => {}); // a missing frame only makes the opening coarser
      });
    }
  }

  // Home: slide a 20-character window along a 36-character address.
  const gauge = document.querySelector('[data-gauge]');
  if (gauge) {
    const input = gauge.querySelector('input');
    const verdict = gauge.querySelector('[data-verdict]');
    const address = gauge.querySelector('.full').textContent;
    const update = () => {
      const at = Number(input.value);
      const out = at === Number(input.max);
      gauge.style.setProperty('--p', at);
      gauge.classList.toggle('out', out);
      input.setAttribute('aria-valuetext', `Shows ${address.slice(at, at + 20)}`);
      const words = out ? 'The site is evil.test' : 'Looks like mybank.example';
      if (verdict.textContent !== words) verdict.textContent = words;
    };
    input.addEventListener('input', update);
    update();
  }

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
