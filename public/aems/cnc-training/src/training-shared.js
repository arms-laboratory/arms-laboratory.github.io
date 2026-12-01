/* Shared, dependency-free helpers for the two standalone training pages. */
(() => {
  'use strict';
  const model = window.CNCTraining;
  const $ = id => document.getElementById(id);
  const near = (a, b, tolerance = 0.1) => Math.abs(a - b) <= tolerance;

  function verifiedSetup(changes = {}) {
    return {
      powerOn: true, estopReleased: true, axesHomed: { x: true, y: true, z: true },
      clamped: true, doorClosed: true, probeMounted: false,
      toolsLoaded: { 1: true, 2: true, 3: true },
      measurements: { stock: true, 1: true, 2: true },
      offset: { ...model.stockCorner }, lengths: { 1: model.tools[1].actualLength, 2: model.tools[2].actualLength },
      position: { x: 65, y: 45, z: 200 }, activeTool: null, decimalMode: 'standard', ...changes
    };
  }

  function storageGet(key, fallback = null) {
    try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value); }
    catch { return fallback; }
  }
  function storageSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Private mode may disable storage. */ }
  }

  function createPathPlayer({ canvas, slider, playButton, stepButton, readout, onStep }) {
    const view = model.createWorkspace3D(canvas);
    let result = { segments: [], blocks: [], errors: [], warnings: [] }, progress = 0, playing = false, frame = 0, last = 0, speed = 1, blockMessage = null;
    const baseState = {
      clamped: true, toolsLoaded: { 1: true, 2: true, 3: true }, activeTool: null,
      position: { x: 65, y: 45, z: 200 }, completedSegments: 0,
      currentSegment: null, currentFraction: 0, phase: 'idle', inspection: null, collision: null
    };
    const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
    function stop() { playing = false; cancelAnimationFrame(frame); if (playButton) playButton.textContent = 'Play simulation'; }
    function render() {
      const segments = result.segments || [];
      const index = Math.min(Math.floor(progress), segments.length);
      const segment = segments[Math.min(index, segments.length - 1)] || null;
      const fraction = segment && index < segments.length ? progress - index : 1;
      const position = segment ? lerp(segment.start, segment.end, fraction) : baseState.position;
      const state = {
        ...baseState, position, activeTool: segment?.tool || null,
        completedSegments: index, currentSegment: index < segments.length ? segment : null,
        currentFraction: fraction, phase: playing ? 'running' : 'hold',
        collision: segment?.collision && fraction >= segment.collision.fraction ? segment.collision : null
      };
      view.render({ state, graphics: result, machine: model.machine, stock: model.stock, vise: model.vise, tools: model.tools });
      if (slider) { slider.max = String(Math.max(1, segments.length * 100)); slider.value = String(Math.round(progress * 100)); }
      const block = result.blocks?.find(item => item.line === segment?.line);
      if (readout) readout.textContent = blockMessage || (segment
        ? `Move ${Math.min(index + 1, segments.length)} of ${segments.length} · line ${segment.line}: ${block?.text || (segment.rapid ? 'rapid' : 'feed')} · T0${segment.tool || '?'} · X${position.x.toFixed(1)} Y${position.y.toFixed(1)} Z${position.z.toFixed(1)}`
        : 'Load a program or scenario to preview its motion.');
      onStep?.({ index, segment, fraction, position, result });
    }
    function seek(value) { stop(); blockMessage = null; progress = Math.max(0, Math.min(result.segments.length, value)); render(); }
    function tick(time) {
      if (!playing) return;
      const elapsed = Math.min(80, time - (last || time)); last = time;
      const segments = result.segments;
      const current = segments[Math.min(Math.floor(progress), segments.length - 1)];
      const duration = current?.kind === 'arc-feed' ? 35 : 950;
      const next = Math.min(segments.length, progress + elapsed / duration * speed);
      let collisionIndex = -1, collision = null;
      for (let i = Math.floor(progress); i <= Math.min(Math.floor(next), segments.length - 1); i++) {
        const hit = segments[i]?.collision;
        const stopAt = i + Math.max(0, (hit?.fraction ?? 0) - 0.02);
        if (hit && stopAt >= progress && stopAt <= next) { collisionIndex = i; collision = hit; progress = stopAt; break; }
      }
      if (!collision) progress = next;
      else {
        stop();
        blockMessage = `Paused before predicted ${collision.target}. Inspect line ${segments[collisionIndex].line}.`;
      }
      if (progress >= segments.length) stop();
      render();
      if (playing) frame = requestAnimationFrame(tick);
    }
    if (playButton) playButton.addEventListener('click', () => {
      if (playing) { stop(); render(); return; }
      if (!result.segments.length) return;
      if (progress >= result.segments.length) progress = 0;
      playing = true; last = 0; playButton.textContent = 'Pause simulation'; frame = requestAnimationFrame(tick);
    });
    if (stepButton) stepButton.addEventListener('click', () => seek(Math.min(result.segments.length, Math.floor(progress) + 1)));
    if (slider) slider.addEventListener('input', () => seek(Number(slider.value) / 100));
    document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); render(); } });
    return {
      setResult(next) { stop(); blockMessage = null; result = next; progress = 0; render(); },
      seek, stop, render,
      setView(name) { view.setView(name); render(); },
      setSpeed(value) { speed = Number(value) || 1; },
      get progress() { return progress; },
      get result() { return result; }
    };
  }

  function bindViews(player, container) {
    container?.addEventListener('click', event => {
      const button = event.target.closest('[data-view]');
      if (!button) return;
      container.querySelectorAll('[data-view]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      player.setView(button.dataset.view);
    });
  }

  window.TrainingUI = Object.freeze({ $, near, verifiedSetup, storageGet, storageSet, createPathPlayer, bindViews });
})();
