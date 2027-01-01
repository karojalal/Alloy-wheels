# AlloyLab

Website for an alloy wheel refurbishment business. Plain HTML, CSS and JavaScript, with no build step. `index.html` needs a web server (any will do) because its script is a module.

- `index.html`, `configurator.css`, `configurator.js`: the home page, a 3D wheel quote builder. 3D is drawn by three.js, kept in `vendor/three` (MIT licence).
- `services.html`, `services.css`, `styles.css`: services, prices and questions.

## Before it goes live

- Replace every `<mark>[...]</mark>` in the HTML files. Once the workshop address is settled, narrow "Huddersfield and Batley" to the right town.
- Quote requests go to the WhatsApp number and email at the top of `configurator.js`. They also appear in `index.html` and `services.html`.
- Remove the `noindex` line in each HTML file so that Google can list the site.

## Changing the business name

The name is only ever written as `AlloyLab`. To change it everywhere: `sed -i 's/AlloyLab/New Name/g' *.html *.css README.md`
