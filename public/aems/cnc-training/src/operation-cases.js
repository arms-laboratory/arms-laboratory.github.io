(() => {
  'use strict';
  const m = window.CNCTraining, ui = window.TrainingUI, $ = ui.$;
  const descriptions = {
    correct: 'Verified setup and sample program. Predict the groove, drill cycle, and clearances before playing.',
    g54: 'Only G54 X changes. The program text stays the same, but every work-coordinate X target moves relative to the stock.',
    h02: 'Only H02 changes. The commanded Z values stay the same, but the physical drill tip reaches a different height.',
    rapid: 'One approach block changes from G00 Z5.0 to G00 Z−1.0. Predict the first contact before playback.'
  };
  const outcomes = {
    correct: 'The programmed groove and center hole are predicted with the measured offsets. Inspect the entire path before a simulated first cycle.',
    g54: 'The X path shifts +5 mm. The simulator flags an overcut because the tool moves relative to the intended drawing; stop and recheck G54.',
    h02: 'H02 is 20 mm too short in this case. The simulated drill tip is lower than intended, and the path can contact stock or workholding.',
    rapid: 'The G00 descent enters uncut stock. The player pauses before predicted contact; correct the approach Z before running.'
  };

  const caseFacts = {
    correct: { change: 'Measured G54 and both tool lengths; safe Z5 approach', watch: 'Groove and hole at the intended locations', view: 'top' },
    g54: { change: 'G54 X: measured value + 5 mm', watch: 'The entire cut and hole shift 5 mm in X', view: 'top' },
    h02: { change: 'H02: 50 mm entered for a 70 mm drill', watch: 'At G81, the physical drill tip sits 20 mm lower', view: 'front' },
    rapid: { change: 'N110: G00 Z−1 instead of G00 Z+5', watch: 'The rapid descends below the stock top', view: 'front' }
  };
  function topPanel(label, shifted, baseline) {
    const color = baseline || !shifted ? '#0f806e' : '#bb5747';
    const delta = shifted ? 10 : 0;
    return '<g><text x="18" y="18" class="case-svg-title">' + label + '</text>' +
      '<rect x="20" y="30" width="160" height="120" fill="#ead8bd" stroke="#9b7b55"/>' +
      '<text x="26" y="145" class="case-svg-small">80 × 60 stock · top view</text>' +
      (shifted ? '<path d="M40 110 V50 H160 V110 H40" fill="none" stroke="#0f806e" stroke-width="3" stroke-dasharray="5 4"/><circle cx="100" cy="90" r="5" fill="none" stroke="#0f806e" stroke-width="2" stroke-dasharray="3 2"/>' : '') +
      '<path d="M' + (40 + delta) + ' 110 V50 H' + (160 + delta) + ' V110 H' + (40 + delta) + '" fill="none" stroke="' + color + '" stroke-width="4"/>' +
      '<circle cx="' + (100 + delta) + '" cy="90" r="6" fill="white" stroke="' + color + '" stroke-width="3"/>' +
      (shifted ? '<path d="M100 22 H110" stroke="#bb5747" stroke-width="2" marker-end="url(#caseArrow)"/><text x="112" y="26" class="case-svg-small">+5 mm X</text>' : '') +
      '</g>';
  }
  function sidePanel(label, tip, danger) {
    const color = danger ? '#bb5747' : '#0f806e';
    return '<g><text x="18" y="18" class="case-svg-title">' + label + '</text>' +
      '<rect x="20" y="90" width="160" height="50" fill="#ead8bd" stroke="#9b7b55"/>' +
      '<rect x="20" y="140" width="160" height="42" fill="#9baeb3" stroke="#557582"/>' +
      '<path d="M20 90 H180" stroke="#0f806e" stroke-width="2" stroke-dasharray="5 3"/>' +
      '<text x="23" y="87" class="case-svg-small">stock top Z0</text><text x="23" y="177" class="case-svg-small">vise</text>' +
      '<path d="M100 34 V' + tip + '" fill="none" stroke="' + color + '" stroke-width="7"/>' +
      '<path d="M95 ' + tip + ' L100 ' + (tip + 7) + ' L105 ' + tip + '" fill="' + color + '"/>' +
      (danger ? '<circle cx="100" cy="' + (tip + 3) + '" r="13" fill="none" stroke="#bb5747" stroke-width="2"/>' : '') +
      '</g>';
  }
  function caseGraphic(name) {
    const top = name === 'correct' || name === 'g54';
    const expected = top ? topPanel('Expected path', false, true) : sidePanel('Expected tip', name === 'h02' ? 75 : 65, false);
    const selected = top ? topPanel('Selected case', name === 'g54', false) : sidePanel('Selected case', name === 'h02' ? 175 : 95, true);
    const note = name === 'g54' ? 'Dashed green = expected; red = shifted path and hole.' :
      name === 'h02' ? 'The R3 target puts the physical tip 20 mm lower, into the vise if reached; playback stops at first stock contact.' :
      name === 'rapid' ? 'Z−1 puts the rapid tip below the stock top before feed begins.' :
      'The measured setup follows the expected feature positions.';
    return '<svg viewBox="0 0 440 205" role="img" aria-label="' + note + '" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><marker id="caseArrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 L5 2.5 L0 5" fill="none" stroke="#bb5747"/></marker></defs>' +
      '<rect x="1" y="1" width="438" height="203" rx="8" fill="#f8faf9" stroke="#d8e2e5"/>' +
      '<g transform="translate(0,0)">' + expected + '</g><g transform="translate(220,0)">' + selected + '</g>' +
      '<path d="M220 12 V194" stroke="#d8e2e5" stroke-width="2"/></svg><p>' + note + '</p>';
  }
  const source = m.sampleProgram;
  const scenarios = {
    correct: () => m.parseProgram(source, ui.verifiedSetup()),
    g54: () => m.parseProgram(source, ui.verifiedSetup({ offset: { ...m.stockCorner, x: m.stockCorner.x + 5 } })),
    h02: () => m.parseProgram(source, ui.verifiedSetup({ lengths: { 1: m.tools[1].actualLength, 2: m.tools[2].actualLength - 20 } })),
    rapid: () => m.parseProgram(source.replace('N110 G00 Z5.0', 'N110 G00 Z-1.0'), ui.verifiedSetup())
  };
  const player = ui.createPathPlayer({
    canvas: $('cut-canvas'), slider: $('cut-timeline'), playButton: $('cut-play'), stepButton: $('cut-step'),
    readout: $('cut-readout'), onStep: ({ segment, result }) => {
      const target = $('cut-checkpoint');
      if (!segment) { target.textContent = ''; return; }
      const warning = result.warnings.find(item => item.line === segment.line);
      const block = result.blocks.find(item => item.line === segment.line);
      const label = block?.text.match(/^N\d+/)?.[0] || 'source line ' + segment.line;
      if (segment.collision) target.textContent = `Predicted contact at ${label}: ${segment.collision.target}. The player stops before contact.`;
      else if (warning) target.textContent = `Inspect ${label}: ${warning.message}`;
      else if (segment.kind === 'drill-feed') target.textContent = 'G81 drill feed: compare the tool tip with the programmed Z depth.';
      else if (segment.cut) target.textContent = 'Engaged cutting: the 3D view shows progressive material removal along this feed path.';
      else target.textContent = segment.rapid ? 'Rapid move: inspect stock and vise clearance along the whole segment.' : 'Feed move: inspect whether the cutter is engaged.';
    }
  });
  ui.bindViews(player, $('cut-views'));
  $('cut-speed').addEventListener('change', event => player.setSpeed(event.target.value));
  let active = 'correct';
  function setScenario(name) {
    active = name;
    $('scenario-list').querySelectorAll('[data-scenario]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.scenario === name)));
    $('scenario-description').textContent = descriptions[name];
    $('case-change').textContent = caseFacts[name].change;
    $('case-watch').textContent = caseFacts[name].watch;
    $('case-graphic').innerHTML = caseGraphic(name);
    $('scenario-outcome').textContent = '';
    player.setResult(scenarios[name]());
    $('cut-views').querySelector('[data-view="' + caseFacts[name].view + '"]').click();
  }
  $('scenario-list').addEventListener('click', event => {
    const button = event.target.closest('[data-scenario]');
    if (button) setScenario(button.dataset.scenario);
  });
  $('reveal-scenario').addEventListener('click', () => {
    $('scenario-outcome').textContent = outcomes[active];
    $('scenario-outcome').className = `feedback ${active === 'correct' ? 'good' : 'bad'}`;
  });
  $('case-jump').addEventListener('click', () => {
    const segments = player.result.segments;
    const index = segments.findIndex(segment => active === 'correct' || active === 'g54' ? segment.cut : Boolean(segment.collision));
    if (index < 0) return;
    const segment = segments[index];
    const fraction = segment.collision ? Math.max(0, segment.collision.fraction - 0.03) : 0.5;
    $('cut-views').querySelector('[data-view="' + caseFacts[active].view + '"]').click();
    player.seek(index + fraction);
  });
  setScenario('correct');


})();
