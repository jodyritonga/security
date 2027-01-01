// The Snapseed write-up. A note names a file, an arm fetches it, a shredder eats it.
// Every picture is a function of time, so a run can be replayed or jumped to its end.
document.querySelectorAll('[data-note]').forEach((root) => {
  const $ = (name) => root.querySelector(`[data-${name}]`);
  const slip = $('slip'), paper = $('paper'), from = $('from'), says = $('says'), result = $('result'), outcome = $('outcome');
  const stop = $('stop'), carriage = $('carriage'), arm = $('arm'), jaws = $('jaws'), strips = $('strips'), log = $('log'), tap = $('tap');
  const files = [...root.querySelectorAll('[data-file]')].reverse();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const SVG = 'http://www.w3.org/2000/svg';

  const SHELF = 202, TOPS = [160, 246, 332], REST = 165, PULL = 96, ABOVE = 480, CUTS = 12, WIDE = 366 / CUTS;
  const runs = {
    own: { from: 'From Snapseed', says: 'Edits are in FilterList83.tmp', file: 0, end: 'Your edits are back',
      log: [[0.1, 'Reads the note'], [1.5, 'Opens FilterList83.tmp'], [3.5, 'Deletes it, it was only a scratch file'], [5.1, 'Puts your edits back on the photo']] },
    forged: { from: 'From another app', says: 'Edits are in image_edit_local_db', lie: true, file: 1, end: 'Snapseed stopped',
      log: [[0.1, 'Reads the note'], [1.5, 'Opens image_edit_local_db'], [3.5, 'Deletes it'], [4.5, 'Tries to read a database as a list of edits'], [5.1, 'Crashes', true]] },
    fixed: { from: 'From another app', says: 'Edits are in image_edit_local_db', lie: true, file: 1, end: 'Note ignored', fixed: true,
      log: [[0.1, 'Reads the note'], [0.75, 'Checks the name: not a FilterList file in the cache'], [2.3, 'Ignores the note and leaves the file alone']] },
  };

  const part = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const ease = (a, b, t) => { const x = part(a, b, t); return x * x * x * (x * (6 * x - 15) + 10); };
  const mix = (a, b, x) => a + (b - a) * x;
  const move = (node, x, y, turn = '') => node.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})${turn}`);

  // The shredded file: the same label, cut into strips that come to rest a little untidily.
  const cut = Array.from({ length: CUTS }, (_, i) => {
    const wrap = document.createElementNS(SVG, 'g'), clip = document.createElementNS(SVG, 'clipPath'), hole = document.createElementNS(SVG, 'rect');
    clip.id = `cut-${i}`;
    Object.entries({ x: i * WIDE + 2, y: -2, width: WIDE - 4, height: 60 }).forEach(([k, v]) => hole.setAttribute(k, v));
    clip.append(hole);
    const face = document.createElementNS(SVG, 'g'); face.setAttribute('clip-path', `url(#cut-${i})`);
    wrap.append(clip, face); strips.append(wrap);
    const wobble = Math.sin(i * 12.9898) * 43758.5453, r = wobble - Math.floor(wobble);
    return { wrap, face, turn: (r - 0.5) * 9, late: r * 0.12, mid: (i + 0.5) * WIDE };
  });
  const fill = (file) => cut.forEach((c, i) => {
    const label = files[file].querySelector('text').cloneNode(true), box = document.createElementNS(SVG, 'rect');
    Object.entries({ x: i * WIDE + 3, y: 1, width: WIDE - 6, height: 54, class: 'l' }).forEach(([k, v]) => box.setAttribute(k, v));
    c.face.replaceChildren(box, label);
  });

  // A dropped weight that hits the stop, bounces twice and settles.
  const fall = (t) => {
    const top = REST, floor = 217, g = 620;
    let speed = 0, at = top, left = Math.max(0, t), first = Math.sqrt((2 * (floor - top)) / g);
    if (left < first) return top + 0.5 * g * left * left;
    left -= first; speed = g * first * 0.42;
    for (let i = 0; i < 3; i += 1) {
      const air = (2 * speed) / g;
      if (left < air) { at = floor - speed * left + 0.5 * g * left * left; return at; }
      left -= air; speed *= 0.42;
    }
    return floor;
  };

  let name = 'own', began = 0, asked = 0, length = 0;

  const draw = (t) => {
    const run = runs[name], top = TOPS[run.file], mid = top + 28;
    let y = REST, reach = 84, open = 1;
    files.forEach((file, i) => { if (i !== run.file) move(file, SHELF, TOPS[i]); });
    if (run.fixed) {
      y = t < 1.7 ? fall(t - 0.35) : mix(217, REST, ease(1.7, 2.3, t));
      move(files[run.file], SHELF, top);
      cut.forEach((c) => move(c.wrap, 0, -200));
    } else {
      const pulled = ease(1.6, 2.15, t), fed = part(3.4, 4.35, t), down = ease(2.15, 3.1, t);
      y = t < 2.15 ? mix(REST, mid, ease(0.3, 0.95, t)) : mix(mid, ABOVE, down);
      if (t > 3.5) y = mix(ABOVE, REST, ease(3.5, 4.5, t));
      reach = t < 1.6 ? mix(84, 176, ease(0.95, 1.4, t)) : mix(176, 80, pulled);
      open = t < 2 ? 1 - ease(1.4, 1.58, t) : ease(3.15, 3.3, t);
      const x = SHELF - PULL * pulled, drop = mix(0, ABOVE - mid, down), at = top + drop + fed * (572 - ABOVE + 28);
      const shake = fed > 0 && fed < 1 ? Math.sin(t * 90) * 0.7 : 0;
      move(files[run.file], x + shake, at);
      cut.forEach((c) => {
        const since = Math.max(0, t - 4.35 - c.late), rest = part(0, 76, 0.5 * 1500 * since * since);
        const fell = fed < 1 ? at : 572 + rest * 76;
        move(c.wrap, SHELF - PULL, fed > 0 ? fell : -200, ` rotate(${(c.turn * rest).toFixed(2)} ${c.mid.toFixed(1)} 28)`);
      });
    }
    move(carriage, 0, y);
    arm.setAttribute('d', `M72 0H${reach.toFixed(2)}`);
    const gap = mix(13, 21, open);
    jaws.setAttribute('d', `M${(reach + 14).toFixed(2)}${(-gap).toFixed(2)}H${reach.toFixed(2)}V${gap.toFixed(2)}H${(reach + 14).toFixed(2)}`);

    // The note leaves to the right, and the outcome follows it in.
    const over = ease(length - 0.6, length, t);
    move(slip, 640 * over, 0);
    move(result, 640 * (over - 1), 0);
    const due = run.log.filter(([when]) => t >= when).length;
    while (log.children.length < due) {
      const [, text, bad] = run.log[log.children.length], line = document.createElement('li');
      line.textContent = text; if (bad) line.className = 'bad';
      log.append(line);
    }
  };

  const reset = () => {
    cancelAnimationFrame(asked);
    const run = runs[name];
    length = run.log[run.log.length - 1][0] + 0.6;
    paper.classList.toggle('lie', Boolean(run.lie));
    [from, says].forEach((text) => text.classList.toggle('on', Boolean(run.lie)));
    from.classList.toggle('dim', !run.lie);
    from.textContent = run.from; says.textContent = run.says; outcome.textContent = run.end;
    stop.setAttribute('visibility', run.fixed ? 'visible' : 'hidden');
    log.replaceChildren(); fill(run.file); draw(0);
  };
  const frame = (now) => {
    began ||= now;
    const t = (now - began) / 1000;
    draw(Math.min(t, length));
    if (t < length) asked = requestAnimationFrame(frame);
  };
  const play = () => { reset(); began = 0; if (still.matches) draw(length); else asked = requestAnimationFrame(frame); };

  root.querySelectorAll('input').forEach((input) => input.addEventListener('change', () => { name = input.value; reset(); }));
  tap.addEventListener('click', play);
  root.querySelectorAll('[data-controls]').forEach((e) => { e.hidden = false; });
  name = root.querySelector('input:checked').value;
  reset();
  root.still = (which, t) => { name = which; reset(); draw(Math.min(t, length)); };
});
