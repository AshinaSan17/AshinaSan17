'use strict';
(() => {
  const get = id => document.getElementById(id);
  const controls = document.querySelector('.controls');
  const slider = get('exposure');
  if (slider) {
    const frame = document.querySelector('.lake');
    const compare = get('compare');
    const reset = get('reset');
    const caption = get('caption');
    const normal = caption.textContent;
    caption.setAttribute('aria-live','polite');
    function show(original = false) {
      const amount = Number(slider.value) / 10;
      const text = (amount > 0 ? '+' : '') + amount.toFixed(1);
      get('level').value = text;
      slider.setAttribute('aria-valuetext', text);
      frame.style.filter = 'brightness(' + (original ? 1 : 2 ** (amount * .87)) + ')';
      compare.setAttribute('aria-pressed', String(original));
      compare.disabled = reset.disabled = amount === 0;
      const message = original ? 'Showing the original. Choose Original again to see your adjustment.' : normal;
      if (message !== caption.textContent) caption.textContent = message;
    }
    function unavailable() {
      frame.hidden = true;
      controls.hidden = true;
      document.querySelector('.fallback').hidden = false;
      get('caption').textContent = 'The drawing is unavailable. You can still read the design notes.';
    }
    frame.addEventListener('error', unavailable);
    slider.addEventListener('input', () => show());
    compare.addEventListener('click', () => show(compare.getAttribute('aria-pressed') !== 'true'));
    reset.addEventListener('click', () => { slider.value = '0'; show(); });
    controls.hidden = false;
    show();
    if (frame.complete && !frame.naturalWidth) unavailable();
    return;
  }

  const days = Array.from(document.querySelectorAll('[data-day]'));
  const face = document.querySelector('.timer');
  const history = [];
  let plan = {day:2, start:660, duration:60};
  let drag = null;
  const format = m => String(Math.floor(m/60)).padStart(2,'0') + ':' + String(m%60).padStart(2,'0');
  const position = m => [300 + 143 * Math.sin(m*Math.PI/360), 200 - 143 * Math.cos(m*Math.PI/360)];
  function paint() {
    const d = days[plan.day].getAttribute('aria-label');
    const end = plan.start + plan.duration;
    const a = position(plan.start), b = position(end);
    get('wn').textContent = d.toUpperCase();
    get('wnTime').textContent = format(plan.start) + ' – ' + format(end);
    const arc = 'M' + a.join(' ') + ' A143 143 0 0 1 ' + b.join(' ');
    get('arc').setAttribute('d', arc);
    get('grab').setAttribute('d', arc);
    for (const [node, [x,y]] of [['from',a], ['to',b]]) {
      get(node).setAttribute('cx',x);
      get(node).setAttribute('cy',y);
    }
    // Illustrative daylight follows the middle of the walk within the sample day.
    const t = ((plan.start + end)/2 - 360) * Math.PI/720;
    const x = -48 * Math.cos(t);
    get('sun').setAttribute('transform','translate(' + x + ' ' + (9 - 23*Math.sin(t)) + ')');
    get('glint').setAttribute('transform','translate(' + x + ' 0)');
    if (!drag) get('explain').textContent = 'Photo walk on ' + d + ' from ' + format(plan.start) + ' to ' + format(end) + '.';
    days.forEach((el,i) => el.setAttribute('aria-pressed', String(i === plan.day)));
    get('earlier').disabled = plan.start <= 360;
    get('later').disabled = end >= 1080;
    get('longer').disabled = plan.duration >= 180 || end >= 1080;
    get('undo').disabled = history.length === 0;
  }
  function revise(change) {
    if (drag) return;
    history.push(plan);
    plan = {...plan,...change};
    paint();
  }
  days.forEach((el,day) => el.addEventListener('click', () => {
    if (day !== plan.day) revise({day});
  }));
  get('earlier').addEventListener('click', () => revise({start:plan.start - 30}));
  get('later').addEventListener('click', () => revise({start:plan.start + 30}));
  get('longer').addEventListener('click', () => revise({duration:plan.duration + 30}));
  get('undo').addEventListener('click', () => {
    if (!drag && history.length) { plan = history.pop(); paint(); }
  });

  // A larger transparent stroke makes the narrow arc draggable. Buttons are equivalent.
  const handle = get('arc').cloneNode(false);
  handle.id = 'grab';
  face.appendChild(handle);
  function bearing(e) {
    const point = new DOMPoint(e.clientX,e.clientY).matrixTransform(face.getScreenCTM().inverse());
    return Math.atan2(point.x - 300, 200 - point.y) * 360/Math.PI;
  }
  handle.addEventListener('pointerdown', e => {
    if (drag || !e.isPrimary || e.button !== 0) return;
    handle.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, original:plan, last:bearing(e), minutes:0};
  });
  handle.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const now = bearing(e);
    drag.minutes += ((now - drag.last + 1080) % 720) - 360;
    drag.last = now;
    const desired = drag.original.start + Math.round(drag.minutes / 30) * 30;
    const start = Math.max(360, Math.min(1080 - plan.duration, desired));
    if (plan.start !== start) { plan = {...plan, start}; paint(); }
  });
  function finish(e) {
    if (!drag || drag.id !== e.pointerId) return;
    if (e.type !== 'pointerup') plan = drag.original;
    else if (plan.start !== drag.original.start) history.push(drag.original);
    drag = null;
    paint();
  }
  for (const event of ['pointerup','pointercancel','lostpointercapture']) handle.addEventListener(event,finish);
  controls.hidden = false;
  paint();
})();
