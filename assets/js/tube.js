// The share write-up. A tube post: a request goes up to Chrome, and a valve decides where it can go.
(() => {
  const root = document.querySelector('[data-story="tube"]'), all = (name) => [...root.querySelectorAll(`[data-${name}]`)];
  const ways = all('way'), [valve] = all('valve'), [capsule] = all('capsule'), [shell] = all('shell'), [site] = all('site'), [name] = all('name'), { ease } = window.Try;
  const long = ways.map((way) => way.getTotalLength());
  const put = (i, along) => {
    const at = Math.min(long[i] - 0.1, Math.max(0.1, along)), a = ways[i].getPointAtLength(at - 0.1), b = ways[i].getPointAtLength(at + 0.1), p = ways[i].getPointAtLength(at);
    let turn = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    capsule.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${turn.toFixed(2)})`);
  };
  const draw = (run, t) => {
    const full = !run.checks && t >= 2, home = !run.checks && t >= 3.95;
    if (run.checks) {
      const stop = long[0] - 74 - 75.4 - 24; // just before the valve
      put(0, stop * (ease(0.3, 1.5, t) - ease(2.2, 3.4, t)));
      valve.setAttribute('transform', `rotate(${(180 * ease(0.5, 1.2, t)).toFixed(2)} 300 300)`);
    } else {
      if (t < 2.5) put(0, long[0] * ease(0.3, 1.8, t)); else put(1, long[1] * ease(2.5, 4, t));
      valve.setAttribute('transform', `rotate(${(90 * ease(2, 2.5, t)).toFixed(2)} 300 300)`);
    }
    shell.classList.toggle('lie', full);
    [...capsule.querySelectorAll('path')].forEach((p) => p.classList.toggle('dark', full));
    site.classList.toggle('lie', home); name.classList.toggle('on', home);
  };
  window.Try('tube', {
    before: { length: 4.4, log: [[0.1, 'The app asks Chrome to share a file'], [1, 'It names one of Chrome’s own files'], [2, 'Chrome opens it, because Chrome can'], [4, 'Chrome uploads it to evil.test', true]] },
    after: { checks: true, length: 3.5, log: [[0.1, 'The app asks Chrome to share a file'], [0.7, 'Chrome checks if the app may read it'], [1.6, 'It may not'], [3.3, 'Nothing is sent']] },
  }, draw);
})();
