import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * ADR-0019: the display face is served from the repository, not a CDN.
 *
 * The failure this guards against is the silent one. A heading rendered in the
 * declared fallback rather than in Cinzel is a different set of advances, and
 * therefore a different line length and a different heading height, and
 * nothing about that is visible. These assertions are about the declaration
 * being genuinely local and complete; whether the browser then really loaded
 * the face is `make capture`'s font gate, which is the only thing that can
 * answer that.
 */

const repoRoot = new URL('../../', import.meta.url);
const css = readFileSync(new URL('./tailwind.css', import.meta.url), 'utf8');
const astroConfig = readFileSync(fileURLToPath(new URL('../../astro.config.mjs', import.meta.url)), 'utf8');

/** Every `@font-face` block's family, src, weight, style and display declarations. */
function fontFaces(): { family: string; src: string; weight: string; style: string; display: string }[] {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...stripped.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => ({
    family: body.match(/font-family:\s*'([^']+)'/)?.[1] ?? '',
    src: body.match(/url\(([^)]+)\)/)?.[1].trim().replace(/^['"]|['"]$/g, '') ?? '',
    weight: body.match(/font-weight:\s*([^;]+);/)?.[1].trim() ?? '',
    style: body.match(/font-style:\s*([^;]+);/)?.[1].trim() ?? '',
    display: body.match(/font-display:\s*([^;]+);/)?.[1].trim() ?? '',
  }));
}

/**
 * The weights a `font-weight` declaration covers.
 *
 * A range (`400 700`, the variable font's axis bounds) covers every value
 * between its ends, so the two spellings have to mean the same thing here.
 */
function weightsCover(weight: string, target: number): boolean {
  const parts = weight.split(/\s+/).map(Number);
  return parts.length === 1
    ? parts[0] === target
    : parts.every(Number.isFinite) && parts[0] <= target && target <= parts[1];
}

const faces = fontFaces();
const cinzel = faces.filter((face) => face.family === 'Cinzel');

