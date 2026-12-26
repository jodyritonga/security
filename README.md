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
| `vendor`, `browser`, `product` | For example `Google`, `Chrome`, `Chrome for Android`. `browser` drives the counts and filters |
| `android` | `true` if the bug is on Android. Drives the Android count and filter |
| `part` | `address`, `interface`, `engine` or `files` |
| `kind` | `spoofing` or `data`. The spoofing total on the CVE page is counted from this |
| `class`, `title`, `summary` | Bug class, then plain-language text based only on public sources |
| `fixed` | First fixed version |
| `rating`, `rated_by` | The vendor's own severity, not a third-party CVSS score. Use `null` if the vendor gives none |
| `reference` | Vendor advisory |
| `issue`, `also_credited`, `extra_links` | Optional: public bug report, people who share the credit, other advisories |

Only add a record once the vendor has published it. Reports that Chrome has fixed and opened to the public, but that have no CVE, go in `content/data/fixed.json`; move them to `discoveries.json` when the CVE is published. Thank-you mentions go in `content/data/acknowledgements.json`.

The home page groups records by `part`, the layer of the phone where the bug was. The layers are listed in `PARTS` in `scripts/build.rb`.

## Preview

```sh
cd /Users/jody/Sites
python3 -m http.server 8000
```

Open `http://127.0.0.1:8000/security/`.

## Design

An engineering drawing in one ink on black. The home page opens with a phone taken apart into the layers where the bugs were, and each layer is numbered and listed underneath like the parts list on a technical drawing.

- **Colour:** `#ededea` on `#0b0b0b`, with greys for detail. Red `#ff5b45` is reserved for what was hidden from the user and for High ratings.
- **Type:** Geist Mono, self-hosted in `assets/fonts/` under the SIL Open Font License. The site makes no third-party requests.
- **The phone** is inline SVG built by `scripts/phone_drawing.rb`. Each layer is drawn flat and laid down with one matrix, so adding detail means adding shapes in a 300 by 620 space. The slider sets `--s`, how far apart the layers are.
- **The address window** is a simplified version of CVE-2026-102312: a 20-character window over a 36-character address.
- **Without JavaScript** the phone is shown taken apart and the CVE list is complete. With reduced motion on, the opening animation is skipped.

To redraw the social card, save the output of `ruby scripts/build.rb card` as `_card.html` in the repository root, open it through the preview server at 1200 by 630, take a screenshot into `assets/images/social-card.png`, and delete `_card.html`.

Styles are in `assets/css/site.css`, the header and footer in `templates/layout.erb`, and record markup in `scripts/build.rb`.
