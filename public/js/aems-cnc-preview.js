(() => {
  const preview = document.getElementById('cnc-preview');
  const button = document.getElementById('cnc-preview-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false, visible = true;
  function update() {
    const stopped = paused || motion.matches || document.hidden || !visible;
    const source = stopped ? preview.dataset.poster : preview.dataset.animation;
    if (preview.getAttribute('src') !== source) preview.src = source;
    preview.dataset.playing = String(!stopped);
    button.disabled = motion.matches;
    button.textContent = motion.matches ? 'Reduced motion · still preview' : paused ? 'Play preview' : 'Pause preview';
    button.setAttribute('aria-pressed', String(!paused && !motion.matches));
  }
  button.addEventListener('click', () => { paused = !paused; update(); });
  motion.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; update(); }).observe(preview);
  update();
})();
