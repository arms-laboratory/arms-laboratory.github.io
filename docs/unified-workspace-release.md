# Unified ARMS/AEMS design and CNC workspace

This release applies the design reviewed in four previews and replaces the AEMS
homepage illustration with the supplied recording of the simulator workspace and
controller. ARMS/AEMS retain their paired catchphrases, navigation and identities.

## Shared design

- Regular content is bounded to 1280 px with responsive gutters and full-width
  section backgrounds. Introductory sections use the same pale surface, followed
  by white content. People and Publications now follow that pattern.
- Logos occupy matching 150 × 81 px desktop boxes, with shared responsive sizing.
- `src/styles/unified.css` is canonical. Copy it to `public/css/site-unified.css`
  after formatting when updating it; validation checks the copies match. Static
  CNC pages use the same file and `/favicon.png`. The legacy forwarding page
  retains its permanent destination and now includes that icon as well.

## Operating workspace

- The 3D workspace, machine access and compact controller are the main operating
  areas. Normal computer training uses a bounded 1920 px workspace, with guidance
  on the left, the workspace and machine access in the center, and the controller
  on the right. This interactive work area is intentionally wider than regular
  website pages. Top/side views and information sections use native disclosures, expanded
  by default in normal view. No disclosure handler changes scroll position.
- Focused view hides lessons, retains operating controls and measured readings,
  and displays the T03 calibrated length (85 mm), contact-ball diameter (3 mm),
  effective radius (1.5 mm), and setter surface (Z20 mm). These are simulator
  constants; the probe body diameter is a separate 6 mm value.
- Help opens only from its `?` button: 450 ms pointer hover, immediate keyboard
  focus or click/tap. Brief passes cancel pending help. Escape and outside taps
  dismiss it. The bubble remains readable when the pointer moves onto it. Help
  buttons are outside input labels and cannot toggle the associated checkbox.
- The display and operation panel have natural height rather than nested clipped
  scrolling. Emergency stop and cycle controls share the bottom action row.
- The preview's frame-measurement code is not part of the deployed site.

`workspace.css` and `src/workspace-ui.js` contain the layout and help behavior.
The existing simulator IDs and machining model are retained. Source maintenance
of the supplied bundles is still described in `cnc-training.md`.

## Controller behavior

Ordinary JOG already worked with the door closed. The artificial open-door
prerequisite was removed from guided and manual simulated touch-off. Power,
reference, clamping, tool, emergency-stop and collision checks still apply.
Workholding and magazine access still require an open door; automatic cycles,
MDI and tool changes still require a closed door. Open-door physical-machine
behavior depends on the machine builder's interlocks and setup procedure.

Single block already advances the program one block per Cycle Start. A complete
program can run with the switch on through repeated starts. The explicit
automatic walkthrough uses it off to demonstrate a continuous cycle; the lesson
and contextual help explain both choices. Browser regression coverage runs the
complete sample with Single block and Optional stop enabled, plus closed-door
JOG and touch-off.

Reference reviewed: [machine builder's GE Fanuc operator manual, sections 2.2,
3.1 and 5.1](https://www.itscnc.com/pub/media/documents/fadal_manuals/gefanuccontrol/GE_FANUC_Operator_Manual_1.pdf).
This educational subset does not model all controller parameters, canned-cycle
substeps or machine-builder interlock implementations.

## Homepage recording

The supplied WebP is 960 × 676, 48 frames, 9.93 seconds, silent and looping. The
PNG is its matching still. Both assets are copied unchanged. Pause, reduced
motion, hidden tabs and offscreen placement select the still; playback selects
the animation. JavaScript-disabled visits remain on the still. Resume restarts
the image animation rather than seeking into a video timeline.

## Release verification

The protected-main workflow runs formatting, Astro checks, build, link/anchor
validation, ten teaching-model suites, CNC/model/help regressions and the complete
desktop/phone browser suite. New browser tests cover icon-only delayed help,
stable disclosure scrolling, focused layouts at desktop/tablet/phone widths,
closed-door setup and complete Single block operation. Live verification follows
the successful deployment; PR and deployment links are recorded in issue #10.
