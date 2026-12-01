import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const base = "/aems/cnc-training/";
for (const file of [
  "",
  "machining-cutting.html",
  "nc-program.html",
  "machine-operation.html",
  "cnc-common-mistakes.html",
]) {
  test(`CNC page, assets, keyboard and responsive access: ${file || "overview"}`, async ({
    page,
  }, info) => {
    const errors: string[] = [],
      missing: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) missing.push(r.url());
    });
    expect((await page.goto(base + file))?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
      "href",
      "/favicon.png",
    );
    await page.keyboard.press("Tab");
    await expect(page.locator(".aems-skip")).toBeFocused();
    await page.keyboard.press("Enter");
    for (const image of await page.locator("img").all()) {
      await expect
        .poll(() =>
          image.evaluate(
            (el: HTMLImageElement) => el.complete && el.naturalWidth > 0,
          ),
        )
        .toBe(true);
    }
    for (const width of info.project.name === "desktop"
      ? [768, 1024, 1440]
      : [320, 360, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `overflow ${file} at ${width}`,
      ).toBe(true);
    }
    if (info.project.name === "phone") {
      const menu = page.locator(".aems-menu");
      await menu.focus();
      await page.keyboard.press("Enter");
      await expect(menu).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Escape");
      await expect(menu).toHaveAttribute("aria-expanded", "false");
      await expect(menu).toBeFocused();
    }
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      result.violations,
      JSON.stringify(result.violations, null, 2),
    ).toEqual([]);
    expect(errors).toEqual([]);
    expect(missing).toEqual([]);
  });
}

test("cutting calculations reject invalid inputs and transfer the plan", async ({
  page,
}) => {
  await page.goto(base + "machining-cutting.html");
  const values = await page.evaluate(() => {
    const math = (window as any).CuttingMath;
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
    return {
      valid: math.calculate(input),
      zero: math.calculate({ ...input, rpm: 0 }),
      fractional: math.calculate({ ...input, teeth: 1.5 }),
      width: math.calculate({ ...input, radialWidth: 7 }),
      overflow: math.calculate({
        ...input,
        rpm: Number.MAX_VALUE,
        diameter: Number.MAX_VALUE,
      }),
      plan: math.plan({
        diameter: 6,
        targetSpeed: (Math.PI * 6 * 1800) / 1000,
        teeth: 2,
        targetFeedPerTooth: 0.05,
      }),
    };
  });
  expect(values.valid.cuttingSpeed).toBeCloseTo(33.9292, 4);
  expect(values.valid.feedPerTooth).toBeCloseTo(0.05);
  expect(values.valid.removalRate).toBeCloseTo(2.16);
  expect(values.valid.cuttingPower).toBeCloseTo(0.0288);
  expect(values.valid.estimatedInputPower).toBeCloseTo(0.036);
  expect(values.zero).toBeNull();
  expect(values.fractional).toBeNull();
  expect(values.width).toBeNull();
  expect(values.overflow).toBeNull();
  expect(values.plan.rpm).toBeCloseTo(1800);
  expect(values.plan.feed).toBeCloseTo(180);
  await page.locator("#calc-vf").fill("240");
  await page.locator("#calculate-cut").click();
  await expect(page.locator("#cut-fz-output")).toContainText("0.0667");
});

test("NC drafts recover from malformed storage and survive reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("draft-tested")) {
      localStorage.setItem("cnc-nc-draft-v1", "null");
      sessionStorage.setItem("draft-tested", "1");
    }
  });
  await page.goto(base + "nc-program.html");
  await page.locator("#nc-editor").fill("G21 G90 G54\nM30");
  await page.reload();
  await expect(page.locator("#nc-editor")).toHaveValue("G21 G90 G54\nM30");
  await page.locator("#check-program").click();
  await expect(page.locator("#program-feedback")).toContainText("blocks");
  expect(errors).toEqual([]);
});

test("NC model verifies the practice job, offsets and unsafe paths", async ({
  page,
}) => {
  await page.goto(base + "nc-program.html");
  const result = await page.evaluate(() => {
    const w = window as any,
      m = w.CNCTraining,
      setup = w.TrainingUI.verifiedSetup();
    const good = m.parseProgram(m.sampleProgram, setup);
    const testProgram = m.sampleProgram
      .replaceAll("X10.0", "X15.0")
      .replaceAll("X70.0", "X65.0")
      .replaceAll("Y10.0", "Y15.0")
      .replaceAll("Y50.0", "Y45.0");
    const target = m.parseProgram(testProgram, setup);
    const unsafe = m.parseProgram(
      m.sampleProgram.replace("G01 Z-2.0 F180", "G00 Z-2.0"),
      setup,
    );
    const wrongOffset = m.parseProgram(
      m.sampleProgram.replace("H01", "H02"),
      setup,
    );
    return {
      errors: good.errors,
      warnings: good.warnings,
      segments: good.segments.length,
      passing: w.CNCProgramAssessment.scoreProgram(target, testProgram).passing,
      unsafe:
        unsafe.segments.some((s: any) => s.collision) ||
        unsafe.errors.length > 0,
      offset: wrongOffset.errors.length > 0 || wrongOffset.warnings.length > 0,
    };
  });
  expect(result.errors).toEqual([]);
  expect(result.warnings).toEqual([]);
  expect(result.segments).toBeGreaterThan(10);
  expect(result.passing).toBe(true);
  expect(result.unsafe).toBe(true);
  expect(result.offset).toBe(true);
});

test("machine walkthrough reaches verified setup and cycle controls", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto(base + "machine-operation.html");
  await expect(page.locator("#sound-toggle")).toHaveText("Sound off");
  await expect(page.locator("#cycle-btn")).toBeDisabled();
  for (let i = 0; i < 31; i++) {
    await page.locator("#next-demo").click();
    await expect(page.locator("#demo-narration")).not.toContainText(
      "Step stopped",
    );
  }
  await expect(page.locator("#hold-btn")).toBeEnabled();
  await page.locator("#hold-btn").click();
  await expect(page.locator("#screen-status")).toContainText(/hold/i);
  await page.locator("#cycle-btn").click();
  await expect(page.locator("#hold-btn")).toBeEnabled();
  await page.locator("#estop-btn").click();
  await expect(page.locator("#hold-btn")).toBeDisabled();
});

test("homepage preview pauses and respects reduced motion; ARMS sections are distinct", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/aems/");
  const toggle = page.locator("#cnc-preview-toggle");
  await expect(toggle).toBeEnabled();
  await toggle.click();
  await expect(toggle).toHaveText("Play preview");
  await expect(page.locator("#cnc-preview")).toHaveAttribute(
    "src",
    /poster\.png$/,
  );
  await toggle.click();
  await expect(toggle).toHaveText("Pause preview");
  await expect(page.locator("#cnc-preview")).toHaveAttribute(
    "src",
    /controller\.webp$/,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(toggle).toBeDisabled();
  await expect(toggle).toContainText("still preview");
  await expect(page.locator("#cnc-preview")).toHaveAttribute(
    "src",
    /poster\.png$/,
  );
  await page.goto("/");
  const colors = await page.evaluate(() => [
    getComputedStyle(document.querySelector(".approved-arms-hero")!)
      .backgroundColor,
    getComputedStyle(document.querySelector("#research")!).backgroundColor,
  ]);
  expect(colors[0]).toBe("rgb(248, 248, 244)");
  expect(colors[0]).not.toBe(colors[1]);
});
