'use strict';
/* One picture holds a whole day. The hand rests at the visitor's own time and follows the pointer or the ruler. */
(() => {
  const sky = document.querySelector('.sky');
  if (!sky) return;
  const get = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const RISE = 5, SET = 19;
  const views = [
    {root:sky.querySelector('.wide'), ground:430, lift:330, sun:55},
    {root:sky.querySelector('.tall'), ground:690, lift:520, sun:84}
  ].map(v => ({...v, ring:v.root.querySelector('.ring'), hand:v.root.querySelector('.hand'), foot:v.root.querySelector('.foot'), bead:v.root.querySelector('.bead'), lit:[...v.root.querySelectorAll('.lit')]}));
  const stops = [...document.querySelectorAll('.stop')];
  const ruler = get('ruler');
  const names = [[4.5,'Night'],[5.5,'Blue hour'],[8,'First light'],[15.5,'Daylight'],[17.5,'Golden hour'],[19.2,'Last light'],[24,'Night']];
  const local = () => { const d = new Date(); return d.getHours()*60 + d.getMinutes(); };
  const clock = m => String(Math.floor(m/60)).padStart(2,'0') + ':' + String(Math.floor(m%60)).padStart(2,'0');
  const light = m => names.find(([end]) => m/60 < end)[1];

  let shown = calm.matches ? local() : 0, target = local(), visiting = false, frame = 0, last = 0, rest = 0;
  function paint() {
    const h = shown/60, x = shown, up = h > RISE && h < SET;
    for (const v of views) {
      const y = v.ground - v.lift*Math.sin(Math.PI*(h-RISE)/(SET-RISE));
      const top = up ? Math.min(v.ground, y + v.sun) : v.ground - v.sun*1.4;
      v.ring.setAttribute('cx', x); v.ring.setAttribute('cy', up ? y : -400);
      v.hand.setAttribute('d', 'M' + x + ' ' + top + 'V' + v.ground);
      v.foot.setAttribute('d', 'M' + x + ' ' + v.ground + 'v22');
      v.bead.setAttribute('cx', x); v.bead.setAttribute('cy', v.ground);
    }
    const m = Math.round(shown) % 1440, near = m < 540 ? 0 : m < 900 ? 1 : 2;
    stops.forEach((el,i) => el.classList.toggle('on', i === near));
    for (const v of views) v.lit.forEach((el,i) => el.classList.toggle('on', i === near));
    // On the way home the words already tell the real time. Only the hand travels.
    const say = visiting ? m : target;
    get('time').textContent = clock(say);
    get('light').textContent = visiting ? light(say) : 'Your time. ' + light(say) + '.';
  }
  function step(now) {
    const dt = Math.min(400, last ? now - last : 16); last = now;
    shown += (target - shown) * (1 - Math.exp(-dt/(visiting ? 70 : 240)));
    if (Math.abs(target - shown) < .5) shown = target;
    paint();
    frame = shown === target ? 0 : requestAnimationFrame(step);
  }
  function go(m, guest) {
    visiting = guest; target = Math.max(0, Math.min(1439, m));
    ruler.value = String(Math.round(target)); ruler.setAttribute('aria-valuetext', clock(target) + ', ' + light(target));
    if (calm.matches) { shown = target; paint(); return; }
    if (!frame) { last = 0; frame = requestAnimationFrame(step); }
  }
  const home = () => { clearTimeout(rest); go(local(), false); };

  sky.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    const box = sky.getBoundingClientRect();
    clearTimeout(rest); go((e.clientX - box.left)/box.width*1440, true);
  });
  sky.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !e.buttons) home(); });
  ruler.addEventListener('input', () => { clearTimeout(rest); go(Number(ruler.value), true); });
  ruler.addEventListener('change', () => { clearTimeout(rest); rest = setTimeout(home, 6000); });
  ruler.addEventListener('blur', home);
  // Pointing at a project moves the day to its mountain.
  stops.forEach((el,i) => {
    const at = [440, 720, 1000][i];
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { clearTimeout(rest); go(at, true); } });
    el.addEventListener('pointerleave', home);
    el.addEventListener('focus', () => { clearTimeout(rest); go(at, true); });
    el.addEventListener('blur', home);
  });
  setInterval(() => { if (!visiting) go(local(), false); }, 20000);
  sky.querySelector('.scrub').hidden = false;
  go(local(), false); paint();
})();
