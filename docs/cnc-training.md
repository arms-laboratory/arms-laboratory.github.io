# CNC training release

The supplied static course is served at `/aems/cnc-training/`. It needs no
server, account, package installation, or remote runtime dependency.

| Page                  | Implemented learning activity                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Overview              | Three-lesson sequence and navigation                                                                                                  |
| Machining and cutting | Chip-formation illustrations, tooth engagement, speed/feed/removal-rate/power calculations, plan handoff, quiz                        |
| NC programming        | Worked code, editable draft, bounded parser and path graphics, test drawing and outcome assessment                                    |
| Machine operation     | Enclosure/workholding/tool setup, probing and offsets, simulated controller, guided walkthrough, hold/E-stop controls, optional sound |
| Common mistakes       | Correct setup, shifted G54, wrong H02, and rapid-contact comparisons with path playback                                               |

The operation practice job uses 80 × 60 × 10 mm stock, a rectangular groove,
and a center hole. The NC assessment uses a different groove drawing. The
supplied homepage SVG illustrates the operation job; it is not a screen recording.

These are bounded teaching models, not a controller emulator, postprocessor,
machine approval, or measured digital twin. Shared resources, force/dynamics
integration, and validation against a physical CNC machine tool in the ARMS lab
remain future work. Existing lesson assumptions and limits remain visible.

## Source and state

All course HTML, styles, diagrams, and scripts are in
`public/aems/cnc-training/`. Astro copies these assets unchanged. The supplied
`app.bundle.js` and `training-core.bundle.js` contain generated model/workspace
code; the original bundler source is not part of the handoff. Maintain matching
model definitions when editing either copy. The repository build does not
regenerate these bundles.

Browser-local storage holds the cutting plan, NC draft, and cutting/NC lesson
results under `cnc-*-v1` keys. These records do not sync between browsers or
devices. Storage may be unavailable or cleared; the lessons remain usable.
Operation setup resets on reload. No learner data is sent to a backend.

Global CNC navigation uses same-origin paths and mirrors AEMS. Preserve the
permanent `/teaching/mechatronics/simulators.html` forwarding page.

The homepage SVG is embedded as a same-origin object so its CSS and SMIL
timelines can both pause. It pauses when hidden or outside the viewport, with
an explicit pause button and a completed still under reduced motion.

## Verification

`npm run test:cnc` independently checks cutting formulas and units, invalid
inputs/overflow, the two-tool path, drawing assessment, and unsafe program
cases. `npm run test:browser` covers all five course pages, assets, console
errors, keyboard navigation, accessibility, phone/tablet/desktop widths, saved
drafts, calculator controls, setup walkthrough, hold/E-stop, and preview motion.
Use the repository's full release checks before publishing changes.