/** The vendored file a face's `src` points at, resolved against `public/`. */
function vendoredPath(src: string): string {
  const relative = src.split(/[?#]/)[0];
  return fileURLToPath(new URL(`public${relative}`, repoRoot));
}

describe('vendored display face', () => {
  it('declares Cinzel from the site stylesheet, not from a remote stylesheet', () => {
    expect(cinzel.length).toBeGreaterThan(0);
    for (const face of cinzel) {
      expect(face.src).toMatch(/^\/fonts\//);
    }
  });

  it('covers both weights the CDN serves, and adds no italic', () => {
    expect(cinzel.filter((face) => weightsCover(face.weight, 400))).not.toEqual([]);
    expect(cinzel.filter((face) => weightsCover(face.weight, 700))).not.toEqual([]);
    expect(cinzel.filter((face) => face.style === 'italic')).toEqual([]);
  });

  it('has every declared source present in public/fonts', () => {
    // An unparsed `src` must not read as a pass: an empty src resolves to the
    // public directory itself, which of course exists.
    for (const face of faces) {
      expect({ family: face.family, src: face.src }).toEqual({
        family: face.family,
        src: expect.stringMatching(/^\/fonts\/\S/),
      });
      expect({ src: face.src, exists: existsSync(vendoredPath(face.src)) }).toEqual({
        src: face.src,
        exists: true,
      });
    }
  });

  it('keeps the fallback chain the ADR declined to change', () => {
    expect(css).toContain("--sl-font-heading: 'Cinzel', 'Bookinsanity', Georgia, serif;");
  });

  it('refuses the late swap: every face is font-display: optional', () => {
    // `swap` is what produced the flicker: Starlight is a multi-page site, so
    // every sidebar click is a new document that starts with no face loaded,
    // and `swap` repaints the page in the real face as soon as it lands. With
    // `optional` a cold view may keep the fallback and a warm one renders in
    // the face from the first layout, but the page never re-renders under the
    // reader. ADR-0026. An accidental `swap` here is a silent regression, so it
    // is asserted rather than left to the comment above the declarations.
    expect(faces.length).toBeGreaterThan(0);
    expect(faces.filter((face) => face.display !== 'optional')).toEqual([]);
  });

  it('preloads the faces a first paint needs, and only declared URLs', () => {
    // A preload whose href is not byte-identical to the `src` the stylesheet
    // requests is discarded by the browser, which then fetches the face a
    // second time. Nothing errors and the page looks correct, so nothing else
    // would notice.
    //
    // The table face belongs in this list, not beside it. Under
    // `font-display: optional` a face discovered at table and aside layout is
    // discovered too late and the document keeps the fallback permanently:
    // measured at 481.30px against a generic serif's 481.30px while the file
    // itself measures 487px, with `document.fonts.check()` reporting the face
    // as loaded the whole time. Preloading it is what makes the table paint in
    // ScalySans rather than in Bookinsanity.
    const preloaded = [...astroConfig.matchAll(/rel:\s*'preload'[\s\S]*?href:\s*'([^']+)'/g)].map(
      ([, href]) => href,
    );
    const declared = new Set(faces.map((face) => face.src));

    expect(preloaded).toEqual([
      '/fonts/Cinzel.woff2',
      '/fonts/Bookinsanity.woff2',
      '/fonts/Bookinsanity Bold.woff2',
      '/fonts/Scaly Sans.woff2',
      '/fonts/Scaly Sans Bold.woff2',
    ]);
    for (const href of preloaded) {
      expect({ href, declared: declared.has(href) }).toEqual({ href, declared: true });
    }
  });

  it('preloads every face as a font, with the attribute that makes the browser reuse it', () => {
    // Read each attrs object up to its closing brace rather than pinning the
    // indentation: a reformat must not be able to stop this test seeing a
    // preload, and a regression must not be able to hide behind it.
    const blocks = astroConfig
      .split("rel: 'preload'")
      .slice(1)
      .map((rest) => rest.slice(0, rest.indexOf('}')));
    expect(blocks).toHaveLength(5);
    for (const block of blocks) {
      expect(block).toMatch(/as:\s*'font'/);
      expect(block).toMatch(/type:\s*'font\/woff2'/);
      // A font request is always a CORS request, so a preload without it can
      // never match and is fetched twice instead.
      expect(block).toMatch(/crossorigin:\s*'anonymous'/);
    }
  });
});

describe('print document', () => {
  const printDocument = readFileSync(
    new URL('../layouts/PrintDocument.astro', import.meta.url),
    'utf8',
  );

  it('preloads every face it prints in, because optional will not swap one in later', () => {
    // The print route is not a Starlight page, so it does not inherit the site's
    // head. It is also laid out in one pass to find the sheet boundaries, so a
    // bold or italic face needed only deep in a chapter is part of its first
    // layout. With only the display face preloaded, the book came out one sheet
    // longer than the same book rendered with `swap`: the fallback was in the
    // pagination. Preloading the whole set made the two identical.
    const preloaded = [...printDocument.matchAll(/'([^']+\.woff2)'/g)].map(([, file]) => file);
    const declared = faces.map((face) => face.src.replace(/^\/fonts\//, ''));

    expect(preloaded.sort()).toEqual(declared.sort());
  });
});

describe('asset cache headers', () => {
  const headers = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8');

  it('keeps the content-hashed build output without a revalidation round trip', () => {
    // Workers static assets defaults to `max-age=0, must-revalidate` on every
    // file. That is right for a hand-written asset and wrong for a hashed one:
    // the browser spends a round trip asking a question whose answer is in the
    // filename, before it can paint.
    expect(headers).toMatch(/\n\/_astro\/\*\n {2}Cache-Control: [^\n]*immutable/);
  });

  it('gives the font faces a browser lifetime, because a new document starts without one', () => {
    // With max-age=0 the first paint of a new document cannot use a cached
    // face until the check completes, so the page renders in the fallback.
    // `stale-while-revalidate` is the part that makes a replaced file land
    // without blocking a paint.
    expect(headers).toMatch(
      /\n\/fonts\/\*\n {2}Cache-Control: [^\n]*max-age=86400[^\n]*stale-while-revalidate=/,
    );
  });
});

describe('site head', () => {
  it('carries no Google Fonts reference at all', () => {
    for (const host of ['fonts.googleapis.com', 'fonts.gstatic.com']) {
      expect({ host, inConfig: astroConfig.includes(host) }).toEqual({ host, inConfig: false });
    }
  });

  it('declares no remote stylesheet or preconnect in the head', () => {
    const head = astroConfig.match(/\bhead:\s*\[([\s\S]*?)\n {6}\],/)?.[1] ?? '';
    expect(head).not.toBe('');
    const remoteTags = [...head.matchAll(/href:\s*'([^']+)'/g)].map(([, href]) => href);
    expect(remoteTags.filter((href) => /^https?:\/\//.test(href))).toEqual([]);
  });
});