# Jody Ritonga — Security Research

Static GitHub Pages portfolio for Jody Ritonga, an independent Android and browser security researcher: a home page, the list of public CVEs, write-ups, how I work, and an about page.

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

A CVE gets a drawing when there is a `templates/figures/<cve id>.svg` for it and its number is in `FIGURES` in `scripts/build.rb`, which also sets the order. Every other CVE is listed below the drawings. Only draw what the vendor or the public bug report explains. `--on` runs from 0 (what the screen showed) to 1 (what was behind it); `class="seen"` and `class="real"` fade with it, and each drawing has its own movement in `site.css` (`.tail`, `.drop`, `.shutter` and so on). Give a new drawing a movement of its own.

The leaderboard rank is in `content/data/leaderboard.json`. Update `checked` whenever you look it up again.

## Add a write-up

Write the text in `content/writeups/<slug>.html.erb` and add a record to `content/data/writeups.json`. It gets a page at `/blog/<slug>/`, a place on the blog page and the home page, and a place in the feed and the sitemap. `script` is optional and names the page's own drawing in `assets/js`; put the drawing in the text with `try_it`. Newest first. `picture` is optional and names a drawing in `templates/figures` that is printed next to the post on the blog page. Everything in that file is published, so add a record only once the bug is fixed and the vendor knows the date. The older articles in `content/articles/` aren't part of the build.

## Preview

```sh
cd /Users/jody/Sites
python3 -m http.server 8000
```

Open `http://127.0.0.1:8000/security/`.

## Design

One look, one machine per page. No page repeats another page's idea.

| Page | Machine | File |
| --- | --- | --- |
| Home | A row of phones that spells one address from one side and another from the other side | `assets/js/scene.js` |
| CVEs | A split-flap board; filters turn it, pointing at a row tells the story of that bug | `assets/js/board.js` |
| How I work | A marble machine with real physics. One idea in six passes the test and is shipped in a box with a CVE number | `assets/js/machine.js` |
| About | One wire that untangles into a name | `assets/js/wire.js` |
| Blog | A dot-matrix printer. The newest post is printed last, so it ends up on top and pushes the older ones down | `assets/js/printer.js` |
| Snapseed write-up | An arm that fetches the file a note names, and a shredder. Plain SVG, so it can be read without JavaScript | `assets/js/note.js` |
| Write-ups about Chrome | A tape behind a window, two pens tied together, and a tube post. They share a switch, a button and a clock in `try.js` | `assets/js/tape.js`, `pens.js`, `tube.js` |
| 404 | An address that runs away from the pointer | `assets/js/site.js` |

All of them except the blog, the write-ups and the 404 are drawn with WebGL 2, none with libraries. Each page loads only its own machine (`script:` in `scripts/build.rb`), and machines only draw while they move and are on screen.

- **Nothing covers text.** The phones and the wire measure the free space between the menu and the text. On the home page, text leaves before the phones move and comes back after they stop.
- **Nothing blinks.** Things slide, roll or turn; colours do not cross-fade.
- **The phones** stand where a line of sight from the first view crosses one from the second, so both rows are exact. The words come from `data-scene` in `templates/home.erb`. Use addresses with an even number of characters, so no letter falls on a gap.
- **Colour:** bone `#e9e6dd`, near-black `#101110`, red `#ff5a36`.
- **Type:** Roboto Flex, wide, for headings; Geist Mono for everything else. Both are self-hosted in `assets/fonts/` under the SIL Open Font License. The site makes no third-party requests.
- **Fallbacks:** without WebGL or JavaScript the home page shows `assets/images/viewpoint.avif` and the board is a plain list. With reduced motion on, every machine stands still in its finished state.

Styles and scripts get an address that changes with their contents (`asset` in `scripts/build.rb`), so browsers never mix an old file with a new page.

To redraw the social card, save the output of `ruby scripts/build.rb card` as `_card.html` in the repository root, open it through the preview server at 1200 by 630, take a screenshot into `assets/images/social-card.png`, and delete `_card.html`.

Styles are in `assets/css/site.css`, the header and footer in `templates/layout.erb`, and record markup in `scripts/build.rb`.
