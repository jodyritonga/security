# Jody Ritonga — Security Research

Static GitHub Pages portfolio for Jody Ritonga, an independent Android and browser security researcher: a home page, the list of public CVEs, how I work, and an about page. Unpublished writing stays local and is excluded from the build.

## Add a CVE

Add a record at the top of `content/data/discoveries.json`, then rebuild:

```sh
ruby scripts/build.rb
```

| Field | What goes in it |
| --- | --- |
| `id`, `cve_url` | The CVE number and its cve.org link |
| `date` | Day the vendor published the advisory |
| `reported` | Optional: day of the report, only if the vendor publishes it. Drives “Report to release” |
| `component` | Optional: the affected component, as the vendor names it |
| `vendor`, `browser`, `product` | For example `Google`, `Chrome`, `Chrome for Android`. `browser` drives the counts and filters |
| `android` | `true` if the bug is on Android. Drives the Android count and filter |
| `kind` | `spoofing` or `data`. The spoofing total on the CVE page is counted from this |
| `class`, `title`, `summary` | Bug class, then plain-language text based only on public sources |
| `fixed` | First fixed version |
| `rating`, `rated_by` | The vendor's own severity, not a third-party CVSS score. Use `null` if the vendor gives none |
| `reference` | Vendor advisory |
| `issue`, `also_credited`, `extra_links` | Optional: public bug report, people who share the credit, other advisories |

Only add a record once the vendor has published it. Reports that Chrome has fixed and opened to the public, but that have no CVE, go in `content/data/fixed.json`; move them to `discoveries.json` when the CVE is published. Thank-you mentions go in `content/data/acknowledgements.json`.

### Draw it on the home page

A CVE gets a drawing when there is a `templates/figures/<cve id>.svg` for it and its number is in `FIGURES` in `scripts/build.rb`, which also sets the order. Every other CVE is listed below the drawings. Only draw what the vendor or the public bug report explains. In a drawing, `class="seen"` is what the screen showed and `class="real"` is what was behind it.

## Preview

```sh
cd /Users/jody/Sites
python3 -m http.server 8000
```

Open `http://127.0.0.1:8000/security/`.

## Design

One idea: it only looks right from one side.

- **The phones** at the top of every page are drawn live by `assets/js/scene.js` (WebGL 2, no library). Phones are placed at random depths until their screens cover the address; the address is then projected onto them from one fixed viewpoint, so it is whole from there and in pieces from anywhere else. On the home page, scrolling moves the camera to a second viewpoint, where the same phones spell the second address. The words come from `data-scene` in the templates: two addresses separated by `|`, or one title.
- **`assets/js/site.js`** sets the viewpoints, camera path, pointer lean and colours, and runs the CVE filters. `data-clear` marks text that phones must not sit behind. It only draws when something moves.
- **Colour:** bone `#e9e6dd` and near-black `#101110`, swapped between the top and the reading part. Red is reserved for what was really there and for High ratings.
- **Type:** Roboto Flex, wide, for headings; Geist Mono for everything else. Both are self-hosted in `assets/fonts/` under the SIL Open Font License. The site makes no third-party requests.
- **Fallbacks:** without WebGL or JavaScript the home page shows `assets/images/viewpoint.avif` and the other pages show their title as text. With reduced motion on, the camera jumps between the two viewpoints instead of travelling.

To redraw the social card, save the output of `ruby scripts/build.rb card` as `_card.html` in the repository root, open it through the preview server at 1200 by 630, take a screenshot into `assets/images/social-card.png`, and delete `_card.html`.

Styles are in `assets/css/site.css`, the header and footer in `templates/layout.erb`, and record markup in `scripts/build.rb`.
