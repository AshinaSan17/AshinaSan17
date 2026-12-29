'use strict';
(() => {
  const demo = document.querySelector('#comparison');
  const buttons = demo.querySelectorAll('[data-role]');
  const views = demo.querySelectorAll('[data-view]');
  const motion = demo.querySelector('#motion');
  const observation = demo.querySelector('#observation');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function play(enabled) {
    demo.dataset.playing = String(enabled);
    motion.textContent = enabled ? 'Pause' : 'Play';
    motion.setAttribute('aria-label', motion.textContent + ' both cursors');
  }

  function choose(selected) {
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button === selected)));
    views.forEach(view => {
      view.hidden = view.dataset.view !== selected.dataset.role;
    });
    observation.textContent = selected.textContent + ' cursor. Cloud area relative to the arrow in each version.';
  }

  buttons.forEach(button => button.addEventListener('click', () => choose(button)));
  motion.addEventListener('click', () => play(demo.dataset.playing !== 'true'));
  reduce.addEventListener('change', () => play(!reduce.matches));
  play(!reduce.matches);
  demo.querySelector('.switches').hidden = false;
})();
