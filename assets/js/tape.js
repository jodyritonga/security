// The Custom Tab write-up. The address is on a tape; the bar is a window in front of it.
(() => {
  const all = (name) => [...document.querySelectorAll(`[data-story="tape"] [data-${name}]`)];
  const tapes = all('tape'), reels = all('reel'), pages = all('page'), more = all('more')[0], { ease, part } = window.Try;
  const EXTRA = 132, turns = [58, 542];
  const draw = (run, t) => {
    const went = ease(0.3, 1, t), wound = run.winds ? EXTRA * ease(1.9, 3, t) : 0;
    pages[0].setAttribute('transform', `translate(${(-300 * went).toFixed(2)} 0)`);
    pages[1].setAttribute('transform', `translate(${(300 - 300 * went).toFixed(2)} 0)`);
    more.setAttribute('width', (EXTRA * part(0.3, 0.8, t)).toFixed(2));
    tapes.forEach((tape) => tape.setAttribute('transform', `translate(${(-wound).toFixed(2)} 0)`));
    reels.forEach((reel, i) => reel.setAttribute('transform', `translate(${turns[i]} 98) rotate(${((-wound / 40) * 57.2958).toFixed(2)})`));
  };
  window.Try('tape', {
    before: { length: 3, log: [[0.1, 'The page moves to the fake site'], [1.1, 'Chrome has the new address'], [1.9, 'It uses the old scroll position again'], [2.8, 'The bar still shows login.mybank.example', true]] },
    after: { length: 3.2, winds: true, log: [[0.1, 'The page moves to the fake site'], [1.1, 'Chrome has the new address'], [1.9, 'It’s a different site, so Chrome scrolls again'], [3, 'The bar ends in evil.test']] },
  }, draw);
})();
