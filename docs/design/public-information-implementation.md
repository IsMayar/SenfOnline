# Public information pages — approved design implementation

13 layouts, each with desktop/mobile responsive behavior and shared light/dark theme tokens.
The supplied reference canvases were created at 1440 and 390 logical units, exported
at 1920 and 520 pixels. The implementation uses those original measurements, theme
values, local Manrope fonts, approved logo and original About Us teacher photograph.
No full-page screenshot is rendered as a webpage.

## Review URLs

| Screen | Path |
| --- | --- |
| About us | /about-us |
| Contact us | /contact-us |
| Contact confirmation (development preview only) | /contact-sent |
| Help center | /help-center |
| Help article | /help-center/join-a-live-class |
| FAQ | /faq |
| Privacy policy | /privacy-policy |
| Terms of service | /terms-of-service |
| Community guidelines | /community-guidelines |
| Cancellation and refunds | /cancellation-refunds |
| 404 | /a-nonexistent-page |
| 500 (development preview, actual root error boundary also uses this design) | /server-error |
| Maintenance (development preview only) | /maintenance |

Choose Light or Dark in the header language/preferences menu. The design is responsive.
For visual comparison, review at 1920 CSS pixels and 520 CSS pixels, browser zoom 100%,
with the matching theme selected and fonts loaded. Also check 1440 and 390 widths.
Test keyboard navigation, FAQ toggles/filter/search, help links, policy anchors, and
the mobile navigation. Browser line wrapping and font antialiasing may differ slightly
from the PDF-rendered source images.

## Boundaries

- No support delivery/recipient is configured; the contact form validates inputs
  locally and explicitly reports that no message was sent or stored. The success
  state is a development-only visual preview, not a submission result.
- Maintenance and 500 preview URLs are development-only; actual maintenance mode is
  not enabled. Unknown routes use the approved 404 design. Production errors use the
  root error boundary.
- English copy is the supplied approved copy. Existing language and theme preferences
  are preserved; translations of the new public content require separate review.
- Legal text remains clearly marked draft. Payment integration, billing, refunds and
  public launch remain pending. No access gates or backend endpoints were changed.
- Help search and FAQ use local content. Additional linked articles are proposed
  informational copy. The homepage gains footer links; its prior design is not
  otherwise changed. Native app screen implementation is excluded from this scope.

### Automated browser capture

Start `pnpm --filter @senfonline/web dev --hostname 127.0.0.1` and in a separate shell
run `node scripts/capture-public-design.mjs`. Set `CHROME_PATH` to your installed
Chrome executable if it is not on PATH. The script renders the 52 actual browser
screenshots, checks page headings and horizontal overflow and saves layout metrics.
It does not assert pixel equality against the design export; visual comparison remains
a separate review. Screenshot output is ignored by Git.
