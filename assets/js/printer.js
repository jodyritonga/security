// The blog page. A dot-matrix printer prints the newest post from its last line up to its title,
// so the title ends up next to the printer and the older posts hang below it.
// Only transforms move: the roll, the head, and a blank that hides what the head has not reached.
(() => {
  const root = document.querySelector('[data-printer]');
  if (!root) return;
  const tray = root.querySelector('[data-tray]'), roll = root.querySelector('[data-roll]'), post = roll.querySelector('.post');
  const blank = root.querySelector('[data-blank]'), head = root.querySelector('[data-head]'), again = root.querySelector('[data-again]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (!post) return;

  const FEED = 0.06, SWEEP = 0.19, BAND = 46;
  const smooth = (x) => x * x * (3 - 2 * x);
  let asked = 0, began = 0, size = null, printing = false;

  const measure = () => {
    const strip = head.offsetWidth || 24, inset = roll.offsetLeft;
    const tail = parseFloat(getComputedStyle(post).paddingBottom) - 8, height = post.offsetHeight - tail;
    const bands = Math.ceil(height / BAND);
    size = { bands, band: height / bands, height, strip, left: inset + strip + 2, width: roll.offsetWidth - 2 * strip - 4, far: tray.clientWidth - strip };
    blank.style.left = `${size.left}px`; blank.style.width = `${size.width}px`; blank.style.height = `${size.band + 1}px`;
    head.style.height = `${size.band + 8}px`;
  };

  const draw = (t) => {
    const { bands, band, height, strip, left, width, far } = size, each = FEED + SWEEP;
    const i = Math.min(bands - 1, Math.floor(t / each)), into = t - i * each;
    const fed = smooth(Math.min(1, into / FEED)), swept = smooth(Math.min(1, Math.max(0, (into - FEED) / SWEEP)));
    const right = i % 2 === 1; // every other pass runs from left to right
    const x = far * (right ? swept : 1 - swept), nose = Math.min(1, Math.max(0, (x + strip / 2 - left) / width));
    roll.style.transform = `translate3d(0,${(-height + (i + fed) * band).toFixed(2)}px,0)`;
    blank.style.transformOrigin = right ? '100% 0' : '0 0';
    blank.style.transform = `translate3d(0,${(-(band + 1) * (1 - fed)).toFixed(2)}px,0) scaleX(${(right ? 1 - nose : nose).toFixed(4)})`;
    head.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
  };

  // The head stops over the holes at the edge, or beside the paper where there is room.
  const finish = () => {
    cancelAnimationFrame(asked); printing = false;
    roll.style.transform = ''; roll.style.willChange = ''; blank.hidden = true;
    if (size) head.style.transform = `translate3d(${size.bands % 2 ? 0 : size.far}px,0,0)`;
  };
  const frame = (now) => {
    began ||= now;
    const t = (now - began) / 1000;
    if (t >= size.bands * (FEED + SWEEP)) return finish();
    draw(t); asked = requestAnimationFrame(frame);
  };
  const print = () => {
    cancelAnimationFrame(asked);
    head.hidden = false; blank.hidden = false; measure();
    if (still.matches) return finish();
    roll.style.willChange = 'transform'; printing = true; began = 0; draw(0);
    asked = requestAnimationFrame(frame);
  };

  again.hidden = still.matches;
  again.addEventListener('click', print);
  tray.addEventListener('focusin', () => { if (printing) finish(); });
  let wide = innerWidth;
  addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; finish(); measure(); finish(); });
  root.still = (t) => { cancelAnimationFrame(asked); head.hidden = false; blank.hidden = false; measure(); draw(t); };

  head.hidden = false; measure(); blank.hidden = still.matches;
  if (!still.matches) draw(0);
  document.fonts.ready.then(print);
})();
