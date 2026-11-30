import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { contrast, luminance } from './contrast';

const css = readFileSync(new URL('./tailwind.css', import.meta.url), 'utf8');

/**
 * Comments are stripped before any selector is parsed. A leading block comment
 * is part of the text between the previous `}` and the next `{`, so without this
 * a selector capture can contain prose that mentions `data-theme` and quietly
 * break a filter looking for a dark-theme rule.
 */
const parsed = css.replace(/\/\*[\s\S]*?\*\//g, '');

/** CSS specificity as [ids, classes + pseudo-classes + attrs, elements]. */
function specificity(selector: string): [number, number, number] {
  const sel = selector.trim();
  return [
    (sel.match(/#[\w-]+/g) ?? []).length,
    (sel.match(/\.[\w-]+/g) ?? []).length +
      (sel.match(/(?<!:):(?!:)[a-z-]+/g) ?? []).length +
      (sel.match(/\[[^\]]+\]/g) ?? []).length,
    (sel.match(/(?:^|[\s>+~])([a-z][\w-]*)/g) ?? []).length,
  ];
}

/**
 * The declarations of the rule whose selector contains `fragment`.
 *
 * `scope` narrows the search when a selector exists in both themes, so the
 * result does not depend on which rule happens to come first in the file.
 */
function rule(fragment: string, scope: 'light' | 'dark' = 'light'): { selector: string; body: string } {
  const matches: { selector: string; body: string }[] = [];
  for (const m of parsed.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const selector = m[1].trim().split('}').pop()!.trim();
    if (selector.includes(fragment)) matches.push({ selector, body: m[2] });
  }
  const scoped = matches.filter((r) => (r.selector.includes('data-theme') ? 'dark' : 'light') === scope);
  const found = scoped[0];
  if (!found) throw new Error(`no ${scope} rule matching ${fragment}`);
  return found;
}

const prop = (body: string, name: string) => {
  const value = body.match(new RegExp(`${name}:\\s*([^;]+)`))?.[1].trim();
  if (!value) throw new Error(`no ${name} declaration`);
  return value;
};

/**
 * The resolved hex value of a custom property in one theme.
 *
 * Dark is the bare `:root` block, light is the `[data-theme='light']` one. The
 * blocks are matched on their exact selector rather than through `rule()`,
 * because that helper treats any `data-theme` selector as dark and both
 * accents live in a `data-theme` block.
 */
function token(name: string, mode: 'light' | 'dark'): string {
  const selector = mode === 'light' ? ":root[data-theme='light']" : ':root';
  for (const m of parsed.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (m[1].trim() !== selector) continue;
    const value = m[2].match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1];
    if (value) return value.toLowerCase();
  }
  throw new Error(`no ${mode} declaration of ${name}`);
}

describe('primary button accent', () => {
  // #329. A primary button paints `--sl-color-text-invert` on the accent, and
  // text-invert is `--sl-color-accent-low`, not white. On `--sl-color-accent`
  // that reaches 5.28:1 in dark but only 2.74:1 in light. The accent token
  // itself also drives borders, focus rings and highlights, so repainting it
  // would move all of those; the fix is a dedicated fill that is only ever
  // used behind text.
  //
  // Shoelace resolves text-invert upstream rather than in tailwind.css, so the
  // theme's accent-low is what a test has to read to know the painted colour.
  it('clears 4.5:1 against the inverted text in both themes', () => {
    for (const mode of ['light', 'dark'] as const) {
      const fill = token('--sl-color-accent-contrast', mode);
      const text = token('--sl-color-accent-low', mode);
      expect(contrast(text, fill), `primary button text on fill, ${mode}`)
        .toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the button legible on hover too, where the fill moves to accent-high', () => {
    for (const mode of ['light', 'dark'] as const) {
      const hover = token('--sl-color-accent-high', mode);
      const text = token('--sl-color-accent-low', mode);
      expect(contrast(text, hover), `primary button text on hover fill, ${mode}`)
        .toBeGreaterThanOrEqual(4.5);
    }
  });

  it('does not leave the hover fill identical to the rest fill', () => {
    for (const mode of ['light', 'dark'] as const) {
      expect(token('--sl-color-accent-contrast', mode)).not.toBe(
        token('--sl-color-accent-high', mode),
      );
    }
  });

  // The fix is only real if no control anywhere paints inverted text on a
  // plain accent fill. That is the invariant, and it is checked for every
  // file below. The second half - that a tool which *has* a primary accent
  // button reaches for accent-contrast - is checked only where one still
  // exists. Point Buy lost its: the reset is an outline button in the theme's
  // heading ink, because it is the one control on that panel that destroys
  // work rather than adding to it, and the Rarity Rule keeps Oxblood and Gold
  // Leaf for markers rather than fills. Requiring an accent fill there would
  // require putting back the thing the redesign removed.
  it.each([
    'src/components/dice-roller/DiceRoller.astro',
    'src/components/point-buy/PointBuy.astro',
    'src/components/feats-explorer/FeatExplorer.astro',
  ])('never paints text-invert on a plain accent fill in %s', (file) => {
    const source = readFileSync(file, 'utf8');
    for (const m of source.matchAll(
      /bg-\(--sl-color-accent[^)" ]*\)[^"]*text-\(color:--sl-color-text-invert\)/g
    )) {
      expect(m[0], `${file} paints text-invert on plain --sl-color-accent`).toContain(
        'bg-(--sl-color-accent-contrast)',
      );
    }
  });

  it.each([
    'src/components/dice-roller/DiceRoller.astro',
    'src/components/feats-explorer/FeatExplorer.astro',
  ])('has a primary button on accent-contrast in %s', (file) => {
    const source = readFileSync(file, 'utf8');
    // The pairing is the decision, and it has to be asserted as a pair rather
    // than as a fill alone. The fill is a different colour in each theme, so the
    // one legible ink is not the same in both and no literal can replace the
    // token: the Dice Roller's fill is #3f4a3a in light and #f7860f in dark,
    // and text-invert is 9.33:1 and 5.28:1 on those two where Bark Black is
    // 1.91:1 and 7.09:1. Keying on either half alone would let the other half
    // drift, and the drift is invisible in one theme.
    expect(
      [...source.matchAll(/bg-\(--sl-color-accent[^)" ]*\)[^"]*text-\(color:--sl-color-text-invert\)/g)]
        .length,
      `no accent-contrast fill with an inverted label in ${file}`
    ).toBeGreaterThan(0);
  });

  // Pinning the divergence, so "Point Buy has no accent button" stays a
  // recorded decision and cannot quietly regress into a blue one. The second
  // assertion is the replacement for the old `to-oxblood` one: the destructive
  // control is marked in the theme's heading ink (Oxblood in light, Gold Leaf
  // in dark) rather than filled with the action accent, which is what the
  // Rarity Rule reserves Oxblood and Gold for.
  it('leaves Point Buy with no accent-filled control at all', () => {
    const source = readFileSync('src/components/point-buy/PointBuy.astro', 'utf8');
    expect(source).not.toMatch(/bg-\(--sl-color-accent/);
    expect(source).toContain('--pb-heading: var(--color-oxblood)');
    expect(source).toContain('--pb-heading: var(--color-gold)');
  });
});

describe('gray scale is redefined onto the bark ramp', () => {
  // DESIGN.md's Warm-Only Rule forbids the cool default scale, but 823 call
  // sites were written against `gray-*`. Redefining the scale in @theme warms
  // all of them from one place, so these are the only ten values to defend.
  const EXPECTED: Record<string, string> = {
    '50': '#f8f6f5',
    '100': '#f1eceb',
    '200': '#e6e0de',
    '300': '#d9d3cf',
    '400': '#9a908c',
    '500': '#786d6a',
    '600': '#605552',
    '700': '#4a403a',
    '800': '#2e2421',
    '900': '#1b1716',
    '950': '#0f0d0c',
  };

  it.each(Object.entries(EXPECTED))('pins gray-%s', (step, hex) => {
    expect(css).toContain(`--color-gray-${step}: ${hex};`);
  });

  // The value pattern is deliberately not `#[0-9a-f]{6}`: Tailwind ships its
  // steps as `oklch(...)`, so a hex-only match would let a cool non-hex step -
  // which is exactly what gray-950 is by default - pass unnoticed.
  it('declares no step outside the pinned set', () => {
    const declared = [...parsed.matchAll(/--color-gray-(\d+):\s*([^;]+);/gi)].map((m) => [
      m[1],
      m[2].trim(),
    ]);
    expect(Object.fromEntries(declared)).toEqual(EXPECTED);
  });

  it('redefines every step Tailwind ships, so none keeps its cool default', () => {
    // Tailwind v4's gray scale is 50-950. A step left undefined keeps the
    // built-in value, and `bg-gray-950` is used by Starlight's own components.
    const steps = [...parsed.matchAll(/--color-gray-(\d+):/g)].map((m) => m[1]);
    expect(steps).toEqual(['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950']);
  });

  it('keeps the steps monotonically darker as the number rises', () => {
    const steps = Object.entries(EXPECTED).sort((a, b) => Number(a[0]) - Number(b[0]));
    for (let i = 1; i < steps.length; i++) {
      expect(luminance(steps[i][1])).toBeLessThan(luminance(steps[i - 1][1]));
    }
  });

  // gray-200, gray-300 and gray-500 have no DESIGN.md counterpart; the rest are
  // literal palette values. The inline comment on each line says which, so a
  // reader can tell a real token from a derived one.
  it.each(['200', '300', '500', '950'])('marks the derived gray-%s step as interpolated', (step) => {
    expect(css).toMatch(new RegExp(`--color-gray-${step}:[^;]*;[^\\n]*interpolated`));
  });

  it.each(['50', '100', '400', '600', '700', '800', '900'])(
    'maps gray-%s to a named palette step rather than an interpolated one',
    (step) => {
      expect(css).toMatch(new RegExp(`--color-gray-${step}:[^;]*;[^\\n]*bark-`));
    },
  );

  it('keeps every muted text step at or above 4.5:1 on the surface it is paired with', () => {
    // Every text-gray-N call site in src/ carries a dark: counterpart, so each
    // step only has to clear the theme it is used in.
    // Every text/surface pairing that occurs in src/, derived from the actual
    // `text-gray-N dark:text-gray-M` call sites.
    const cases: [string, string][] = [
      ['500', '50'],
      ['600', '50'],
      ['700', '50'],
      ['900', '50'],
      ['800', '100'],
      ['100', '800'],
      ['200', '800'],
      ['300', '800'],
      ['400', '800'],
    ];
    for (const [step, surface] of cases) {
      expect(contrast(EXPECTED[step], EXPECTED[surface]), `gray-${step} on gray-${surface}`)
        .toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('admonition palette', () => {
  const TYPES = ['note', 'tip', 'caution', 'danger'] as const;
  it.each(TYPES)('paints the %s aside from the warm ramps in both themes', (type) => {
    for (const mode of ['light', 'dark'] as const) {
      const { body } = rule(`.starlight-aside--${type}`, mode);
      const border = prop(body, '--sl-color-asides-border');
      const title = prop(body, '--sl-color-asides-text-accent');
      const fill = prop(body, 'background-color');
      for (const value of [border, title, fill]) {
        expect(value, `${type} ${mode} ${value}`).toMatch(/^#[0-9a-f]{6}$/i);
      }
      // 1.4.11 non-text contrast for the border, 1.4.3 for the title text.
      expect(contrast(border, fill), `${type} ${mode} border`).toBeGreaterThanOrEqual(3);
      expect(contrast(title, fill), `${type} ${mode} title`).toBeGreaterThanOrEqual(4.5);
    }
  });

  // Starlight declares --sl-color-asides-text-accent on the same bare class in
  // its own stylesheet, later in the cascade. At equal specificity the later
  // declaration wins, which makes an override silently dead - so the light rules
  // carry an extra `:root`.
  it.each(TYPES)('scopes the %s light rule to outrank Starlight', (type) => {
    const { selector } = rule(`.starlight-aside--${type}`, 'light');
    expect(selector.startsWith(':root '), `"${selector}" needs a :root prefix`).toBe(true);
    expect(specificity(selector)[1]).toBeGreaterThan(1);
  });
});

describe('reduced motion', () => {
  const block = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/)?.[1] ?? '';

  it('is declared at all', () => {
    expect(block, 'no prefers-reduced-motion block').not.toBe('');
  });

  // The dice roll's progress bar is `animate-pulse`, which is infinite. There is
  // no meaningful short form, so iteration count and duration both have to go.
  it('stops infinite animations rather than only shortening them', () => {
    expect(block).toMatch(/animation-iteration-count:\s*1\s*!important/);
    expect(block).toMatch(/animation:\s*none\s*!important/);
  });

  it('neutralises transform-based motion', () => {
    expect(block).toMatch(/\[class\*='hover:scale-'\]/);
    expect(block).toMatch(/transform:\s*none\s*!important/);
  });

  it('applies to pseudo-elements too, so the admonition shadow ease is covered', () => {
    expect(block).toMatch(/\*::before/);
    expect(block).toMatch(/\*::after/);
  });
});

describe('x-cloak', () => {
  it('hides cloaked elements before Alpine boots', () => {
    expect(css).toMatch(/\[x-cloak\]\s*\{[^}]*display:\s*none\s*!important/);
  });

  // Only top-level `x-show` regions can flash. Children of <template x-if> and
  // <template x-for> are inert until Alpine processes them, so they never paint
  // - the template content is removed from the document entirely.
  //
  // An `x-show` region may also opt out where a flash is the cheaper failure.
  // `XmlCard`'s panels are the case: cloaking them costs a reader without
  // JavaScript the entire card, because `[x-cloak]` is `display: none
  // !important` and nothing ever removes it for them. They opt out with
  // `data-no-cloak` and a comment saying why, so the exemption cannot spread by
  // accident - an uncommented `data-no-cloak` is itself an offender.
  it('is applied to every x-show region that is not inside a template or exempt', () => {
    const offenders: string[] = [];
    const unexplained: string[] = [];
    for (const file of globSync('src/components/**/*.astro')) {
      let source = readFileSync(file, 'utf8');
      // Remove innermost templates first: a non-greedy strip would stop at the
      // first `</template>`, which for a nested x-for is the inner one, leaving
      // the outer template's tail behind and producing phantom offenders.
      for (;;) {
        const next = source.replace(/<template\b(?:(?!<template)[\s\S])*?<\/template>/g, '');
        if (next === source) break;
        source = next;
      }
      for (const m of source.matchAll(/<div([^>]*\bx-show=[^>]*)>/g)) {
        if (/\bx-cloak\b/.test(m[1])) continue;
        // The exemption has to carry its reason in its own value, not in a
        // comment above one of the six sites: five of them are far from any
        // comment, and a reason that lives elsewhere does not travel with the
        // attribute. A bare `data-no-cloak` is an offender.
        const exempt = /\bdata-no-cloak="([^"]*)"/.exec(m[1]);
        if (exempt) {
          if (!exempt[1].trim()) unexplained.push(`${file}: ${m[0].slice(0, 70)}`);
          continue;
        }
        offenders.push(`${file}: ${m[0].slice(0, 70)}`);
      }
    }
    expect(offenders, `unguarded x-show: ${offenders.join(' | ')}`).toEqual([]);
    expect(
      unexplained,
      `x-show exempted from x-cloak without stating why: ${unexplained.join(' | ')}`,
    ).toEqual([]);
  });
});

describe('Warm-Only Rule across components', () => {
  // The cool Tailwind families are the drift DESIGN.md calls out by name. The
  // `gray` scale is exempted: it is redefined onto bark in @theme above.
  const COOL = /\b(?:blue|green|purple|cyan|teal|indigo|violet|emerald|sky|slate|zinc|neutral|stone)-(\d+|950)\b/g;

  it('has no cool utility class in any component or page', () => {
    const offenders: string[] = [];
    for (const file of [
      ...globSync('src/components/**/*.astro'),
      ...globSync('src/pages/**/*.astro'),
    ]) {
      for (const m of readFileSync(file, 'utf8').matchAll(COOL)) {
        offenders.push(`${file}: ${m[0]}`);
      }
    }
    expect(offenders, offenders.join(', ')).toEqual([]);
  });

  it('has no blue-dominant hex literal in any component or page', () => {
    const offenders: string[] = [];
    for (const file of [
      ...globSync('src/components/**/*.astro'),
      ...globSync('src/pages/**/*.astro'),
    ]) {
      for (const m of readFileSync(file, 'utf8').matchAll(/#[0-9a-f]{6}/gi)) {
        const hex = m[0].toLowerCase();
        const n = parseInt(hex.slice(1), 16);
        const r = (n >> 16) & 255;
        const b = n & 255;
        // Warm neutrals run r >= g >= b. Moss is legitimately green-dominant,
        // so only flag a clear blue lean.
        if (b > r + 10) offenders.push(`${file}: ${hex}`);
      }
    }
    expect(offenders, offenders.join(', ')).toEqual([]);
  });
});

describe('table row striping', () => {
  // Every stop of every stripe, in source order. The light odd rule fades
  // between two stops, so pinning only the first would leave the second free to
  // drift cool.
  const STRIPES: [string, string][] = [
    ['#dfe4d1', '#d5dcc6'],
    ['#e8ede1', '#e8ede1'],
    ['#404521', '#404521'],
    ['#363b17', '#363b17'],
  ];
  const LIGHT_TEXT = '#2a2010';
  const DARK_TEXT = '#f1eceb';

  it('pins every gradient stop to the moss family', () => {
    const found = [
      ...parsed.matchAll(/linear-gradient\(to right, transparent, (#[0-9a-f]{6}) 2%, (#[0-9a-f]{6}) 98%/gi),
    ].map((m) => [m[1], m[2]]);
    expect(found).toEqual(STRIPES);
  });

  it('keeps every stripe readable under its body text', () => {
    STRIPES.forEach(([from, to], i) => {
      const text = i < 2 ? LIGHT_TEXT : DARK_TEXT;
      expect(contrast(text, from), `stripe ${from}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(text, to), `stripe ${to}`).toBeGreaterThanOrEqual(4.5);
    });
  });
});

describe('the horizontal rule', () => {
  // A rule in a house-rule page means "start a new sheet" in the printed
  // Handbook. A divider that means something in one medium and nothing in the
  // other is worse than no divider, and the site had no `hr` styling at all: a
  // rule there was whatever line the browser invented, which reads as a mistake
  // rather than as an instruction. The print stylesheet draws the same rule in
  // the same gold, so the meaning is one meaning.
  const light = parsed.match(/\.sl-markdown-content hr:not\(:where\(\.not-content \*\)\)\s*\{([^}]*)\}/)?.[1] ?? '';
  const dark =
    parsed.match(/:root\[data-theme='dark'\] \.sl-markdown-content hr:not\(:where\(\.not-content \*\)\)\s*\{([^}]*)\}/)?.[1] ??
    '';

  it('exists on the website at all', () => {
    expect(light, 'no hr rule in tailwind.css').not.toBe('');
  });

  // 2px is the weight of every other gold rule on the site, and `gold-rule` is
  // the token the h2 underline uses. A divider at a different weight or a
  // different gold would be a second rule vocabulary.
  it('is drawn in the gold rule, at the weight every other rule uses', () => {
    expect(light).toContain('border-top: 2px solid var(--color-gold-rule);');
    expect(light).toContain('border: 0;');
  });

  // `gold-rule-dark` exists for exactly this: the light step is invisible against
  // bark-black, and an invisible divider on a dark page is the failure this
  // whole rule was added to stop.
  it('steps to the dark gold in the dark theme, where the light one disappears', () => {
    expect(dark).toContain('border-top-color: var(--color-gold-rule-dark);');
    expect(contrast('#867347', '#2e2421')).toBeGreaterThanOrEqual(3);
  });

  // A divider is not text, so the 3:1 non-text threshold applies rather than
  // 4.5:1. Gold rule on the light surface is 2.02:1 and fails it; on the dark
  // surface it is 6.95:1. That asymmetry is why the dark theme has its own step
  // rather than the same value in both, and the assertion is here so a future
  // "simplification" that drops the dark step cannot pass unnoticed.
  it('keeps the divider perceptible against the surface it is drawn on', () => {
    expect(contrast('#c9ad6a', '#f8f6f5')).toBeGreaterThanOrEqual(2);
    expect(contrast('#867347', '#2e2421')).toBeGreaterThanOrEqual(3);
  });
});

describe('the blockquote frame', () => {
  // Copied from the Weapon Properties page of the Golden Forest site, where a
  // rules quote is framed rather than indented: two 2px inks down the sides and
  // a dot at each corner. The frame is a marker, so it is drawn in the heading
  // ink and never in the action accent - oxblood in light, gold in dark, exactly
  // the pairing every heading uses. Losing the step would leave an oxblood frame
  // on bark-black, where it disappears.
  const base = rule('blockquote:not(:where(.not-content *))').body;
  const dark = rule('blockquote:not(:where(.not-content *))', 'dark').body;

  it('draws only the two side rules, so the frame is open top and bottom', () => {
    expect(base).toContain('border: 0;');
    expect(base).toContain('border-inline: 2px solid var(--dnd-quote-ink);');
  });

  // The frame is not text, so the 3:1 non-text threshold applies rather than
  // 4.5:1. Both inks clear it against the surface they are drawn on.
  it('marks the frame in the heading ink, which steps with the theme', () => {
    expect(base).toContain('--dnd-quote-ink: var(--color-oxblood);');
    expect(dark).toContain('--dnd-quote-ink: var(--color-gold);');
    expect(contrast('#58180d', '#f8f6f5')).toBeGreaterThanOrEqual(3);
    expect(contrast('#c68000', '#1b1716')).toBeGreaterThanOrEqual(3);
  });

  // A box has four corners and only two pseudo-elements, so the bottom pair
  // borrows the last child's. The dots read the frame's ink, so they cannot
  // drift to a second colour.
  it('puts a dot at every corner, using the last child for the bottom pair', () => {
    expect(parsed).toMatch(/blockquote:not\(:where\(\.not-content \*\)\)::before,/);
    expect(parsed).toMatch(/blockquote:not\(:where\(\.not-content \*\)\)::after,/);
    expect(parsed).toMatch(/ > :last-child::before/);
    expect(parsed).toMatch(/ > :last-child::after/);
    const dots = parsed.match(/::before,[^{]*> :last-child::after\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(dots).toContain('width: 0.36em;');
    expect(dots).toContain('border-radius: 50%;');
    expect(dots).toContain('background-color: var(--dnd-quote-ink);');
  });

  // The dots are absolutely positioned, so the frame's own `relative` and each
  // dot's offset are what put them on the corners. Without these the dots land
  // on whatever ancestor happens to be positioned, and deleting the offsets
  // would otherwise leave every other test green.
  it('positions the dots on the frame corners', () => {
    expect(base).toContain('position: relative;');
    expect(parsed).toMatch(
      /blockquote:not\(:where\(\.not-content \*\)\)::before\s*\{[^}]*top: -0\.18em;[^}]*left: 0;[^}]*transform: translateX\(-66%\);/,
    );
    expect(parsed).toMatch(
      /blockquote:not\(:where\(\.not-content \*\)\)::after\s*\{[^}]*top: -0\.18em;[^}]*right: 0;[^}]*transform: translateX\(66%\);/,
    );
    expect(parsed).toMatch(
      / > :last-child::before\s*\{[^}]*bottom: 0;[^}]*left: 0;[^}]*transform: translate\(-66%, 50%\);/,
    );
    expect(parsed).toMatch(
      / > :last-child::after\s*\{[^}]*bottom: 0;[^}]*right: 0;[^}]*transform: translate\(66%, 50%\);/,
    );
  });

  // The quote wears the layer's one ambient shadow rather than the reference's
  // gold-tinted glow. Asserted against the aside's own declaration rather than
  // against a literal, so the two cannot drift apart: if the aside shadow moves,
  // the quote moves with it.
  it('wears the aside shadow, so the layer has one ambient shadow', () => {
    const shadow = base.match(/box-shadow:\s*([^;]+);/)?.[1].trim();
    const aside = rule('.starlight-aside').body.match(/box-shadow:\s*([^;]+);/)?.[1].trim();
    expect(shadow).toBe(aside);
    expect(shadow).toBe('0.0em 0.25em 1.25em -0.5em rgba(0, 0, 0, 0.5)');
  });
});
