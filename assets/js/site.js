// The page is complete without this file: the phone is drawn taken apart, and
// the CVE list shows every record.
(() => {
  // Home: open and close the exploded phone.
  const view = document.querySelector('[data-view]');
  if (view) {
    const phone = view.querySelector('.phone');
    const slider = view.querySelector('[data-spread]');
    const input = slider.querySelector('input');
    const set = (value) => phone.style.setProperty('--s', value);
    let frame = 0;
    input.addEventListener('input', () => { cancelAnimationFrame(frame); set(input.value / 100); });
    slider.hidden = false;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !document.hidden) {
      const start = performance.now() + 350;
      const step = (now) => {
        const t = Math.min(1, Math.max(0, (now - start) / 1500));
        const eased = 1 - (1 - t) ** 4;
        set(eased);
        input.value = Math.round(eased * 100);
        if (t < 1) frame = requestAnimationFrame(step);
      };
      set(0);
      frame = requestAnimationFrame(step);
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
