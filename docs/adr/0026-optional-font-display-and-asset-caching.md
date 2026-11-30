---
status: accepted
date: 2026-11-30
supersedes: null
superseded_by: null
tags: [fonts, typography, performance, caching, cloudflare, design-review]
---

# ADR-0026: Refuse the Late Font Swap, and Let the Browser Keep the Faces

## Context and Problem Statement

Every click on a sidebar link made the whole page change typeface a moment after
it appeared. The site is a multi-page Starlight site, so a link is a new
document, and a new document starts with no font loaded. Every face was declared
`font-display: swap`, which paints the fallback first and repaints when the bytes
arrive.

Measured on the deployed site and on the dev server, on consecutive warm
navigations: at the first animation frame, which is the frame that becomes the
first contentful paint, `document.fonts.check()` was false for Bookinsanity,
Bookinsanity bold and Cinzel, and all three became true 10 to 135 ms later. The
sidebar is `--sl-font` text at weights 400 and 600 (Starlight's current entry and
group labels), so the menu was the place the repaint was most visible.

Two conditions made the swap happen on every navigation, not only on the first:

- Workers static assets sends `Cache-Control: public, max-age=0, must-revalidate`
  on every file by default. A cached face could not be used by a new document
  until the browser had completed a conditional request, so the first paint
  always won the race against the font.
- Only `Cinzel.woff2` was preloaded. The body faces are discovered when the
  render-blocking stylesheet is parsed, which is 20 to 45 ms after navigation
  starts, and at that point the first paint was already close.

ADR-0019 is explicit that a heading painted in Bookinsanity instead of Cinzel is
a different design rather than a slightly wrong one, which is why the faces are
vendored and gated. The swap was the remaining hole in that argument: the page
was guaranteed to be the wrong design for a few frames.

## Decision Drivers

- No page should re-typeset itself under the reader.
- Text must never be invisible while a face is in flight.
- The printed Handbook and the design review captures are paginated and judged
  from a layout, so whichever layout they use has to be known, not guessed.
- The fix must not add a runtime dependency or a client-side router to a static
  site.

## Considered Options

- **Keep `swap`, add preloads and cache headers.** Cheaper, but it only makes
  the race likely to be won. A slow device, a cold disk cache or a high-latency
  connection still paints the fallback and still repaints.
- **`font-display: block`.** Refuses the swap, but hides text for up to three
  seconds, which is worse than a flicker for a reading site.
- **`font-display: optional`.** Gives the face a short window and then refuses
  the swap. No invisible text, no mid-view repaint. A cold view may render in
  the fallback and stay there; a warm view renders in the face from the first
  layout.
- **Client-side routing (`ClientRouter`).** No new document means no font
  re-layout at all, but it is a behavioural change across Starlight, Alpine,
  Mermaid and Pagefind for a typography symptom.
- **Inline the faces into the HTML.** Guarantees the real face at first paint and
  adds tens of kilobytes to every document, which is a worse trade for a site
  whose HTML is already the largest cached asset.
- **A metric-matched local fallback (`size-adjust`, `ascent-override`,
  `descent-override`).** Worth doing on its own terms, and not chosen here. It
  makes a fallback paint occupy the same lines as the face, so it removes the
  layout shift. It does not remove the change of glyphs, which is the thing
  `optional` exists to prevent, and the ADR-0019 failure it would answer is a
  heading whose line length and wrap points move. It is also one more thing to
  tune against a face that is no longer the one in the design. If the cold first
  view turns out to look wrong, this is the follow-up, not a substitute.

## Decision Outcome

Chosen: `font-display: optional` on every face, preloads for the faces a first
paint needs, and a `_headers` metafile that gives the browser a lifetime for the
fonts and the hashed build output.

### Every face is `optional`

`swap` is a promise to repaint the page later. `optional` is a promise not to.
The first cold view may be set in the fallback, which is the cost this ADR
accepts, and it is also the state ADR-0019's gate already knows how to refuse.

### The preloads are the warm path

`Cinzel.woff2`, `Bookinsanity.woff2`, `Bookinsanity Bold.woff2`,
`Scaly Sans.woff2` and `Scaly Sans Bold.woff2` are preloaded with `as="font"`,
`type="font/woff2"` and `crossorigin="anonymous"`. The display face was the only
one before; the two body faces are what the sidebar and every paragraph use, and
the bold file is the one Starlight's 600 weight selects. Each `href` must stay
byte-identical to the `src` a `@font-face` asks for, or the browser discards the
preload and fetches twice, which is asserted.

