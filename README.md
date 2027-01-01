# WheelHaus

Website for an alloy wheel refurbishment business. Plain HTML, CSS and JavaScript, with no build step: but `index.html` needs a web server (any will do) because its script is a module.

- `index.html`, `configurator.css`, `configurator.js`: the home page, a 3D wheel quote builder. 3D is drawn by three.js, kept in `vendor/three` (MIT licence).
- `services.html`, `services.css`, `styles.css`: services, prices and questions.
- `first-draft.html`, `styles.css`, `script.js`: the first design, kept for comparison. Delete the HTML and JS once it is no longer wanted.

## Before it goes live

- Replace every `<mark>[...]</mark>` in the HTML files, plus the `[Town]` in the page titles and descriptions.
- Add the WhatsApp number or email at the top of `configurator.js`, which switches on sending.
- Remove the `noindex` line in each HTML file so that Google can list the site.
