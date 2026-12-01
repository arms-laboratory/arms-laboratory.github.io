(() => {
  'use strict';
  const m = window.CNCTraining, ui = window.TrainingUI, $ = ui.$;
  const setup = ui.verifiedSetup();
  const query = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
  const savedCutPlan = ui.storageGet('cnc-cut-plan-v1', null);
  const candidateS = Number(query.get('s') || savedCutPlan?.s || 1800);
  const candidateF = Number(query.get('f') || savedCutPlan?.f || 180);
  const practiceS = Number.isFinite(candidateS) && candidateS > 0 ? Math.round(candidateS) : 1800;
  const practiceF = Number.isFinite(candidateF) && candidateF > 0 ? Number(candidateF.toFixed(3)) : 180;
  $('nc-handoff-values').textContent = 'S' + practiceS + ' · F' + practiceF;
  $('nc-handoff-detail').textContent = 'T01 practice plan: use S' + practiceS + ' M03 before cutting and F' + practiceF + ' on feed moves. The worked example shows its fixed S1800 F180 baseline.';
  const draft = ui.storageGet('cnc-nc-draft-v1', {});
  const stored = draft && typeof draft === 'object' ? draft : {};
  let mode = stored.mode === 'test' ? 'test' : 'practice';
  let lastResult = null;
  let conceptCorrect = 0, conceptGraded = false, programReviewed = false;
  const editor = $('nc-editor');
  const executionStatus = $('nc-execution-status');
  const activeLine = $('nc-active-line');
  let trackedLine = 0, trackedComplete = false;
  function positionHighlight() {
    if (!trackedLine) { activeLine.hidden = true; return; }
    const style = getComputedStyle(editor);
    const lineHeight = parseFloat(style.lineHeight);
    const top = editor.offsetTop + parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop) + (trackedLine - 1) * lineHeight - editor.scrollTop;
    activeLine.style.top = top + 'px';
    activeLine.style.height = lineHeight + 'px';
    activeLine.hidden = top + lineHeight < 0 || top > editor.clientHeight;
  }
  function trackExecution({ segment, index, result }) {
    const line = segment?.line || 0;
    const complete = !!line && index >= result.segments.length;
    if (line === trackedLine && complete === trackedComplete) return;
    trackedLine = line; trackedComplete = complete;
    if (!line) { executionStatus.textContent = 'Run Graphics to connect the editor to the path.'; positionHighlight(); return; }
    const raw = editor.value.split(/\r?\n/)[line - 1]?.trim() || '';
    executionStatus.textContent = `${complete ? 'Path complete · last motion' : 'Executing'} · line ${line}: ${raw}`;
    const lineHeight = parseFloat(getComputedStyle(editor).lineHeight);
    const target = (line - 1) * lineHeight;
    if (target < editor.scrollTop || target > editor.scrollTop + editor.clientHeight - lineHeight * 2) {
      editor.scrollTop = Math.max(0, target - editor.clientHeight / 3);
    }
    positionHighlight();
  }
  editor.addEventListener('scroll', positionHighlight);
  const player = ui.createPathPlayer({
    canvas: $('nc-canvas'), slider: $('nc-timeline'), playButton: $('nc-play'),
    stepButton: $('nc-step'), readout: $('nc-readout'), onStep: trackExecution
  });
  ui.bindViews(player, $('nc-views'));
  $('nc-speed').addEventListener('change', event => player.setSpeed(event.target.value));
  player.setResult({ segments: [], blocks: [], errors: [], warnings: [] });

  function progress(value, label) { $('lesson-progress').style.width = `${value}%`; $('progress-label').textContent = label; }
  function showFeedback(message, good = false) {
    const target = $('program-feedback'); target.textContent = message;
    target.className = `feedback ${good ? 'good' : 'bad'}`;
  }
  function save() { ui.storageSet('cnc-nc-draft-v1', { mode, program: editor.value }); }
  editor.value = typeof stored.program === 'string' ? stored.program.slice(0, 100000) : '';
  editor.addEventListener('input', () => {
    lastResult = null; programReviewed = false; save();
    player.setResult({ segments: [], blocks: [], errors: [], warnings: [] });
    if (mode === 'test') { $('program-feedback').textContent = 'Program changed. Run Graphics to update the assessment.'; $('program-feedback').className = 'feedback'; progress(50, 'Program changed. Run Graphics to review it.'); }
  });
  if (editor.value) progress(20, 'Draft restored. Run Graphics to inspect it.');

  const blocks = [
    ['G21 G17 G90 G40 G49 G80', 'Set metric units, XY plane, absolute coordinates, and cancel prior compensation or cycles.'],
    ['G54', 'Choose the measured part origin on the top X−/Y− stock corner.'],
    ['G91 G28 Z0.0  /  G90', 'Return Z to machine reference before the first tool change, then restore absolute mode.'],
    ['T01 M06', 'Load the end mill after the safe Z return.'],
    ['G00 X0.0 Y0.0', 'Move in XY at rapid while the tool is still clear of the work.'],
    ['G43 H01 Z10.0', 'Apply the matching length offset and approach above the stock top.'],
    ['S1800 M03  /  M08', 'Set spindle speed, start clockwise rotation, and turn coolant on for this lesson.'],
    ['G01 Z-2.0 F180', 'Feed into the stock to the programmed groove depth. G01 and F define cutting feed.'],
    ['G91 G28 Z0.0  /  G90', 'Return Z before changing tools, then restore absolute mode.']
  ];
  let activeBlock = 0;
  function renderBlock() {
    $('nc-block-demo').replaceChildren(...blocks.map(([code], index) => {
      const line = document.createElement('span'); line.className = `code-line${index === activeBlock ? ' active' : ''}`;
      line.textContent = String(index + 1).padStart(2, '0') + '  ' + code;
      return line;
    }));
    $('nc-block-explanation').textContent = blocks[activeBlock][1];
    $('nc-block-count').textContent = `Block ${activeBlock + 1} / ${blocks.length}`;
  }
  $('nc-prev-block').addEventListener('click', () => { activeBlock = (activeBlock - 1 + blocks.length) % blocks.length; renderBlock(); });
  $('nc-next-block').addEventListener('click', () => { activeBlock = (activeBlock + 1) % blocks.length; renderBlock(); });
  renderBlock();


  const exampleStages = {
    prepare: { title: 'Prepare the control and T01', detail: 'O1001 identifies the program. N10 resets units, plane, coordinate mode, compensation, and cycles. N20 selects the measured G54 origin. T01 and H01 must match; N70–N80 start the spindle and coolant before cutting.', check: 'The supplied setup starts at machine Z home. Verify G54 and H01 before approaching stock.' },
    mill: { title: 'Approach, plunge, and mill', detail: 'N90 positions in XY. N100–N110 lower at rapid while staying above the work. N120 changes to G01 and feeds to Z−2. N130–N160 follow the four sides of the rectangular cutter centerline; N170 feeds back above the surface.', check: 'Watch the Top view for the X10–70 / Y10–50 path and the Front view for the Z−2 depth.' },
    change: { title: 'Make the second tool change safely', detail: 'N180 rapidly retracts to Z+20. N190–N200 stop coolant and spindle. N210 returns Z to machine reference before N230 changes to T02. N220 restores G90 after the incremental G28 block.', check: 'Confirm Z clearance and that absolute positioning is restored before the next operation.' },
    drill: { title: 'Apply H02 and drill at X40 Y30', detail: 'N240–N250 restart spindle and coolant. N260 applies H02, then N270 positions over the hole. N280 uses G99 G81: rapid to R+3, feed to Z−6, and retract to the R plane. N290 cancels the cycle with G80.', check: 'Compare the physical drill tip, hole location, R plane, and depth with the drawing.' },
    complete: { title: 'Leave the machine in a clear state', detail: 'N300 retracts to Z+20. N310 and N320 stop coolant and spindle. N330 ends the program with M30.', check: 'Check that the drill cycle was canceled and the tool is clear before the end.' }
  };
  function exampleStageForLine(line) {
    if (line.startsWith('O')) return 'prepare';
    const number = Number(line.match(/^N(\d+)/)?.[1]);
    if (number <= 80) return 'prepare';
    if (number <= 170) return 'mill';
    if (number <= 230) return 'change';
    if (number <= 290) return 'drill';
    return 'complete';
  }
  const exampleLines = m.sampleProgram.split('\n');
  function showExampleStage(stage) {
    $('example-stage-list').querySelectorAll('[data-stage]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.stage === stage)));
    const code = $('full-example-program');
    code.replaceChildren(...exampleLines.map(line => {
      const row = document.createElement('span');
      row.className = 'code-line' + (exampleStageForLine(line) === stage ? ' active' : '');
      row.textContent = line;
      return row;
    }));
    const first = code.querySelector('.active');
    if (first) code.scrollTop = first.offsetTop - 24;
    const selected = exampleStages[stage];
    $('example-stage-detail').innerHTML = '<h4>' + selected.title + '</h4><p>' + selected.detail + '</p><p><strong>Inspect:</strong> ' + selected.check + '</p>';
  }
  $('example-stage-list').addEventListener('click', event => {
    const button = event.target.closest('[data-stage]');
    if (button) showExampleStage(button.dataset.stage);
  });
  showExampleStage('prepare');

  let motionTimer = 0;
  function animateMotion(kind) {
    const track = $('nc-motion-track');
    clearTimeout(motionTimer); track.classList.remove('run', 'rapid-run');
    void track.offsetWidth;
    track.classList.add(kind === 'rapid' ? 'rapid-run' : 'run');
    $('nc-motion-label').textContent = kind === 'rapid' ? 'G00 · clear rapid travel' : 'G01 · engaged feed';
    motionTimer = setTimeout(() => track.classList.remove('run', 'rapid-run'), 1800);
    progress(15, 'Explore the lessons, then write a program.');
  }
  $('nc-rapid-demo').addEventListener('click', () => animateMotion('rapid'));
  $('nc-feed-demo').addEventListener('click', () => animateMotion('feed'));


  const programParts = {
    prepare: { code: 'O2001 (PART PROGRAM)\nN10 G21 G17 G90 G40 G49 G80\nN20 G54\nN25 G91 G28 Z0.0\nN26 G90\nN30 T01 M06\nN40 G00 X15.0 Y15.0\nN50 G43 H01 Z20.0\nN60 S1800 M03\nN70 M08', explanation: 'Prepare: identify the job, clear old modal states, select the measured work origin, return Z to machine reference before a tool change, change to the correct tool, apply its length, and start the spindle and coolant.' },
    cut: { code: 'N80 G00 Z5.0\nN90 G01 Z-2.0 F120\nN100 G01 X65.0 F180\nN110 Y45.0\nN120 X15.0\nN130 Y15.0', explanation: 'Cut: approach above the stock, feed down to depth, then follow the dimensioned tool-centerline path. G01 stays active for the later X/Y blocks.' },
    finish: { code: 'N140 G00 Z20.0\nN150 M09\nN160 M05\nN170 G91 G28 Z0.0\nN180 G90\nN190 M30', explanation: 'Finish: retract clear of the workholding, turn coolant and spindle off, return Z, restore absolute mode, and end the program. The full test adds a second tool and drilling cycle before completion.' }
  };
  function showProgramPart(part) {
    $('program-part-buttons').querySelectorAll('[data-part]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.part === part)));
    $('program-part-code').textContent = programParts[part].code;
    $('program-part-explanation').textContent = programParts[part].explanation;
  }
  $('program-part-buttons').addEventListener('click', event => {
    const button = event.target.closest('[data-part]');
    if (button) showProgramPart(button.dataset.part);
  });
  showProgramPart('prepare');
  $('run-modal').addEventListener('click', () => {
    const absolute = $('modal-mode').value === 'G90';
    $('modal-marker').style.left = absolute ? '50%' : '75%';
    $('modal-result').textContent = absolute ? 'G90 X20.0 ends at work X20.0: the number names the destination.' : 'G91 X20.0 adds 20 mm to the current X10.0, ending at work X30.0.';
  });

  let arcFrame = 0;
  function playArc(clockwise) {
    cancelAnimationFrame(arcFrame);
    const path = $(clockwise ? 'arc-cw-path' : 'arc-ccw-path');
    const cutter = $('arc-tool');
    const length = path.getTotalLength();
    const code = clockwise ? 'G02' : 'G03';
    $('arc-code').textContent = 'G17 G90\nG00 X20.0 Y30.0\n' + code + ' X60.0 Y30.0 I20.0 J0.0 F180';
    $('arc-explanation').textContent = 'Start X20 Y30. I+20 J0 puts the center at X40 Y30. ' + code +
      (clockwise ? ' follows the upper semicircle clockwise.' : ' follows the lower semicircle counterclockwise.');
    function place(t) {
      const point = path.getPointAtLength(length * t);
      cutter.setAttribute('cx', String(point.x));
      cutter.setAttribute('cy', String(point.y));
    }
    place(0);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { place(1); return; }
    const start = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - start) / 1800);
      place(t);
      if (t < 1) arcFrame = requestAnimationFrame(frame);
    }
    arcFrame = requestAnimationFrame(frame);
    progress(25, 'Circular interpolation explored. Try arc practice in the studio.');
  }
  $('arc-play-cw').addEventListener('click', () => playArc(true));
  $('arc-play-ccw').addEventListener('click', () => playArc(false));
  function checkArcBlock(source, expectedG) {
    if (!source.trim()) return 'Write a block to check it.';
    const words = [...source.toUpperCase().replace(/\([^)]*\)/g, '').matchAll(/([A-Z])\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))/g)];
    const values = new Map(words.map(([, letter, value]) => [letter, Number(value)]));
    if (!words.length || !values.has('G')) return 'Start with G02 or G03.';
    if (values.get('G') !== expectedG) return expectedG === 2 ? 'Use G02 for the upper clockwise half.' : 'Use G03 for the lower counterclockwise half.';
    for (const [letter, target] of [['X', 60], ['Y', 30], ['I', 20], ['J', 0]]) {
      if (!values.has(letter)) return 'Add ' + letter + ': the endpoint is X60 Y30 and I/J are measured from the start.';
      if (Math.abs(values.get(letter) - target) > 0.001) return letter + ' needs revision. Start X20 Y30, end X60 Y30, center X40 Y30.';
    }
    return 'Correct. The center is X40 Y30, 20 mm to the right of the start.';
  }
  function reviewArcWriting() {
    const cw = checkArcBlock($('arc-write-cw').value, 2);
    const ccw = checkArcBlock($('arc-write-ccw').value, 3);
    const complete = cw.startsWith('Correct') && ccw.startsWith('Correct');
    $('arc-write-feedback').textContent = 'Upper: ' + cw + '\nLower: ' + ccw;
    $('arc-write-feedback').className = 'feedback ' + (complete ? 'good' : '');
  }
  ['arc-write-cw', 'arc-write-ccw'].forEach(id => $(id).addEventListener('input', reviewArcWriting));
  const arcPracticeProgram = m.sampleProgram
    .replace('N90 G00 X10.0 Y10.0', 'N90 G00 X20.0 Y30.0')
    .replace('N130 X70.0\nN140 Y50.0\nN150 X10.0\nN160 Y10.0',
      'N130 G02 X60.0 Y30.0 I20.0 J0.0\nN140 G02 X20.0 Y30.0 I-20.0 J0.0');
  $('load-arc-example').addEventListener('click', () => {
    mode = 'practice'; editor.value = arcPracticeProgram; lastResult = null; programReviewed = false; save();
    player.setResult({ segments: [], blocks: [], errors: [], warnings: [] });
    showFeedback('Arc practice loaded. Run Graphics, then step through both semicircles. This is a separate practice shape, not the test answer.', true);
    progress(35, 'Arc practice loaded. Explore its 3D path.');
  });

  $('load-example').addEventListener('click', () => {
    mode = 'practice'; editor.value = m.sampleProgram; lastResult = null; programReviewed = false; save();
    player.setResult({ segments: [], blocks: [], errors: [], warnings: [] });
    showFeedback('Worked example loaded. It cuts a different groove from the test drawing. Run Graphics and step through its path.', true);
    progress(35, 'Worked example loaded. Try the 3D path.');
  });
  $('start-test').addEventListener('click', () => {
    mode = 'test';
    editor.value = 'O2001 (NC PROGRAM TEST)\nN10 G21 G17 G90 G40 G49 G80\nN20 G54\n(T01 MILLING PLAN: S' + practiceS + ' F' + practiceF + ')\n(WRITE THE TWO-TOOL PROGRAM BELOW)\n';
    save(); lastResult = null; programReviewed = false; player.setResult({ segments: [], blocks: [], errors: [], warnings: [] });
    showFeedback('Test draft started. Use the test drawing above. Run Graphics to inspect the path and see the assessment.', true);
    progress(50, 'Test draft started. Build the complete program.'); editor.focus();
  });

  function parseCurrent() {
    const result = m.parseProgram(editor.value, setup);
    lastResult = result; player.setResult(result);
    return result;
  }
  $('check-program').addEventListener('click', () => {
    if (!editor.value.trim()) { showFeedback('Write or load a program first.'); return; }
    const result = parseCurrent();
    const errors = result.errors.map(item => `Line ${item.line}: ${item.message}`);
    const warnings = result.warnings.map(item => `Line ${item.line}: ${item.message}`);
    const summary = `${result.blocks.length} blocks · ${result.segments.length} moves · ${errors.length} error(s) · ${warnings.length} warning(s).`;
    showFeedback([summary, ...errors.slice(0, 5), ...warnings.slice(0, 5)].join('\n'), errors.length === 0 && warnings.length === 0);
    $('nc-sim-note').textContent = warnings.length ? 'Graphics can preview a path with warnings. Review the first warning and stop before any predicted contact.' : 'Use the timeline to inspect each move. Graphics checks motion, while the final test also compares it with the target drawing.';
    if (mode === 'test') { programReviewed = true; renderAssessment(); }
    else progress(70, 'Graphics loaded. Inspect the practice path.');
  });

  function nextProgramFix(result, scored) {
    if (result.errors.length) return 'Start at line ' + result.errors[0].line + ': ' + result.errors[0].message;
    const flagged = result.segments.find(segment => segment.collision || segment.airCut || segment.overcut);
    if (flagged) return 'Inspect line ' + flagged.line + ' first: the simulated move is flagged as unsafe or outside the intended cut.';
    if (result.warnings.length) return 'Start at line ' + result.warnings[0].line + ': ' + result.warnings[0].message;
    if (!scored.checks[0][1]) return 'Start at the preparation blocks: confirm G21, G90, G54, both tools, and matching H01/H02 offsets.';
    if (!scored.checks[2][1]) {
      const cuts = result.segments.filter(segment => segment.tool === 1 && segment.cut && !segment.rapid);
      const near = (a, b) => Math.abs(a - b) <= 0.1;
      const wrong = cuts.find(segment => {
        const a = { x: segment.start.x - m.stockCorner.x, y: segment.start.y - m.stockCorner.y, z: segment.start.z - m.stockCorner.z };
        const b = { x: segment.end.x - m.stockCorner.x, y: segment.end.y - m.stockCorner.y, z: segment.end.z - m.stockCorner.z };
        const plunge = near(a.x, b.x) && near(a.y, b.y) && [15, 65].some(x => near(a.x, x)) && [15, 45].some(y => near(a.y, y)) && near(b.z, -2);
        const horizontal = near(a.y, b.y) && [15, 45].some(y => near(a.y, y)) && [a.x, b.x].every(x => x >= 14.9 && x <= 65.1);
        const vertical = near(a.x, b.x) && [15, 65].some(x => near(a.x, x)) && [a.y, b.y].every(y => y >= 14.9 && y <= 45.1);
        return !plunge && !(near(a.z, -2) && near(b.z, -2) && (horizontal || vertical));
      });
      const line = wrong?.line || cuts.at(-1)?.line;
      return (line ? 'Inspect T01 near line ' + line + ': ' : 'Build the T01 path: ') + 'the required centerline is X15–65, Y15–45 at Z−2, including all four sides.';
    }
    if (!scored.checks[3][1]) {
      const drill = result.segments.find(segment => segment.tool === 2 && segment.kind === 'drill-feed');
      const line = drill?.line || result.blocks.find(block => /G0?81/i.test(block.text))?.line;
      return (line ? 'Inspect drilling near line ' + line + ': ' : 'Add the drilling cycle: ') + 'use X40 Y30, R+3, Z−6, and cancel G81 with G80.';
    }
    if (!scored.checks[1][1]) return 'Inspect the first cutting move: start the spindle and coolant, set a positive feed, and end with M30.';
    return 'The programmed path matches this teaching test.';
  }
  function renderAssessment() {
    const result = lastResult || parseCurrent();
    const scored = window.CNCProgramAssessment.scoreProgram(result, editor.value);
    const details = scored.checks.map(([label, pass, weight]) => `${pass ? '✓' : 'Review'} ${label}: ${pass ? weight : 0}/${weight}`);
    const conceptPoints = conceptGraded ? Math.round(conceptCorrect * 10 / 7) : 0;
    const total = scored.points + conceptPoints;
    const pass = conceptGraded && conceptCorrect >= 5 && scored.passing && total >= 80;
    const heading = conceptGraded ? (pass ? 'PASS' : 'NEEDS REVISION') + ` · ${total}/100` : `PROGRAM REVIEW · ${scored.points}/90 · concept questions pending`;
    showFeedback(`${heading}.\n${details.join('\n')}\n${result.errors.slice(0, 3).map(e => `Line ${e.line}: ${e.message}`).join('\n')}\n${result.warnings.slice(0, 3).map(w => `Line ${w.line}: ${w.message}`).join('\n')}\n${!scored.passing ? nextProgramFix(result, scored) : conceptGraded && conceptCorrect < 5 ? 'Review the concept questions; at least five of seven must be correct.' : 'The programmed path matches this teaching test.'}`, pass);
    if (conceptGraded) {
      ui.storageSet('cnc-nc-result-v1', { score: total, pass, date: new Date().toISOString() });
      progress(100, pass ? 'Program test passed.' : 'Review the program and run Graphics again.');
    } else progress(90, 'Program reviewed. Complete the concept questions to finish.');
  }
  const answers = { q1: 'b', q2: 'a', q3: 'c', q4: 'a', q5: 'b', q6: 'b', q7: 'c' };
  const explanations = { q1: 'G54 places the part origin in machine coordinates.', q2: 'T02 uses its matching H02 length offset.', q3: 'G80 cancels the active drilling cycle before later motion.', q4: 'Preparation selects tools, offsets, and the work coordinate system.', q5: 'G91 is incremental: X10.0 plus X20.0 ends at X30.0.', q6: 'I/J offsets are measured from the start, so X20 plus I20 gives center X40.', q7: 'G03 is counterclockwise circular interpolation in G17.' };
  function updateConceptQuiz() {
    const keys = Object.keys(answers);
    const responses = keys.map(key => document.querySelector('input[name="nc-' + key + '"]:checked')?.value);
    const answered = responses.filter(Boolean).length;
    if (answered < keys.length) {
      conceptGraded = false;
      $('nc-quiz-score').textContent = answered + '/7 answered';
      $('nc-quiz-feedback').textContent = '';
      if (programReviewed) renderAssessment();
      return;
    }
    conceptCorrect = keys.filter((key, index) => responses[index] === answers[key]).length;
    conceptGraded = true;
    $('nc-quiz-score').textContent = conceptCorrect + '/7 correct';
    $('nc-quiz-feedback').textContent = keys.map((key, index) => key.toUpperCase() + ' ' + (responses[index] === answers[key] ? '✓' : 'Review') + ' · ' + explanations[key]).join('\n');
    $('nc-quiz-feedback').className = 'feedback ' + (conceptCorrect === 7 ? 'good' : 'bad');
    if (programReviewed) renderAssessment();
    else progress(85, 'Concept questions complete. Run Graphics on the test program.');
  }
  document.querySelectorAll('input[name^="nc-q"]').forEach(input => input.addEventListener('change', updateConceptQuiz));
})();
