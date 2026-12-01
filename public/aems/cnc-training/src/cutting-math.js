(() => {
  'use strict';
  const positive = value => Number.isFinite(value) && value > 0;
  function tableFeedFromTooth({ rpm, teeth, feedPerTooth }) {
    const values = [rpm, teeth, feedPerTooth].map(Number);
    if (!values.every(positive) || !Number.isInteger(values[1])) return null;
    const feed = values[0] * values[1] * values[2];
    return Number.isFinite(feed) ? feed : null;
  }
  function calculate({ diameter, rpm, teeth, feed, axialDepth, radialWidth, specificForce, efficiency }) {
    const values = [diameter, rpm, teeth, feed, axialDepth, radialWidth, specificForce, efficiency].map(Number);
    if (!values.every(positive) || !Number.isInteger(values[2]) || values[7] > 1 || values[5] > values[0]) return null;
    const [d, n, z, vf, ap, ae, kc, eta] = values;
    const cuttingSpeed = Math.PI * d * n / 1000;
    const feedPerTooth = vf / (n * z);
    const removalRate = ap * ae * vf / 1000;
    const cuttingPower = ap * ae * vf * kc / 60000000;
    const result = { cuttingSpeed, feedPerTooth, removalRate, cuttingPower, estimatedInputPower: cuttingPower / eta };
    return Object.values(result).every(Number.isFinite) ? result : null;
  }
  function plan({ diameter, targetSpeed, teeth, targetFeedPerTooth }) {
    const values = [diameter, targetSpeed, teeth, targetFeedPerTooth].map(Number);
    if (!values.every(positive) || !Number.isInteger(values[2])) return null;
    const [d, vc, z, fz] = values;
    const rpm = 1000 * vc / (Math.PI * d);
    const feed = tableFeedFromTooth({ rpm, teeth: z, feedPerTooth: fz });
    return Number.isFinite(rpm) && rpm > 0 && feed !== null ? { rpm, feed } : null;
  }
  window.CuttingMath = { calculate, plan, tableFeedFromTooth };
})();
