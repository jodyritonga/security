// The canvas write-up. Two pens on jointed arms, tied together while the canvas and its copy share pixels.
(() => {
  const root = document.querySelector('[data-story="pens"]'), all = (name) => [...root.querySelectorAll(`[data-${name}]`)];
  const cards = all('card'), arms = all('arm'), rods = all('rods')[0], [canvas] = all('canvas'), [copy] = all('copy'), { ease, part } = window.Try;
  const APART = 298, REACH = 255, TOP = 36, FOOT = 250, long = cards[0].getTotalLength();
  cards.forEach((card) => card.setAttribute('stroke-dasharray', `${long} ${long}`));

  // Where the elbow is when two equal links reach from the rail to the pen.
  const elbow = (x, y) => {
    const dx = x - FOOT, dy = y - TOP, d = Math.hypot(dx, dy), h = Math.sqrt(Math.max(0, REACH * REACH - (d * d) / 4));
    return [FOOT + dx / 2 - (dy / d) * h, TOP + dy / 2 + (dx / d) * h];
  };
  const pose = (arm, x, y, by) => {
    const [ex, ey] = elbow(x, y), [links, foot, joint, nib] = arm.children;
    links.setAttribute('d', `M${FOOT + by} ${TOP}L${(ex + by).toFixed(2)} ${ey.toFixed(2)}L${(x + by).toFixed(2)} ${(y - 16).toFixed(2)}`);
    foot.setAttribute('cx', FOOT + by); foot.setAttribute('cy', TOP);
    joint.setAttribute('cx', (ex + by).toFixed(2)); joint.setAttribute('cy', ey.toFixed(2));
    nib.setAttribute('d', `M${(x + by).toFixed(2)} ${y.toFixed(2)}l-7-18h14z`);
    return [ex, ey];
  };
  const draw = (run, t) => {
    const done = part(run.from, run.from + 3.2, t), at = cards[0].getPointAtLength(done * long), start = cards[0].getPointAtLength(0);
    const loose = run.splits ? ease(0.9, 1.5, t) : 0, held = APART * (1 - loose);
    const x = at.x + 16, y = at.y + 300;
    const [ex, ey] = pose(arms[0], x, y, 0);
    if (run.splits) pose(arms[1], start.x + 16, start.y + 300, APART); else pose(arms[1], x, y, APART);
    rods.setAttribute('d', held > 1 ? `M${ex.toFixed(2)} ${ey.toFixed(2)}h${held.toFixed(2)}M${x.toFixed(2)} ${(y - 16).toFixed(2)}h${held.toFixed(2)}` : '');
    cards[0].setAttribute('stroke-dashoffset', (long * (1 - done)).toFixed(2));
    cards[1].setAttribute('stroke-dashoffset', (run.splits ? long : long * (1 - done)).toFixed(2));
    cards.forEach((card, i) => card.setAttribute('visibility', done > 0 && (i === 0 || !run.splits) ? 'visible' : 'hidden'));
    canvas.textContent = t >= run.from + 0.3 ? 'Canvas: locked' : 'Canvas: open';
    copy.textContent = t < run.length - 0.2 ? 'Copy: open' : run.splits ? 'Copy: empty' : 'Copy: readable';
    copy.classList.toggle('red', t >= run.length - 0.2 && !run.splits);
  };
  window.Try('pens', {
    before: { from: 1, length: 4.6, log: [[0.1, 'The page copies its empty canvas'], [1, 'It draws another site’s picture'], [1.4, 'Chrome locks the canvas'], [4.4, 'The copy has the picture too, and no lock', true]] },
    after: { from: 1.7, splits: true, length: 5.3, log: [[0.1, 'The page copies its empty canvas'], [0.9, 'Chrome splits the two up'], [1.7, 'The page draws another site’s picture'], [2.1, 'Chrome locks the canvas'], [5.1, 'The copy is still empty']] },
  }, draw);
})();
