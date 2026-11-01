// The shelf: spines are plain links to the catalogue until this runs, then they
// become a tab list that shows each record on the slip under the shelf.
(() => {
  document.querySelectorAll('[data-shelf]').forEach((shelf) => {
    const row = shelf.querySelector('[data-shelf-row]');
    const spines = [...shelf.querySelectorAll('.spine')];
    if (!row || !spines.length) return;

    row.setAttribute('role', 'tablist');
    row.setAttribute('aria-label', 'Public CVE records');

    const slipFor = (spine) => document.getElementById(spine.dataset.slip);

    spines.forEach((spine, index) => {
      const slip = slipFor(spine);
      spine.setAttribute('role', 'tab');
      spine.setAttribute('aria-controls', spine.dataset.slip);
      spine.setAttribute('aria-selected', index === 0 ? 'true' : 'false');
      spine.tabIndex = index === 0 ? 0 : -1;
      if (slip) {
        slip.setAttribute('role', 'tabpanel');
        slip.setAttribute('aria-labelledby', spine.id);
        slip.tabIndex = -1;
      }
    });

    const select = (next, focus) => {
      spines.forEach((spine) => {
        const on = spine === next;
        spine.setAttribute('aria-selected', on ? 'true' : 'false');
        spine.tabIndex = on ? 0 : -1;
        const slip = slipFor(spine);
        if (slip) slip.hidden = !on;
      });
      if (focus) next.focus();
    };

    spines.forEach((spine, index) => {
      spine.addEventListener('click', (event) => {
        // Modified clicks still open the catalogue card in a new tab.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        select(spine, false);
      });
      spine.addEventListener('keydown', (event) => {
        const keys = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: spines.length - 1 };
        if (!(event.key in keys)) return;
        event.preventDefault();
        const target = (keys[event.key] + spines.length) % spines.length;
        select(spines[target], true);
      });
    });
  });
})();
