import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const definitions = ["training-core.bundle", "app.bundle"].map(
  (name) =>
    readFileSync(
      new URL(`../public/aems/cnc-training/src/${name}.js`, import.meta.url),
      "utf8",
    )
      .replaceAll("\r\n", "\n")
      .match(/const Fanuc = \(\(\) => \{[\s\S]*?\n\}\)\(\);/)?.[0],
);
assert.ok(definitions[0], "Bundled CNC model exists");
assert.equal(
  definitions[0],
  definitions[1],
  "Both runtime model copies must match",
);

const context = vm.createContext({ window: {} });
for (const name of ["training-core.bundle", "cutting-math", "nc-assessment"]) {
  vm.runInContext(
    readFileSync(
      new URL(`../public/aems/cnc-training/src/${name}.js`, import.meta.url),
      "utf8",
    ),
    context,
  );
}
const {
  CNCTraining: m,
  CuttingMath: math,
  CNCProgramAssessment: assess,
} = context.window;
const setup = {
  powerOn: true,
  estopReleased: true,
  axesHomed: { x: true, y: true, z: true },
  clamped: true,
  doorClosed: true,
  probeMounted: false,
  toolsLoaded: { 1: true, 2: true, 3: true },
  measurements: { stock: true, 1: true, 2: true },
  offset: { ...m.stockCorner },
  lengths: { 1: 80, 2: 70 },
  position: { x: 65, y: 45, z: 200 },
  activeTool: null,
  decimalMode: "standard",
};
const input = {
  diameter: 6,
  rpm: 1800,
  teeth: 2,
  feed: 180,
  axialDepth: 2,
  radialWidth: 6,
  specificForce: 800,
  efficiency: 0.8,
};
const result = math.calculate(input);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
close(result.cuttingSpeed, (Math.PI * 6 * 1800) / 1000);
close(result.feedPerTooth, 0.05);
close(result.removalRate, 2.16);
close(result.cuttingPower, 0.0288);
close(result.estimatedInputPower, 0.036);
for (const changes of [
  { rpm: 0 },
  { teeth: 1.5 },
  { radialWidth: 7 },
  { efficiency: 1.1 },
  { rpm: Infinity },
  { diameter: Number.MAX_VALUE, rpm: Number.MAX_VALUE },
]) {
  assert.equal(math.calculate({ ...input, ...changes }), null);
}
const plan = math.plan({
  diameter: 6,
  targetSpeed: result.cuttingSpeed,
  teeth: 2,
  targetFeedPerTooth: 0.05,
});
close(plan.rpm, 1800);
close(plan.feed, 180);
const good = m.parseProgram(m.sampleProgram, setup);
assert.equal(good.errors.length, 0, JSON.stringify(good.errors));
assert.equal(good.warnings.length, 0, JSON.stringify(good.warnings));
assert.ok(good.segments.length > 10);
const targetProgram = m.sampleProgram
  .replaceAll("X10.0", "X15.0")
  .replaceAll("X70.0", "X65.0")
  .replaceAll("Y10.0", "Y15.0")
  .replaceAll("Y50.0", "Y45.0");
assert.ok(
  assess.scoreProgram(m.parseProgram(targetProgram, setup), targetProgram)
    .passing,
);
assert.ok(
  !assess.scoreProgram(good, m.sampleProgram).passing,
  "The worked example is not the test drawing",
);
for (const source of [
  m.sampleProgram.replace("G01 Z-2.0 F180", "G00 Z-2.0"),
  m.sampleProgram.replace("H01", "H02"),
  m.sampleProgram.replace("S1800 M03", "S1800 M05"),
]) {
  const parsed = m.parseProgram(source, setup);
  assert.ok(
    parsed.errors.length ||
      parsed.warnings.length ||
      parsed.segments.some((s) => s.collision),
  );
  assert.ok(!assess.scoreProgram(parsed, source).passing);
}
console.log(
  "PASS: CNC cutting units/formulas, invalid values and overflow, speed/feed planning, two-tool path, target assessment, rapid contact, mismatched offsets, and stopped spindle.",
);
