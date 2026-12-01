document.querySelectorAll('.aems-header').forEach(header => {
  const button = header.querySelector('.aems-menu');
  if (!button) return;
  function close() { header.dataset.menuOpen = 'false'; button.setAttribute('aria-expanded', 'false'); }
  button.addEventListener('click', () => {
    const open = header.dataset.menuOpen !== 'true';
    header.dataset.menuOpen = String(open); button.setAttribute('aria-expanded', String(open));
  });
  header.addEventListener('keydown', event => { if (event.key === 'Escape' && header.dataset.menuOpen === 'true') { close(); button.focus(); } });
  header.querySelectorAll('nav a').forEach(link => link.addEventListener('click', close));
});
