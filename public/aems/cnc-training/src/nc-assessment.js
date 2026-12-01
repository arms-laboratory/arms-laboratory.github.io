/* Outcome-based grading for the first NC program test drawing. */
(() => {
  'use strict';
  const m = window.CNCTraining;
  const near = (a, b, tolerance = 0.1) => Math.abs(a - b) <= tolerance;
  const work = p => ({ x: p.x - m.stockCorner.x, y: p.y - m.stockCorner.y, z: p.z - m.stockCorner.z });
  const at = (p, x, y, z) => { const q = work(p); return near(q.x, x) && near(q.y, y) && near(q.z, z); };
  const corners = [[15, 15], [65, 15], [65, 45], [15, 45]];
  const onCorner = p => corners.some(([x, y]) => near(p.x, x) && near(p.y, y));

  function grooveMatches(segments) {
    const edges = [
      { axis: 'x', fixed: 15, from: 15, to: 65 },
      { axis: 'y', fixed: 65, from: 15, to: 45 },
      { axis: 'x', fixed: 45, from: 15, to: 65 },
      { axis: 'y', fixed: 15, from: 15, to: 45 }
    ];
    const ranges = edges.map(() => []);
    let plunge = false, extra = false;
    for (const segment of segments.filter(item => item.tool === 1 && !item.rapid && item.cut)) {
      const a = work(segment.start), b = work(segment.end);
      if (near(a.x, b.x) && near(a.y, b.y) && onCorner(a) && near(Math.min(a.z, b.z), -2) && Math.max(a.z, b.z) >= -0.1) {
        if (a.z > b.z) plunge = true;
        continue;
      }
      if (!near(a.z, -2) || !near(b.z, -2)) { extra = true; continue; }
      let matched = false;
      edges.forEach((edge, index) => {
        const fixedAxis = edge.axis === 'x' ? 'y' : 'x';
        if (!near(a[fixedAxis], edge.fixed) || !near(b[fixedAxis], edge.fixed)) return;
        const low = Math.min(a[edge.axis], b[edge.axis]), high = Math.max(a[edge.axis], b[edge.axis]);
        if (low < edge.from - .1 || high > edge.to + .1 || high - low < .01) return;
        ranges[index].push([low, high]); matched = true;
      });
      if (!matched) extra = true;
    }
    const covered = ranges.every((list, index) => {
      list.sort((a, b) => a[0] - b[0]);
      let reach = edges[index].from;
      for (const [low, high] of list) {
        if (low > reach + .1) return false;
        reach = Math.max(reach, high);
      }
      return reach >= edges[index].to - .1;
    });
    return covered && plunge && !extra;
  }

  function scoreProgram(result, source) {
    const code = source.toUpperCase().replace(/\([^)]*\)/g, '').replace(/;[^\n]*/g, '');
    const critical = result.errors.length > 0 || result.segments.some(s => s.collision || s.airCut || s.overcut) ||
      result.warnings.some(w => /collision|travel.limit|air cut|overcut|no stock removal/i.test(w.message));
    const groove = grooveMatches(result.segments);
    const drills = result.segments.filter(s => s.tool === 2 && s.kind === 'drill-feed');
    const drill = drills.length === 1 && at(drills[0].start, 40, 30, 3) && at(drills[0].end, 40, 30, -6);
    const cycleCanceled = /G0?81[\s\S]*G0?80/.test(code);
    const prep = /G0?21/.test(code) && /G0?90/.test(code) && /G0?54/.test(code) &&
      result.segments.some(s => s.tool === 1) && result.segments.some(s => s.tool === 2) &&
      result.blocks.some(b => b.tool === 1 && b.h === 1) && result.blocks.some(b => b.tool === 2 && b.h === 2);
    const cuts = result.segments.filter(s => s.cut && !s.rapid);
    const cutting = cuts.length > 0 && cuts.every(s => s.spindle && s.coolant && s.feed > 0) && /M30\b/.test(code) && result.blocks.some(b => /\bM30\b/.test(b.text.toUpperCase()));
    const checks = [
      ['Preparation and tool offsets', prep && !result.errors.length, 20],
      ['Safe path and cutting state', !critical && cutting, 15],
      ['Target groove centerline and depth', groove, 30],
      ['Target hole, G81, and G80', drill && cycleCanceled, 25]
    ];
    return {
      checks, points: checks.reduce((sum, [, pass, weight]) => sum + (pass ? weight : 0), 0),
      safe: !critical, passing: !critical && prep && cutting && groove && drill && cycleCanceled
    };
  }
  window.CNCProgramAssessment = Object.freeze({ grooveMatches, scoreProgram });
})();
