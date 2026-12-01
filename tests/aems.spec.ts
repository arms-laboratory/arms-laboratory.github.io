import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const routes = [
  "/aems/",
  "/aems/concept/",
  "/aems/virtual-shop/",
  "/aems/learning-tools/",
  "/aems/development/",
  "/aems/participate/",
  "/aems/mechatronics/",
];

for (const route of routes) {
  test(`AEMS layout, navigation, assets, and accessibility: ${route}`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://arms.engr.ucdavis.edu${route}`,
    );
    await expect(
      page.locator(".aems-affiliation .affiliation-line"),
    ).toHaveText(["An educational initiative", "of ARMS Laboratory"]);
    await expect(page.locator("#aems-nav a")).toHaveText([
      "AEMS home",
      "Concept",
      "Virtual shop",
      "Learning tools",
      "Development",
      "ARMS Laboratory",
    ]);
    for (const image of await page.locator("img").all()) {
      await expect
        .poll(() =>
          image.evaluate(
            (el: HTMLImageElement) => el.complete && el.naturalWidth > 0,
          ),
        )
        .toBe(true);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      result.violations,
      JSON.stringify(result.violations, null, 2),
    ).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("the proposal link forwards to the learning materials", async ({
  page,
  request,
}) => {
  const savedLink = "/teaching/mechatronics/simulators.html";
  const response = await request.get(savedLink);
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain(
    'content="0;url=/aems/learning-tools/"',
  );
  await page.goto(savedLink);
  await expect(page).toHaveURL(/\/aems\/learning-tools\/$/);
  await page
    .getByRole("link", { name: "Explore simulators", exact: true })
    .click();
  await expect(page).toHaveURL(/\/aems\/mechatronics\/$/);
  await expect(page.locator(".mechatronics-content .card")).toHaveCount(11);
});

test("the shop starts automatically and reveals its floor dialogue after construction", async ({
  page,
}, info) => {
  test.setTimeout(35000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/aems/virtual-shop/");
  await expect(page.locator("#shop-build-toggle")).toHaveText("Pause scene");
  await expect(page.locator("#shop-conversation")).toBeHidden();
  await expect(page.locator("#shop-sound-toggle")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.locator("#shop-game-choices")).toBeVisible({
    timeout: 16000,
  });
  await expect(page.locator("#shop-dialogue-line")).toHaveText(
    "Hey! Want to help us build this place?",
  );
  const rects = await page.locator(".shop-build").evaluate((figure) => {
    const stage = figure.querySelector(".pixel-stage")!.getBoundingClientRect();
    const dialogue = figure
      .querySelector(".rpg-dialogue-dock")!
      .getBoundingClientRect();
    const copy = document.querySelector(".shop-copy")!.getBoundingClientRect();
    const window = getComputedStyle(figure.querySelector(".rpg-window")!);
    return {
      stageTop: stage.top,
      stageBottom: stage.bottom,
      dialogueTop: dialogue.top,
      dialogueBottom: dialogue.bottom,
      figureHeight: figure.getBoundingClientRect().height,
      copyHeight: copy.height,
      border: window.borderWidth,
      shadow: window.boxShadow,
    };
  });
  expect(rects.dialogueTop).toBeGreaterThan(rects.stageTop);
  expect(rects.dialogueBottom).toBeLessThanOrEqual(rects.stageBottom);
  expect(rects.border).toBe("0px");
  expect(rects.shadow).toBe("none");
  if (info.project.name === "desktop")
    expect(rects.figureHeight).toBeLessThanOrEqual(rects.copyHeight);
  await page.getByRole("button", { name: "No", exact: true }).click();
  await expect(page.locator("#shop-after-no")).toBeVisible();
  await expect(page.locator("#shop-dialogue-line")).toContainText(
    "negotiating with these pixels",
  );
  await page.getByRole("button", { name: "Ask again", exact: true }).click();
  await page.getByRole("button", { name: "Show text", exact: false }).click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(page).toHaveURL(/\/aems\/participate\/$/);
});

test("reduced motion, keyboard menu, and explicit playback remain usable", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/aems/virtual-shop/");
  await expect(page.locator("#shop-build-toggle")).toHaveText("Play scene");
  await expect(page.locator("#shop-conversation")).toBeHidden();
  await page.keyboard.press("Tab");
  await expect(page.locator(".aems-skip")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  if (info.project.name === "phone") {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(page.locator("#aems-nav")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#aems-nav")).toBeHidden();
    await expect(page.locator(".aems-menu")).toBeFocused();
  }
  await page.getByRole("button", { name: "Play scene", exact: true }).click();
  await expect(page.locator("#shop-build-toggle")).toHaveText("Pause scene");
  await page
    .getByRole("button", { name: "Talk to builder", exact: true })
    .click();
  await page.getByRole("button", { name: "Show text", exact: false }).click();
  await expect(page.locator("#shop-game-choices")).toBeVisible();
  await page.getByRole("button", { name: "Yes", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("button", { name: "No", exact: true }),
  ).toBeFocused();
});

test("shop walking and construction sounds respect mute and pause", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const events: number[] = [];
    const observed = window as typeof window & { aemsAudioEvents: number[] };
    observed.aemsAudioEvents = events;
    const NativeAudio = window.AudioContext;
    window.AudioContext = class extends NativeAudio {
      createOscillator() {
        const oscillator = super.createOscillator();
        const setFrequency = oscillator.frequency.setValueAtTime.bind(
          oscillator.frequency,
        );
        oscillator.frequency.setValueAtTime = (value, when) => {
          events.push(value);
          return setFrequency(value, when);
        };
        return oscillator;
      }
    };
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/aems/virtual-shop/");
  const frequencies = () =>
    page.evaluate(
      () =>
        (window as typeof window & { aemsAudioEvents: number[] })
          .aemsAudioEvents,
    );
  expect(await frequencies()).toEqual([]);
  await page.getByRole("button", { name: "Sound off", exact: true }).click();
  await expect
    .poll(async () => (await frequencies()).some((f) => f <= 160), {
      timeout: 5000,
    })
    .toBe(true);
  await expect
    .poll(async () => (await frequencies()).some((f) => f >= 700), {
      timeout: 5000,
    })
    .toBe(true);
  await page.getByRole("button", { name: "Pause scene", exact: true }).click();
  const paused = (await frequencies()).length;
  await page.waitForTimeout(350);
  expect((await frequencies()).length).toBe(paused);
  await page.getByRole("button", { name: "Sound on", exact: true }).click();
  await page.getByRole("button", { name: "Resume scene", exact: true }).click();
  await page.waitForTimeout(500);
  expect((await frequencies()).length).toBe(paused);
});

test("AEMS pages fit narrow phones and intermediate widths", async ({
  page,
}, info) => {
  for (const width of info.project.name === "phone"
    ? [320, 360, 390, 600]
    : [768, 900, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of routes) {
      await page.goto(route);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${route} at ${width}px`,
      ).toBe(true);
    }
  }
});

test("AEMS status content and artwork stay inside the shared gutters", async ({
  page,
}, info) => {
  for (const width of info.project.name === "desktop"
    ? [1024, 1920, 3440]
    : [320, 390, 768]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/aems/");
    const home = await page.evaluate(() => {
      const rect = (s: string) =>
        document.querySelector(s)!.getBoundingClientRect();
      return {
        logo: rect(".site-header .brand").left,
        notice: rect(".construction-message").left,
        hero: rect(".hero > div").left,
        figure: rect(".cnc-preview").width,
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect(Math.abs(home.logo - home.notice)).toBeLessThan(1);
    expect(Math.abs(home.hero - home.notice)).toBeLessThan(1);
    expect(home.figure).toBeLessThanOrEqual(480);
    expect(home.overflow).toBe(false);
    await page.goto("/aems/concept/");
    const concept = await page.evaluate(() => {
      const section = document.querySelector(".concept-watermark")!;
      const artwork = getComputedStyle(section, "::after");
      const logo = document
        .querySelector(".site-header .brand")!
        .getBoundingClientRect();
      return {
        right: parseFloat(artwork.right),
        width: parseFloat(artwork.width),
        height: parseFloat(artwork.height),
        gutter: logo.left,
        opacity: parseFloat(artwork.opacity),
        image: artwork.backgroundImage,
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect(Math.abs(concept.right - concept.gutter)).toBeLessThan(1);
    expect(concept.width).toBeLessThanOrEqual(480);
    expect(concept.height).toBeLessThanOrEqual(340);
    expect(concept.opacity).toBeGreaterThanOrEqual(0.16);
    expect(concept.image).toContain("concept-machine-");
    expect(concept.overflow).toBe(false);
  }
});
