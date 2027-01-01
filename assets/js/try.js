// What every "Try it" drawing in a write-up shares: the switch, the button, the log, and a clock.
// A drawing gives its runs and a draw(run, seconds), so it can be replayed or jumped to its end.
window.Try = (name, runs, draw) => {
  const root = document.querySelector(`[data-story="${name}"]`);
  if (!root) return;
  const log = root.querySelector('[data-log]'), still = matchMedia('(prefers-reduced-motion: reduce)');
  let run, asked = 0, began = 0;

  const show = (t) => {
    draw(run, Math.min(t, run.length));
    const due = run.log.filter(([when]) => t >= when).length;
    while (log.children.length < due) {
      const [, text, bad] = run.log[log.children.length], line = document.createElement('li');
      line.textContent = text; if (bad) line.className = 'bad';
      log.append(line);
    }
  };
  const reset = (which) => { cancelAnimationFrame(asked); run = runs[which]; log.replaceChildren(); show(0); };
  const frame = (now) => {
    began ||= now;
    const t = (now - began) / 1000;
    show(t);
    if (t < run.length) asked = requestAnimationFrame(frame);
  };
  const chosen = () => root.querySelector('input:checked').value;

  root.querySelectorAll('input').forEach((input) => input.addEventListener('change', () => reset(input.value)));
  root.querySelector('[data-tap]').addEventListener('click', () => {
    reset(chosen()); began = 0;
    if (still.matches) show(run.length); else asked = requestAnimationFrame(frame);
  });
  root.querySelectorAll('[data-controls]').forEach((e) => { e.hidden = false; });
  reset(chosen());
  root.still = (which, t) => { reset(which); show(t); };
};
window.Try.part = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
window.Try.ease = (a, b, t) => { const x = window.Try.part(a, b, t); return x * x * x * (x * (6 * x - 15) + 10); };
