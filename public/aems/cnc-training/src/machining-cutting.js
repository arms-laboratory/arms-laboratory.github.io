(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let direction = 'down';
  let playing = false;
  let frame = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  const cx = 220, cy = 160, radius = 90;
  const fzValue = () => Number($('demo-fz').value);
  const engagement = () => Number($('demo-ae').value);
  const entryAngle = () => Math.asin(1 - 2 * engagement());
  const exitAngle = Math.PI / 2;
  const magnification = 80;
  const radialGap = angle => {
    const nominal = fzValue() * magnification * Math.cos(angle);
    const sine = Math.sin(angle);
    const stockLimit = sine < 1e-8 ? Infinity : radius * (1 / sine - 1);
    // The magnified band is limited by the finished surface at exit.
    return Math.max(0, Math.min(nominal, stockLimit));
  };
  const inner = angle => ({ x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) });
  const outer = angle => {
    const distance = radius + radialGap(angle);
    return { x: cx + distance * Math.cos(angle), y: cy + distance * Math.sin(angle) };
  };
  const point = p => p.x.toFixed(2) + ' ' + p.y.toFixed(2);
  const arcPoints = (fn, reverse = false) => Array.from({ length: 41 }, (_, i) => {
    const fraction = (reverse ? 40 - i : i) / 40;
    return fn(entryAngle() + fraction * (exitAngle - entryAngle()));
  });
  const wedge = () => 'M ' + arcPoints(outer).map(point).join(' L ') + ' L ' + arcPoints(inner, true).map(point).join(' L ') + ' Z';
  const angleAt = progress => entryAngle() + (exitAngle - entryAngle()) * (direction === 'down' ? progress : 1 - progress);
  const thicknessAt = progress => {
    const ideal = fzValue() * Math.cos(angleAt(progress));
    return ideal < 1e-10 ? 0 : ideal;
  };
  function draw() {
    const progress = Number($('demo-position').value) / 100;
    const fz = fzValue();
    const angle = angleAt(progress);
    const phi = 90 - angle * 180 / Math.PI;
    const h = thicknessAt(progress);
    const edge = inner(angle), outside = outer(angle);
    const entry = inner(entryAngle());
    const stockTop = cy + radius * (1 - 2 * engagement());
    const stockPath = 'M40 250 H220 A90 90 0 0 0 ' + point(entry) + ' H525 V320 H40 Z';
    $('demo-stock-shape').setAttribute('d', stockPath);
    $('demo-stock-hatch').setAttribute('d', stockPath);
    $('demo-removed').setAttribute('y', stockTop.toFixed(2));
    $('demo-removed').setAttribute('height', (250 - stockTop).toFixed(2));
    $('demo-chip-front').setAttribute('d', wedge());
    $('demo-tooth').setAttribute('cx', edge.x.toFixed(2));
    $('demo-tooth').setAttribute('cy', edge.y.toFixed(2));
    $('demo-radius').setAttribute('x1', cx); $('demo-radius').setAttribute('y1', cy);
    $('demo-radius').setAttribute('x2', edge.x.toFixed(2)); $('demo-radius').setAttribute('y2', edge.y.toFixed(2));
    $('demo-thickness').setAttribute('x1', edge.x.toFixed(2)); $('demo-thickness').setAttribute('y1', edge.y.toFixed(2));
    $('demo-thickness').setAttribute('x2', outside.x.toFixed(2)); $('demo-thickness').setAttribute('y2', outside.y.toFixed(2));
    $('demo-thickness').style.opacity = radialGap(angle) < 1 ? '0' : '1';
    $('demo-entry').setAttribute('x', Math.min(500, entry.x + 20).toFixed(2));
    $('demo-entry').setAttribute('y', (entry.y - 7).toFixed(2));
    const x = 60 + 385 * progress, y = 270 - 150 * (h / 0.12);
    $('chart-marker').setAttribute('cx', x.toFixed(2)); $('chart-marker').setAttribute('cy', y.toFixed(2));
    $('chart-guide').setAttribute('d', 'M ' + x.toFixed(2) + ' 270 V ' + y.toFixed(2));
    const curve = Array.from({ length: 101 }, (_, i) => {
      const p = i / 100;
      return (i ? ' L ' : 'M ') + (60 + 385 * p).toFixed(2) + ' ' + (270 - 150 * thicknessAt(p) / 0.12).toFixed(2);
    }).join('');
    $('chip-curve').setAttribute('d', curve);
    $('chart-max').textContent = 'Peak h ≈ ' + (fz * Math.cos(entryAngle())).toFixed(3) + ' mm';
    $('demo-fz-value').textContent = fz.toFixed(3) + ' mm/tooth';
    $('demo-fz-readout').textContent = fz.toFixed(3) + ' mm/tooth';
    $('demo-ae-value').textContent = Math.round(engagement() * 100) + '% of D';
    $('demo-h').textContent = (h > 0 && h < 0.001 ? h.toFixed(4) : h.toFixed(3)) + ' mm';
    $('demo-feed').textContent = Math.round(fz * 1800 * 2) + ' mm/min';
    $('demo-angle').textContent = Math.round(phi) + '°';
    $('demo-position-value').textContent = (progress === 0 ? 'Entry' : progress === 1 ? 'Exit' : 'In cut') + ' · ' + Math.round(progress * 100) + '%';
    $('tooth-svg').setAttribute('aria-label', direction === 'down' ? 'Down milling: a radial orange chip layer tapers from thick at entry to zero at exit' : 'Up milling: a radial orange chip layer grows from zero at entry to thick at exit');
    $('demo-entry').textContent = direction === 'down' ? 'entry · thick' : 'exit · thick';
    $('demo-exit').textContent = direction === 'down' ? 'exit · zero' : 'entry · zero';
    $('demo-explanation').innerHTML = direction === 'down'
      ? 'Down milling: the edge enters at the thick end and exits at zero. Narrower a<sub>e</sub> lowers the maximum chip thickness in this example.'
      : 'Up milling: the edge enters at zero and exits at the thick end. Narrower a<sub>e</sub> lowers the maximum chip thickness in this example.';
    $('cut-progress').style.width = '45%';
    $('cut-progress-label').textContent = 'Explore the tooth pass, then take the final quiz.';
  }
  function stop() {
    playing = false; cancelAnimationFrame(frame); $('demo-play').textContent = 'Play tooth pass';
  }
  function tick() {
    if (!playing) return;
    const next = Math.min(100, Number($('demo-position').value) + 0.7);
    $('demo-position').value = String(next); draw();
    if (next >= 100) stop(); else frame = requestAnimationFrame(tick);
  }
  $('demo-play').addEventListener('click', () => {
    if (playing) { stop(); return; }
    if (Number($('demo-position').value) >= 100) $('demo-position').value = '0';
    playing = true; $('demo-play').textContent = 'Pause tooth pass'; frame = requestAnimationFrame(tick);
  });
  $('demo-position').addEventListener('input', () => { stop(); draw(); });
  $('demo-fz').addEventListener('input', draw);
  $('demo-ae').addEventListener('input', draw);
  for (const mode of ['down', 'up']) $('demo-' + mode).addEventListener('click', () => {
    stop(); direction = mode; $('demo-position').value = '0';
    $('demo-down').setAttribute('aria-pressed', String(mode === 'down'));
    $('demo-up').setAttribute('aria-pressed', String(mode === 'up'));
    draw();
  });
  draw();

  const math = window.CuttingMath;
  const defaults = { 'calc-d': 6, 'calc-n': 1800, 'calc-z': 2, 'calc-vf': 180, 'calc-ap': 2, 'calc-ae': 6, 'calc-kc': 800, 'calc-eta': 0.8, 'calc-target-fz': 0.05 };
  function readCalculation() {
    return math.calculate({ diameter: $('calc-d').value, rpm: $('calc-n').value, teeth: $('calc-z').value,
      feed: $('calc-vf').value, axialDepth: $('calc-ap').value, radialWidth: $('calc-ae').value,
      specificForce: $('calc-kc').value, efficiency: $('calc-eta').value });
  }
  function updateFeedPerTooth() {
    const rpm = Number($('calc-n').value);
    const teeth = Number($('calc-z').value);
    const feed = Number($('calc-vf').value);
    const valid = Number.isFinite(rpm) && rpm > 0 && Number.isInteger(teeth) && teeth > 0 && Number.isFinite(feed) && feed > 0 &&
      [$('calc-n').value, $('calc-z').value, $('calc-vf').value].every(value => value.trim() !== '');
    $('cut-fz-output').textContent = valid ? (feed / (rpm * teeth)).toFixed(4) + ' mm/tooth' : 'Enter RPM, teeth, and table feed';
  }
  ['calc-n', 'calc-z', 'calc-vf'].forEach(id => $(id).addEventListener('input', updateFeedPerTooth));
  updateFeedPerTooth();
  function updateBackFeed() {
    const feed = math.tableFeedFromTooth({ rpm: $('calc-n').value, teeth: $('calc-z').value,
      feedPerTooth: $('calc-target-fz').value });
    $('calc-back-feed').textContent = feed === null ? 'Enter positive fz, RPM, and whole teeth' : feed.toFixed(2) + ' mm/min';
    $('apply-back-feed').disabled = feed === null;
    return feed;
  }
  ['calc-n', 'calc-z', 'calc-target-fz'].forEach(id => $(id).addEventListener('input', updateBackFeed));
  $('apply-back-feed').addEventListener('click', () => {
    const feed = updateBackFeed();
    if (feed === null) return;
    $('calc-vf').value = String(feed);
    updateFeedPerTooth();
    showCalculation();
  });
  updateBackFeed();
  function updateHandoff(result) {
    const display = $('cut-handoff-values');
    const detail = $('cut-handoff-detail');
    const link = $('cut-handoff-link');
    if (!result) {
      display.textContent = 'Enter a valid cutting plan';
      detail.textContent = 'Check the calculator inputs above.';
      link.href = '#cutting-math';
      return;
    }
    const s = Math.round(Number($('calc-n').value));
    const f = Number($('calc-vf').value);
    const feed = Number(f.toFixed(3));
    display.textContent = 'S' + s + ' · F' + feed;
    detail.textContent = 'Ø' + $('calc-d').value + ' mm · ' + $('calc-z').value + ' effective teeth · ap ' + $('calc-ap').value + ' mm · ae ' + $('calc-ae').value + ' mm';
    link.href = './nc-program.html?s=' + encodeURIComponent(s) + '&f=' + encodeURIComponent(feed);
    try { localStorage.setItem('cnc-cut-plan-v1', JSON.stringify({ s, f: feed, diameter: Number($('calc-d').value), teeth: Number($('calc-z').value), ap: Number($('calc-ap').value), ae: Number($('calc-ae').value) })); } catch (_) { /* Local-file storage may be unavailable. */ }
  }
  function showCalculation() {
    const result = readCalculation();
    const target = $('calculation-result');
    if (!result || !Number.isInteger(Number($('calc-z').value))) {
      target.textContent = 'Enter positive values, a whole number of effective teeth, radial width no greater than the tool diameter, and efficiency from 0 to 1.';
      target.className = 'feedback bad'; updateHandoff(null); return;
    }
    updateHandoff(result);
    target.textContent = 'vc = ' + result.cuttingSpeed.toFixed(2) + ' m/min\n' +
      'fz = ' + result.feedPerTooth.toFixed(4) + ' mm/tooth\n' +
      'Q = ' + result.removalRate.toFixed(3) + ' cm³/min\n' +
      'Pc ≈ ' + result.cuttingPower.toFixed(4) + ' kW\n' +
      'Estimated input power ≈ ' + result.estimatedInputPower.toFixed(4) + ' kW';
    target.className = 'feedback good';
  }
  $('calculate-cut').addEventListener('click', showCalculation);
  Object.keys(defaults).filter(id => id !== 'calc-target-fz').forEach(id => $(id).addEventListener('input', showCalculation));
  $('reset-cut-calculator').addEventListener('click', () => {
    Object.entries(defaults).forEach(([id, value]) => { $(id).value = value; }); updateFeedPerTooth(); updateBackFeed(); showCalculation();
  });
  showCalculation();
  function readPlan() {
    return math.plan({ diameter: $('plan-d').value, targetSpeed: $('plan-vc').value,
      teeth: $('plan-z').value, targetFeedPerTooth: $('plan-fz').value });
  }
  function showPlan() {
    const result = readPlan();
    const target = $('plan-result');
    if (!result || !Number.isFinite(result.feed) || result.rpm < 0.5) {
      $('plan-rpm').textContent = '—';
      $('plan-feed').textContent = '—';
      $('apply-plan').disabled = true;
      target.textContent = 'Enter a positive diameter, target cutting speed, feed per tooth, and a whole number of effective teeth.';
      target.className = 'feedback bad';
      return null;
    }
    $('plan-rpm').textContent = result.rpm.toFixed(0) + ' RPM';
    $('plan-feed').textContent = result.feed.toFixed(1) + ' mm/min';
    $('apply-plan').disabled = false;
    target.textContent = 'n = 1000 × vc ÷ (π × D); vf = fz × n × z. Choose available machine settings, then check the actual vc and fz.';
    target.className = 'feedback good';
    return result;
  }
  $('plan-cut').addEventListener('click', showPlan);
  ['plan-d', 'plan-vc', 'plan-z', 'plan-fz'].forEach(id => $(id).addEventListener('input', showPlan));
  $('apply-plan').addEventListener('click', () => {
    const result = showPlan();
    if (!result) return;
    const rpm = Math.round(result.rpm);
    const feed = math.tableFeedFromTooth({ rpm, teeth: $('plan-z').value, feedPerTooth: $('plan-fz').value });
    if (rpm <= 0 || feed === null) return;
    $('calc-d').value = $('plan-d').value;
    $('calc-n').value = String(rpm);
    $('calc-z').value = $('plan-z').value;
    $('calc-vf').value = String(Number(feed.toFixed(3)));
    $('calc-target-fz').value = $('plan-fz').value;
    updateFeedPerTooth(); updateBackFeed(); showCalculation();
    $('plan-result').textContent += '\nApplied rounded S and the resulting F to the cutting estimates above.';
  });
  showPlan();

  const answers = { 1: 'b', 2: 'a', 3: 'b', 4: 'b', 5: 'b', 6: 'c', 7: 'a', 8: 'a', 9: 'c' };
  const reasons = {
    1: 'The edge shears an uncut layer, and the material flows up the tool face as a chip.',
    2: 'In up milling, chip thickness starts near zero and increases through the cut.',
    3: 'Radial engagement ae is the engaged width seen in the top view; ap is axial depth.',
    4: 'Excess stickout reduces tool-system stiffness and can increase vibration or deflection.',
    5: 'At this 90° entry, h reaches approximately fz at the thick end of the cut.',
    6: 'In down milling, cutting force can pull a backlash-prone feed drive into the cut. Confirm backlash control and secure workholding before choosing the direction.',
    7: 'At fixed RPM and tooth count, doubling fz doubles table feed vf.',
    8: 'Changing radial engagement changes the chip-thickness pattern and load, so the planned conditions need review.',
    9: 'Start with tool and material guidance, then check engagement, rigidity, machine limits, and a verified trial cut.'
  };
  const numeric = {
    10: [33.9292, 0.2, 'vc = π × 6 × 1800 ÷ 1000 ≈ 33.93 m/min.'],
    11: [0.05, 0.001, 'fz = 180 ÷ (1800 × 2) = 0.05 mm/tooth.'],
    12: [180, 1, 'vf = 0.05 × 1800 × 2 = 180 mm/min.'],
    13: [0.0288, 0.0005, 'Pc = 2 × 6 × 180 × 800 ÷ 60,000,000 = 0.0288 kW.'],
    14: [0.036, 0.0005, 'Estimated input power = 0.0288 ÷ 0.8 = 0.036 kW.']
  };
  function updateQuizResult() {
    const keys = Object.keys(answers);
    const responses = keys.map(key => document.querySelector('input[name="cut-q' + key + '"]:checked')?.value);
    const numbers = Object.keys(numeric).map(key => document.querySelector('input[name="cut-q' + key + '"]').value);
    if (responses.some(value => !value) || numbers.some(value => value.trim() === '')) {
      const answered = responses.filter(Boolean).length + numbers.filter(value => value.trim() !== '').length;
      $('cut-quiz-score').textContent = answered + '/14 answered';
      $('cut-quiz-feedback').textContent = '';
      return;
    }
    const conceptCorrect = keys.filter((key, index) => responses[index] === answers[key]).length;
    const numericCorrect = Object.keys(numeric).filter((key, index) =>
      Math.abs(Number(numbers[index]) - numeric[key][0]) <= numeric[key][1]).length;
    const correct = conceptCorrect + numericCorrect;
    const pass = correct >= 12;
    $('cut-quiz-score').textContent = correct + '/14 · ' + (pass ? 'Passed' : 'Review');
    const conceptFeedback = keys.map((key, index) => 'Q' + key + ' ' + (responses[index] === answers[key] ? '✓' : 'Review') + ' · ' + reasons[key]);
    const numericFeedback = Object.keys(numeric).map((key, index) => 'Q' + key + ' ' + (Math.abs(Number(numbers[index]) - numeric[key][0]) <= numeric[key][1] ? '✓' : 'Review') + ' · ' + numeric[key][2]);
    $('cut-quiz-feedback').textContent = (pass ? 'PASS' : 'NEEDS REVISION') + ' · ' + correct + '/14 correct.' +
      '\n' + [...conceptFeedback, ...numericFeedback].join('\n');
    $('cut-quiz-feedback').className = 'feedback ' + (pass ? 'good' : 'bad');
    try { localStorage.setItem('cnc-cut-result-v1', JSON.stringify({ correct, pass, date: new Date().toISOString() })); } catch (_) { /* Storage may be unavailable for local files. */ }
    $('cut-progress').style.width = '100%';
    $('cut-progress-label').textContent = pass ? 'Cutting quiz passed.' : 'Attempt recorded. Review the lessons and retry.';
  }
  document.querySelectorAll('input[name^="cut-q"]').forEach(input => {
    input.addEventListener('change', updateQuizResult);
    if (input.type === 'number') input.addEventListener('input', updateQuizResult);
  });
  $('reset-cut-quiz').addEventListener('click', () => {
    document.querySelectorAll('input[name^="cut-q"]').forEach(input => {
      if (input.type === 'radio') input.checked = false;
      else input.value = '';
    });
    $('cut-quiz-feedback').textContent = '';
    $('cut-quiz-score').textContent = '0/14 answered';
  });
})();
