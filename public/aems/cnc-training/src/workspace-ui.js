/* Disclosure and focus presentation. No machining state is changed. */
(() => {
  const lab = document.getElementById('cnc-lab');
  let focused = false, normalScroll = 0;
  const restored = new Map();
  document.getElementById('training-exit-focus').addEventListener('click', () => document.getElementById('focus-toggle').click());
  function applyFocus() {
    const next = lab.classList.contains('focused');
    if (next === focused) return;
    if (next) normalScroll = window.scrollY;
    focused = next;
    document.body.classList.toggle('training-focus', focused);
    if (focused) {
      lab.querySelectorAll('.focus-collapse').forEach(d => { restored.set(d, d.open); d.open = false; });
    } else {
      restored.forEach((open, d) => { d.open = open; });
      restored.clear();
    }
    requestAnimationFrame(() => window.scrollTo({top: focused ? lab.offsetTop : normalScroll, behavior: 'instant'}));
  }
  new MutationObserver(applyFocus).observe(lab, {attributes: true, attributeFilter: ['class']});
  // A program-reference link opens its disclosure before the browser navigates.
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const target = document.getElementById(a.getAttribute('href').slice(1));
    for (let n = target?.parentElement; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true;
  });
})();

/* Contextual help opens from the ? icon only, with delayed pointer hover. */
(() => {
  const items = [];
  const hide = item => {
    clearTimeout(item.openTimer);
    clearTimeout(item.closeTimer);
    item.pinned = false;
    item.bubble.hidden = true;
    item.button.setAttribute('aria-expanded', 'false');
  };
  const position = item => {
    if (item.bubble.hidden) return;
    const r = item.button.getBoundingClientRect();
    const b = item.bubble.getBoundingClientRect();
    const x = Math.max(12, Math.min(r.right - b.width, innerWidth - b.width - 12));
    const below = r.bottom + 8;
    const y = below + b.height <= innerHeight - 12 ? below : Math.max(12, r.top - b.height - 8);
    item.bubble.style.left = x + 'px';
    item.bubble.style.top = y + 'px';
  };
  const show = item => {
    clearTimeout(item.openTimer);
    clearTimeout(item.closeTimer);
    items.forEach(other => { if (other !== item) hide(other); });
    item.bubble.hidden = false;
    item.button.setAttribute('aria-expanded', 'true');
    position(item);
  };
  document.querySelectorAll('.context-help').forEach(host => {
    const item = {host, button: host.querySelector('.help-trigger'), bubble: host.querySelector('.help-bubble'), pinned: false, openTimer: 0, closeTimer: 0};
    items.push(item);
    item.button.setAttribute('aria-describedby', item.bubble.id);
    const leave = () => {
      clearTimeout(item.openTimer);
      clearTimeout(item.closeTimer);
      item.closeTimer = setTimeout(() => {
        if (!item.pinned && document.activeElement !== item.button) hide(item);
      }, 160);
    };
    item.button.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch') return;
      clearTimeout(item.closeTimer);
      clearTimeout(item.openTimer);
      if (item.bubble.hidden) item.openTimer = setTimeout(() => show(item), 450);
    });
    item.button.addEventListener('pointerleave', leave);
    item.bubble.addEventListener('pointerenter', () => clearTimeout(item.closeTimer));
    item.bubble.addEventListener('pointerleave', leave);
    item.button.addEventListener('focus', () => show(item));
    item.button.addEventListener('blur', e => { if (!item.bubble.contains(e.relatedTarget)) hide(item); });
    item.button.addEventListener('click', () => {
      if (item.pinned) hide(item);
      else { show(item); item.pinned = true; }
    });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') items.forEach(hide); });
  document.addEventListener('pointerdown', e => items.forEach(item => { if (!item.host.contains(e.target)) hide(item); }));
  window.addEventListener('resize', () => items.forEach(position));
  document.addEventListener('scroll', () => items.forEach(position), true);
})();
