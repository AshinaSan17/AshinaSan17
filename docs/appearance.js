'use strict';
(() => {
  const page = document.documentElement;
  const palette = {obsidian:'#101010', titanium:'#222322', porcelain:'#F3F0EA'};
  const key = 'selected-work-colour';
  function choose(look) {
    if (!Object.hasOwn(palette, look)) look = 'obsidian';
    page.dataset.look = look;
    document.querySelector('meta[name="theme-color"]').content = palette[look];
  }
  // The choice lasts only for the current tab. Private browsing can disable storage.
  function restore(){
    try { choose(sessionStorage.getItem(key)); } catch { choose('obsidian'); }
  }
  restore();
  document.addEventListener('DOMContentLoaded', () => {
    const menu = document.querySelector('#look');
    menu.value = page.dataset.look;
    menu.parentElement.hidden = false;
    menu.addEventListener('change', () => {
      choose(menu.value);
      try { sessionStorage.setItem(key, menu.value); } catch {}
    });
    window.addEventListener('pageshow', e => {
      if (e.persisted) { restore(); menu.value = page.dataset.look; }
    });
  });
})();
