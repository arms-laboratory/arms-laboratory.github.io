(() => {
  const preview = document.getElementById('cnc-preview');
  const button = document.getElementById('cnc-preview-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false, visible = true;
  function update() {
    const svg = preview.contentDocument?.documentElement;
    if (!svg || svg.tagName.toLowerCase() !== 'svg') return;
    const stopped = paused || motion.matches || document.hidden || !visible;
    svg.querySelectorAll('*').forEach(el => { if (el.style) el.style.animationPlayState = stopped ? 'paused' : 'running'; });
    if (stopped) svg.pauseAnimations(); else svg.unpauseAnimations();
    button.disabled = motion.matches;
    button.textContent = motion.matches ? 'Reduced motion · still preview' : paused ? 'Play preview' : 'Pause preview';
    button.setAttribute('aria-pressed', String(!paused && !motion.matches));
  }
  button.addEventListener('click', () => { paused = !paused; update(); });
  preview.addEventListener('load', update);
  motion.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; update(); }).observe(preview);
  update();
})();
