import { test, expect } from "@playwright/test";

const url = "/aems/cnc-training/machine-operation.html";

test("normal computer training keeps guidance on the left of the workspace", async ({
  page,
}, info) => {
  await page.goto(url);
  for (const width of info.project.name === "desktop"
    ? [1280, 1440, 1920, 2560]
    : [1024]) {
    await page.setViewportSize({ width, height: 1000 });
    const boxes = await page.evaluate(() => {
      const r = (s: string) =>
        document.querySelector(s)!.getBoundingClientRect();
      return {
        guide: r(".training-setup").left,
        workspace: r("#training-workspace").left,
        controller: r("#training-controller").left,
        guideTop: r(".training-setup").top,
        controllerTop: r("#training-controller").top,
        controllerRight: r("#training-controller").right,
        rowBottom: Math.max(
          r("#training-controller").bottom,
          r("#training-workspace").bottom,
        ),
        accessLeft: r("#training-access").left,
        accessRight: r("#training-access").right,
        accessTop: r("#training-access").top,
        accessBottom: r("#training-access").bottom,
        lessonsLeft: r(".training-lessons").left,
        lessonsTop: r(".training-lessons").top,
        mainWidth: r(".lab-main").width,
        workspaceTop: r("#training-workspace").top,
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect(boxes.guide).toBeLessThan(boxes.workspace);
    expect(Math.abs(boxes.guideTop - boxes.workspaceTop)).toBeLessThan(1);
    if (width >= 1200) {
      expect(boxes.workspace).toBeLessThan(boxes.controller);
      expect(Math.abs(boxes.workspaceTop - boxes.controllerTop)).toBeLessThan(
        1,
      );
      expect(Math.abs(boxes.accessLeft - boxes.workspace)).toBeLessThan(1);
      expect(Math.abs(boxes.accessRight - boxes.controllerRight)).toBeLessThan(
        1,
      );
    }
    expect(boxes.accessTop - boxes.rowBottom).toBeCloseTo(16, 0);
    expect(boxes.lessonsTop - boxes.accessBottom).toBeCloseTo(16, 0);
    expect(Math.abs(boxes.lessonsLeft - boxes.workspace)).toBeLessThan(1);
    expect(boxes.mainWidth).toBe(width);
    if (width === 1920)
      await page.screenshot({
        path: info.outputPath("normal-layout.png"),
        fullPage: true,
      });
    expect(boxes.overflow).toBe(false);
  }
});

test("help opens only from its icon, with a delay and accessible dismissal", async ({
  page,
}) => {
  await page.goto(url);
  const icon = page.locator('[aria-controls="help-single-block"]');
  const tip = page.locator("#help-single-block");
  await expect(page.locator(".help-trigger")).toHaveCount(13);
  await page.locator("#single-block").hover();
  await page.waitForTimeout(550);
  await expect(tip).toBeHidden();
  await icon.hover();
  await page.waitForTimeout(200);
  await expect(tip).toBeHidden();
  await expect(tip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await page.locator("#single-block").hover();
  await icon.hover();
  await page.locator("#single-block").hover();
  await page.waitForTimeout(550);
  await expect(tip).toBeHidden();
  await icon.focus();
  await expect(tip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  const checked = await page.locator("#single-block").isChecked();
  await icon.click();
  await expect(tip).toBeVisible();
  expect(await page.locator("#single-block").isChecked()).toBe(checked);
  await page.mouse.click(2, 2);
  await expect(tip).toBeHidden();
});

test("information disclosures preserve the scroll position", async ({
  page,
}) => {
  await page.goto(url);
  const section = page.locator(".training-spatial");
  const summary = section.locator(":scope > summary");
  await expect(section).not.toHaveAttribute("open");
  await summary.click();
  await summary.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  const top = (await summary.boundingBox())!.y;
  await summary.click();
  await expect(section).not.toHaveAttribute("open");
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(
    3,
  );
  expect(Math.abs((await summary.boundingBox())!.y - top)).toBeLessThan(3);
  await summary.click();
  await expect(section).toHaveAttribute("open", "");
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(
    3,
  );
});

test("focused operation retains references and an unclipped display at all widths", async ({
  page,
}, info) => {
  await page.goto(url);
  await page.locator(".training-spatial > summary").click();
  await page.locator("#focus-toggle").click();
  await expect(page.locator("#cnc-lab")).toHaveClass(/focused/);
  await expect(page.locator(".training-setup")).toBeHidden();
  await expect(page.locator(".probe-reference")).toBeVisible();
  await expect(page.locator(".probe-reference")).toContainText("85.00");
  await expect(page.locator(".probe-reference")).toContainText("3.00");
  await expect(page.locator("#door-btn")).toBeVisible();
  await expect(page.locator("#manual-probe-z")).toBeVisible();
  await expect(page.locator("#mdi-status")).toBeHidden();
  for (const width of info.project.name === "desktop"
    ? [1024, 1440, 1920, 2560]
    : [320, 390, 768]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (width >= 960) {
      const panels = await page.evaluate(() => {
        const box = (s: string) =>
          document.querySelector(s)!.getBoundingClientRect();
        const view = box("#training-workspace"),
          control = box("#training-controller"),
          access = box("#training-access");
        return {
          viewTop: view.top,
          controlTop: control.top,
          viewLeft: view.left,
          controlLeft: control.left,
          controlRight: control.right,
          accessLeft: access.left,
          accessRight: access.right,
          gap: access.top - Math.max(view.bottom, control.bottom),
          width: box(".training-operation").width,
        };
      });
      expect(Math.abs(panels.viewTop - panels.controlTop)).toBeLessThan(1);
      expect(panels.controlLeft).toBeGreaterThan(panels.viewLeft);
      expect(Math.abs(panels.accessLeft - panels.viewLeft)).toBeLessThan(1);
      expect(Math.abs(panels.accessRight - panels.controlRight)).toBeLessThan(
        1,
      );
      expect(panels.gap).toBeCloseTo(16, 0);
      expect(panels.width).toBe(width - 48);
      if (width === 1920)
        await page.screenshot({
          path: info.outputPath("focused-layout.png"),
          fullPage: true,
        });
    }
    const display = await page.locator(".screen-frame").evaluate((el) => ({
      overflow: getComputedStyle(el).overflowY,
      top: el.getBoundingClientRect().top,
      child: el.querySelector(".screen-top")!.getBoundingClientRect().top,
    }));
    expect(display.overflow).toBe("visible");
    expect(display.child).toBeGreaterThanOrEqual(display.top);
  }
  await page.locator("#training-exit-focus").click();
  await expect(page.locator(".training-spatial")).toHaveAttribute("open", "");
});

test("closed-door JOG and probe touch-off remain available", async ({
  page,
}) => {
  await page.goto(url);
  for (let i = 0; i < 13; i++) await page.locator("#next-demo").click();
  await expect(page.locator("#door-state")).toHaveText("CLOSED");
  await page.locator('[data-mode="JOG"]').click();
  await page.locator('[data-jog="x:1"]').click();
  await expect(page.locator("#dro-x")).toContainText("010.000");
  await page.locator("#guided-measure-toggle").check();
  await page.locator("#probe-stock").click();
  await expect(page.locator("#measurement-readout")).toContainText(
    "Top Z trigger",
  );
  await expect(page.locator("#door-state")).toHaveText("CLOSED");
  await page.locator("#guided-measure-toggle").uncheck();
  await page.locator("#jog-step").selectOption("0.1");
  await page.locator("#manual-probe-z").click();
  await expect(page.locator("#op-message")).toContainText("recorded");
});

test("the complete program runs with Single block and Optional stop enabled", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto(url);
  for (let i = 0; i < 30; i++) await page.locator("#next-demo").click();
  await page.locator("#single-block").check();
  await page.locator("#optional-stop").check();
  await page.locator("#feed-override").fill("150");
  await page.evaluate(() => {
    const native = requestAnimationFrame.bind(window);
    let time = performance.now();
    window.requestAnimationFrame = (callback) =>
      native(() => callback((time += 60000)));
  });
  let completed = false;
  for (let i = 0; i < 60; i++) {
    await page.locator("#cycle-btn").click();
    await expect(page.locator("#screen-status")).toHaveText(
      /SINGLE BLOCK|OPTIONAL STOP|END/,
    );
    if ((await page.locator("#screen-status").textContent()) === "END") {
      completed = true;
      break;
    }
  }
  expect(completed).toBe(true);
  await expect(page.locator("#single-block")).toBeChecked();
  await expect(page.locator("#op-message")).toContainText("O1001 complete");
});
