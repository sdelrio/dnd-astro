import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { BOOKS, extractFeats, markdownToHtml } from './extract-feats.js';

interface ParsedFeat {
  name: string;
  level: number;
  book?: string;
  abilityIncrease?: string[];
  prerequisite?: string;
  youGain?: boolean | string;
  category: string;
  contentHtml: string;
}

function parse(content: string): ParsedFeat[] {
  return extractFeats(content) as ParsedFeat[];
}

function feat(attributes: string, body: string): string {
  return `<Feat ${attributes}>\n${body}\n</Feat>`;
}

describe('markdownToHtml', () => {
  it('converts paragraphs separated by blank lines', () => {
    expect(markdownToHtml('First paragraph.\n\nSecond paragraph.')).toBe(
      '<p>First paragraph.</p><p>Second paragraph.</p>',
    );
  });

  it('converts unordered lists, including bold-italic labels and nested lists', () => {
    const html = markdownToHtml(
      '+ _**Parent.**_ Parent text.\n  + _**Child.**_ Child text.\n  + Second child.',
    );
    expect(html).toContain('<ul>');
    expect(html).toContain('<li><em><strong>Parent.</strong></em> Parent text.');
    expect(html).toContain('<ul><li><em><strong>Child.</strong></em> Child text.</li>');
    expect(html).toContain('<li>Second child.</li>');
  });

  it('converts bold, italic, combined emphasis, and inline code', () => {
    const html = markdownToHtml(
      'A **bold** word, an *italic* word, _**both.**_, and `inline <code>` here.',
    );
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>italic</em>');
    expect(html).toContain('<em><strong>both.</strong></em>');
    expect(html).toContain('<code>inline &lt;code&gt;</code>');
  });

  it('converts #### headings and pipe tables, dropping the separator row', () => {
    const html = markdownToHtml(
      '#### Fast Crafting\n\n| Artisan\'s Tools | Crafted Gear |\n|:---:|---|\n| Carpenter\'s Tools | Ladder, Tinderbox |',
    );
    expect(html).toContain('<h4>Fast Crafting</h4>');
    expect(html).toContain('<div class="fx-table-wrap"><table>');
    expect(html).toContain("<thead><tr><th>Artisan's Tools</th><th>Crafted Gear</th></tr></thead>");
    expect(html).toContain("<tbody><tr><td>Carpenter's Tools</td><td>Ladder, Tinderbox</td></tr></tbody>");
    expect(html).not.toContain(':---:');
  });

  it('escapes source text instead of treating it as markup', () => {
    const html = markdownToHtml('5 < 6 & 7 > 3 <script>alert(1)</script>');
    expect(html).toBe(
      '<p>5 &lt; 6 &amp; 7 &gt; 3 &lt;script&gt;alert(1)&lt;/script&gt;</p>',
    );
  });

  it('keeps indented continuation paragraphs with their list item', () => {
    const html = markdownToHtml(
      '+ _**First.**_ First text.\n\n  Second paragraph.\n+ _**Next.**_ Next text.',
    );
    expect(html).toContain(
      '<li><em><strong>First.</strong></em> First text.<p>Second paragraph.</p></li>',
    );
    expect(html).toContain('<li><em><strong>Next.</strong></em> Next text.</li>');
  });
});

describe('extractFeats', () => {
  it('captures the complete body without truncating it', () => {
    const long = 'Long rule text. '.repeat(30).trim();
    const [parsed] = parse(
      feat('name="Long Feat" level={4} book="phb"', long),
    );
    expect(parsed.name).toBe('Long Feat');
    expect(parsed.level).toBe(4);
    expect(parsed.book).toBe('phb');
    expect(parsed.contentHtml).toContain(long);
    expect(parsed.contentHtml.length).toBeGreaterThan(400);
    expect(parsed.contentHtml).not.toContain('...');
  });

  it('parses youGain false, quoted strings, empty strings, and absent props', () => {
    const content = [
      feat('name="False Feat" level={0} book="phb" youGain={false}', 'Body.'),
      feat('name="Custom Feat" level={4} book="phb" youGain="You gain a full custom sentence."', 'Body.'),
      feat('name="Empty Feat" level={4} book="phb" youGain=""', 'Body.'),
      feat('name="Default Feat" level={4} book="phb"', 'Body.'),
    ].join('\n');

    const feats = parse(content);
    expect(feats.map((f) => f.youGain)).toEqual([
      false,
      'You gain a full custom sentence.',
      '',
      undefined,
    ]);
    expect('youGain' in feats[3]).toBe(false);
  });

  it('parses metadata across multi-line Feat props', () => {
    const content = feat(
      'name="Active Example"\nlevel={4}\nprerequisite="Charisma 13+"\nabilityIncrease={["Wisdom","Intelligence"]}\nyouGain="A custom intro."\nbook="au"',
      '+ _**Thing.**_ Does a thing.',
    );
    const [parsed] = parse(content);
    expect(parsed).toMatchObject({
      name: 'Active Example',
      level: 4,
      prerequisite: 'Charisma 13+',
      abilityIncrease: ['Wisdom', 'Intelligence'],
      youGain: 'A custom intro.',
      book: 'au',
      category: 'General',
    });
    expect(parsed.contentHtml).toBe('<ul><li><em><strong>Thing.</strong></em> Does a thing.</li></ul>');
  });
});

describe('the committed feat dataset', () => {
  const source = readFileSync(
    new URL('../src/components/feats-explorer/feat-data.js', import.meta.url),
    'utf8',
  );
  const { BOOKS: dataBooks, FEATS } = parseDataset(source);

  it('maps every book code, including Arcana Unleashed', () => {
    expect(BOOKS.au).toBe('Arcana Unleashed');
    expect(dataBooks).toMatchObject(BOOKS);
  });

  it('contains all 248 source feats, including the 29 Arcana Unleashed feats', () => {
    expect(FEATS).toHaveLength(248);
    expect(FEATS.filter((f) => f.book === 'au')).toHaveLength(29);
    expect(FEATS.find((f) => f.name === 'Arcane Artist')?.book).toBe('au');
  });

  it('gives every feat non-empty escaped HTML content', () => {
    for (const f of FEATS) {
      expect(typeof f.contentHtml, f.name).toBe('string');
      expect(f.contentHtml.trim().length, f.name).toBeGreaterThan(0);
      expect(f.contentHtml, f.name).not.toContain('<Feat');
    }
    const crafter = FEATS.find((f) => f.name === 'Crafter')!;
    expect(crafter.contentHtml).toContain('<h4>Fast Crafting</h4>');
    expect(crafter.contentHtml).toContain('<div class="fx-table-wrap"><table>');
  });

  it('no longer carries malformed youGain values', () => {
    for (const f of FEATS) {
      expect(f.youGain, f.name).not.toBe('{false}');
      if (typeof f.youGain === 'string') {
        expect(f.youGain, f.name).not.toBe('You');
        expect(f.youGain, f.name).not.toBe('Your');
      }
    }
  });
});

function parseDataset(source: string): {
  BOOKS: Record<string, string>;
  FEATS: ParsedFeat[];
} {
  const books = source.match(/export const BOOKS = (\{[\s\S]*?\});/);
  const feats = source.match(/export const FEATS = (\[[\s\S]*\]);/);
  if (!books || !feats) throw new Error('feat-data.js is missing its exports');
  return { BOOKS: JSON.parse(books[1]), FEATS: JSON.parse(feats[1]) };
}
