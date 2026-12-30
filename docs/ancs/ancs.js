'use strict';
(() => {
  const get = id => document.getElementById(id);
  const input = get('exposure'), dial = document.querySelector('.dial'), scale = get('scale');
  const picture = document.querySelector('.lake'), caption = get('caption'), usual = caption.textContent;
  const compare = get('compare'), reset = get('reset'), level = get('level');
  const RADIUS = 300, CENTRE = [314, 240], STEP = 2.2;      // degrees for each tenth of a stop
  const PULL = RADIUS * STEP * Math.PI / 180;               // the scale follows the finger one to one
  const LIMIT = Number(input.max);

  // Draw one mark for every value the control can take. No mark is only decoration.
  const NS = 'http://www.w3.org/2000/svg';
  const labels = [];
  const marks = {fine:'', half:'', whole:''};
  const at = (r, deg) => {
    const a = (180 - deg) * Math.PI / 180;
    return (CENTRE[0] + r * Math.cos(a)).toFixed(2) + ' ' + (CENTRE[1] + r * Math.sin(a)).toFixed(2);
  };
  for (let v = -LIMIT; v <= LIMIT; v++) {
    const kind = v % 10 === 0 ? 'whole' : v % 5 === 0 ? 'half' : 'fine';
    marks[kind] += 'M' + at(RADIUS - 6, v * STEP) + 'L' + at(RADIUS - {whole:30, half:23, fine:16}[kind], v * STEP);
    if (kind === 'fine') continue;
    const text = document.createElementNS(NS, 'text');
    const [x, y] = at(RADIUS - 50, v * STEP).split(' ');
    text.setAttribute('x', x);
    text.setAttribute('y', Number(y) + 4.5);
    text.textContent = v ? sign(v) : '0';
    labels.push([v, text]);
    scale.appendChild(text);
  }
  for (const kind in marks) scale.querySelector('.' + kind).setAttribute('d', marks[kind]);
  function sign(v) { return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + (Math.abs(v) / 10).toFixed(1); }

  // One stop doubles or halves the light in the shadows. White stays white, so the sky never clips.
  // One gain is used for all three channels, so a colour keeps its hue.
  let canvas, source, target, pen, waiting = 0, reading = false;
  function prepare() {
    if (canvas !== undefined || reading || !picture.complete || !picture.naturalWidth) return;
    reading = true;                                         // Safari can hand over an empty picture until it is decoded
    picture.decode().then(read).catch(() => {}).then(() => {
      reading = false;
      if (canvas !== undefined) show(compare.getAttribute('aria-pressed') === 'true');
    });
  }
  function read() {
    const width = Math.min(picture.naturalWidth, Math.round(picture.clientWidth * Math.min(devicePixelRatio, 2)));
    const node = document.createElement('canvas');
    node.width = width;
    node.height = Math.round(width * picture.naturalHeight / picture.naturalWidth);
    node.className = 'off';
    node.setAttribute('aria-hidden', 'true');
    const brush = node.getContext('2d', {willReadFrequently:true});
    brush.drawImage(picture, 0, 0, node.width, node.height);
    let pixels;
    try { pixels = brush.getImageData(0, 0, node.width, node.height); }
    catch { canvas = null; return; }                        // a page opened from disk cannot read pixels
    if (!pixels.data[3]) return;                            // still empty: the next move tries again
    [canvas, pen, source, target] = [node, brush, pixels, brush.createImageData(node.width, node.height)];
    picture.after(node);
  }
  function develop(stops) {
    const k = 2 ** stops, gain = new Float32Array(256);
    for (let i = 1; i < 256; i++) {
      const light = (i / 255) ** 2.2;
      gain[i] = (k / (1 + (k - 1) * light)) ** (1 / 2.2);
    }
    const from = source.data, to = target.data;
    for (let i = 0; i < from.length; i += 4) {
      const r = from[i], g = from[i + 1], b = from[i + 2], m = gain[r > g ? (r > b ? r : b) : (g > b ? g : b)];
      to[i] = r * m; to[i + 1] = g * m; to[i + 2] = b * m; to[i + 3] = 255;
    }
    pen.putImageData(target, 0, 0);
  }

  let shown = 0;
  function turn(value, settle) {
    scale.classList.toggle('settle', settle);
    scale.style.transform = 'rotate(' + (value * STEP) + 'deg)';
  }
  function show(original = false, settle = true) {
    const value = Number(input.value), text = sign(value);
    level.value = value ? text : '0';
    input.setAttribute('aria-valuetext', (value ? text : '0') + ' EV');
    const room = dial.clientHeight / 2 - 12;                // labels stay clear of the reading and the edges
    for (const [v, node] of labels) {
      const turned = Math.abs(v - value) * STEP * Math.PI / 180;
      node.style.opacity = turned < .11 || turned > .66 || (RADIUS - 50) * Math.sin(turned) > room ? 0 : 1;
    }
    if (settle) turn(value, true);
    prepare();
    if (canvas) {
      if (value !== shown) {
        cancelAnimationFrame(waiting);
        waiting = requestAnimationFrame(() => { develop(value / 10); shown = value; });
      }
      canvas.classList.toggle('off', original);
    } else if (canvas === null) {
      picture.style.filter = original ? '' : 'brightness(' + 2 ** (value * .045) + ')';
    }
    compare.setAttribute('aria-pressed', String(original));
    compare.disabled = reset.disabled = value === 0;
    const message = original ? 'This is the original. Choose Original again to return to your version.' : usual;
    if (message !== caption.textContent) caption.textContent = message;
  }
  const limit = v => Math.max(-LIMIT, Math.min(LIMIT, v));

  // Pull the scale, or tap a mark to bring it to the needle.
  let hold = null;
  dial.addEventListener('pointerdown', e => {
    if (hold || !e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    dial.setPointerCapture(e.pointerId);
    hold = {id:e.pointerId, y:e.clientY, from:Number(input.value), moved:false};
    dial.dataset.pulled = '';                               // the outline is for the keyboard only
    input.focus({preventScroll:true});
  });
  dial.addEventListener('pointermove', e => {
    if (!hold || hold.id !== e.pointerId) return;
    const travel = hold.y - e.clientY;
    if (!hold.moved && Math.abs(travel) < 4) return;
    hold.moved = true;
    const wanted = hold.from + travel / PULL, value = limit(wanted);
    turn(value + (wanted - value) * .18, false);            // a little give at each end
    if (Math.round(value) !== Number(input.value)) { input.value = Math.round(value); show(false, false); }
  });
  function release(e) {
    if (!hold || hold.id !== e.pointerId) return;
    if (e.type === 'pointercancel') input.value = hold.from;
    else if (!hold.moved) {
      const box = dial.getBoundingClientRect();
      input.value = limit(hold.from + Math.round((e.clientY - box.top - box.height / 2) / PULL));
    }
    hold = null;
    show();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) dial.addEventListener(type, release);

  for (const type of ['keydown', 'blur']) input.addEventListener(type, () => { delete dial.dataset.pulled; });
  input.addEventListener('input', () => show());
  compare.addEventListener('click', () => show(compare.getAttribute('aria-pressed') !== 'true'));
  reset.addEventListener('click', () => { input.value = 0; show(); });
  function missing() {
    picture.hidden = true;
    document.querySelector('.side').hidden = true;
    document.querySelector('.fallback').hidden = false;
    caption.textContent = 'The picture is unavailable. You can still read about the design below.';
  }
  picture.addEventListener('load', () => show());
  picture.addEventListener('error', missing);
  document.querySelector('.side').hidden = false;
  input.value = 0;
  show();
  if (picture.complete && !picture.naturalWidth) missing();
})();