The two Scaly Sans faces were added after the first version of this ADR, and they
are the clearest demonstration of the mechanism. The face is set on tables,
quotes, asides and the micro-label utility, so it is discovered at first layout
rather than at stylesheet parse, and the deadline is already gone by then. The
document then keeps the fallback for its whole life while nothing reports it:
`document.fonts.check()` said the face was loaded and the network panel showed a
200, but text set in `ScalySans` measured 481.30px at 48px, exactly the generic
serif's width, and the file loaded directly as a `FontFace` measured 487px. On
the deployed site the fallback was load one and the real face was loads two and
three, which came from the memory cache in 0ms. On the dev server it was every
load, because Vite serves `public/` with `Cache-Control: no-cache`, so the face
was revalidated on every document and never arrived early enough. Preloading both
weights measured 487px on a cold first load.

### The browser is allowed to keep them

`public/_headers`:

```
/_astro/*
  Cache-Control: public, max-age=31536000, immutable
/fonts/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
```

The `_astro` names are content hashes, so they cannot change under their own
name. Fonts keep their names when their bytes are replaced, so a year would
strand a stale copy; a day plus a week of background revalidation is enough for
a returning visitor to use the file without a round trip, and a replacement
lands without blocking a paint. `_headers` is a Workers static assets metafile
and is not served itself; the deployed values are verified by `curl -sI` after a
deploy.

### The print document preloads what it prints in

`PrintDocument` is not a Starlight page, so it does not inherit the site's head.
It is also the smallest document on the site: its stylesheet is inline, so its
first layout can happen before a face fetched after the CSS parse has arrived.
Under `optional` that would leave the book set in the fallback with nothing to
notice. The layout preloads all ten faces the book prints in, not just the ones
a first sheet opens with: the whole document is laid out in one pass to find the
sheet boundaries, so a bold or italic face needed only deep in a chapter is
still part of its first layout, and the extended subset is part of the same pass
for the accented glyphs the house rules use. The set is pinned by a test so a
face added to the stylesheet cannot be forgotten here.

Measured on one tree: with only the display face preloaded, the book came out
one sheet longer than the same book rendered with `swap`, which is the fallback
showing in the pagination; with all ten, the manifest produced under `optional`
and the manifest produced under `swap` were byte-identical. The print artifact
is therefore not the place where the policy is allowed to make a difference.

### The gate asks what the page rendered with

`optional` introduces a state the font gate could not see: a document that laid
out before the face arrived keeps its fallback for the whole view, while a probe
span created afterwards renders in the loaded face and `document.fonts.check()`
reports it as available. The first paint cannot be asked about this after the
fact either, because an animation frame runs during the face's block window, so
a false reading there also describes pages that waited and painted correctly.
`make capture` would file a fallback PNG and `make handbook` would paginate a
fallback book, both reporting a green gate.

So the gate measures text the page has already laid out: it takes the first word
of a real heading that is set in the gated family, measures it through a Range,
and compares that width against the same word set in the face and in the declared
fallback stack. Text the page laid out before the face arrived keeps the
fallback's width for the whole view, so the measurement says which one is on
screen. `assessFontReadiness` refuses when it matches the fallback. A page with
no heading in the family is not asked the question; a page where the face and the
fallback measure the same is left to the existing width probe, which names that
state.

## Consequences

- A first cold visit, and a hard reload, may render in the fallback faces. The
  next navigation renders in the real ones, with nothing to flip.
- A page is never invisible, and text is never re-typeset under the reader.
- The site no longer waits on a round trip per stylesheet and per font before it
  can paint, which is the larger part of the navigation cost on a connection
  with real latency.
- `make capture` and `make handbook` now refuse, by name, a run in which the page
  laid out in the fallback. That is a new refusal rather than a new pass.
- Replacing a font's bytes does not reach a returning visitor immediately; the
  day of `max-age` has to elapse, or the file is renamed.
- `src/styles/fonts.test.ts` pins the display policy, the preload set and the
  header rules, so a later edit cannot reintroduce the swap quietly.

## Links

- [ADR-0003: Use Cloudflare Workers with Static Assets over Pages](0003-workers-static-assets-over-pages.md)
- [ADR-0012: Own the Design Review Captures with a Dependency-Free CDP Client](0012-dependency-free-cdp-capture-client.md)
- [ADR-0019: Self-Host Cinzel so Heading Metrics Are Deterministic](0019-self-host-cinzel.md)
- [ADR-0020: Render the Handbook with a Sheet Box, Not With Print CSS](0020-sheet-box-renderer.md)
- `src/styles/tailwind.css`, `astro.config.mjs`, `public/_headers`
- `.opencode/lib/design-review/session.mjs` (`fontProbeScript`, `renderedWith`)
- `.opencode/lib/design-review/capture-helpers.mjs` (`assessFontReadiness`)
