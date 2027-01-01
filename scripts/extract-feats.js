import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FEATS_PATH = resolve(__dirname, '../../golden-forest/docs/Games/DnD/feats.md');
const OUTPUT_PATH = resolve(__dirname, '../src/components/feats-explorer/feat-data.js');

export const BOOKS = {
  phb: "Player's Handbook",
  hof: "Heroes of Faerûn",
  fef: "Fifth Edition Feats",
  echh: "Epic Characters & Heroes Handbook",
  au: "Arcana Unleashed"
};

export const ABILITIES = ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'];

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function inlineMarkdown(text) {
  const pattern = /`([^`]+)`|_\*\*([^*\n]+?)\*\*\*?_|\*\*_([^_\n]+?)_\*\*|\*\*([^*\n]+?)\*\*|__([^_\n]+?)__|\*([^*\n]+?)\*|_([^_\n]+?)_/g;
  let result = '';
  let last = 0;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    result += escapeHtml(text.slice(last, match.index));
    if (match[1] !== undefined) {
      result += `<code>${escapeHtml(match[1])}</code>`;
    } else if (match[2] !== undefined) {
      result += `<em><strong>${escapeHtml(match[2])}</strong></em>`;
    } else if (match[3] !== undefined) {
      result += `<strong><em>${escapeHtml(match[3])}</em></strong>`;
    } else if (match[4] !== undefined) {
      result += `<strong>${escapeHtml(match[4])}</strong>`;
    } else if (match[5] !== undefined) {
      result += `<strong>${escapeHtml(match[5])}</strong>`;
    } else if (match[6] !== undefined) {
      result += `<em>${escapeHtml(match[6])}</em>`;
    } else {
      result += `<em>${escapeHtml(match[7])}</em>`;
    }
    last = pattern.lastIndex;
  }
  result += escapeHtml(text.slice(last));
  return result;
}

function indentOf(line) {
  return (line.match(/^\s*/) || [''])[0].length;
}

function splitTableRow(row) {
  let text = row.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|')) text = text.slice(0, -1);
  return text.split('|').map((cell) => cell.trim());
}

function isSeparatorRow(row) {
  const cells = splitTableRow(row);
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));
}

function parseTable(lines, start) {
  const rows = [];
  let i = start;
  while (i < lines.length && /^\s*\|/.test(lines[i])) {
    rows.push(lines[i]);
    i += 1;
  }
  const header = splitTableRow(rows[0]);
  const bodyStart = rows[1] && isSeparatorRow(rows[1]) ? 2 : 1;
  const renderRow = (cells, tag) =>
    `<tr>${cells.map((cell) => `<${tag}>${inlineMarkdown(cell)}</${tag}>`).join('')}</tr>`;
  const bodyRows = rows
    .slice(bodyStart)
    .map((row) => renderRow(splitTableRow(row), 'td'))
    .join('');
  const html = `<div class="fx-table-wrap"><table><thead>${renderRow(header, 'th')}</thead><tbody>${bodyRows}</tbody></table></div>`;
  return { html, i };
}

function parseList(lines, start, baseIndent) {
  const itemPattern = /^(\s*)([-+*])\s+(.*)$/;
  let html = '<ul>';
  let i = start;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j += 1;
      if (j < lines.length) {
        const next = lines[j];
        const nextIndent = indentOf(next);
        if ((itemPattern.test(next) && nextIndent === baseIndent) || nextIndent >= baseIndent + 2) {
          i = j;
          continue;
        }
      }
      break;
    }

    const match = line.match(itemPattern);
    if (!match || match[1].length !== baseIndent) break;

    let itemHtml = inlineMarkdown(match[3]);
    i += 1;

    while (i < lines.length) {
      if (!lines[i].trim()) {
        let j = i + 1;
        while (j < lines.length && !lines[j].trim()) j += 1;
        if (j < lines.length && indentOf(lines[j]) >= baseIndent + 2) {
          i = j;
          continue;
        }
        break;
      }
      const lineIndent = indentOf(lines[i]);
      if (lineIndent < baseIndent + 2) break;
      if (/^\s*[-+*]\s+/.test(lines[i])) {
        const nested = parseList(lines, i, lineIndent);
        itemHtml += nested.html;
        i = nested.i;
        continue;
      }
      const paragraph = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        indentOf(lines[i]) >= baseIndent + 2 &&
        !/^\s*[-+*]\s+/.test(lines[i])
      ) {
        paragraph.push(lines[i].trim());
        i += 1;
      }
      itemHtml += `<p>${inlineMarkdown(paragraph.join(' '))}</p>`;
    }

    html += `<li>${itemHtml}</li>`;
  }

  html += '</ul>';
  return { html, i };
}

/**
 * Convert the Markdown subset present in golden-forest's feats.md to escaped
 * HTML at extraction time. The source is trusted repository content, but its
 * text is still escaped so an ampersand or angle bracket in a feat's rules
 * text cannot become markup.
 */
export function markdownToHtml(markdown) {
  const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    if (!lines[i].trim()) {
      i += 1;
      continue;
    }

    const trimmed = lines[i].trim();
    if (/^#{4}\s+/.test(trimmed)) {
      blocks.push(`<h4>${inlineMarkdown(trimmed.replace(/^#{4}\s+/, ''))}</h4>`);
      i += 1;
      continue;
    }

    if (/^\s*\|/.test(lines[i])) {
      const table = parseTable(lines, i);
      blocks.push(table.html);
      i = table.i;
      continue;
    }

    if (/^\s*[-+*]\s+/.test(lines[i])) {
      const list = parseList(lines, i, indentOf(lines[i]));
      blocks.push(list.html);
      i = list.i;
      continue;
    }

    const paragraph = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(?:#{1,6}\s|\s*\|)/.test(lines[i]) &&
      !/^\s*[-+*]\s+/.test(lines[i])
    ) {
      paragraph.push(lines[i].trim());
      i += 1;
    }
    blocks.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`);
  }

  return blocks.join('');
}

/**
 * Parse the `youGain` prop as authored in feats.md: a JSX boolean expression
 * (`{false}`) or a double-quoted string. Absent stays undefined so the modal
 * can apply the source Feat component's default intro.
 */
export function parseYouGain(propsString) {
  const match = propsString.match(/\byouGain=(\{(?:true|false)\}|"[^"]*")/);
  if (!match) return undefined;
  const raw = match[1];
  if (raw === '{false}') return false;
  if (raw === '{true}') return true;
  return raw.slice(1, -1);
}

export function extractFeats(content) {
  const feats = [];
  const featRegex = /<Feat\s+([^>]+)>/g;
  let match;

  while ((match = featRegex.exec(content)) !== null) {
    const propsString = match[1];
    const feat = {};

    const nameMatch = propsString.match(/name="([^"]+)"/);
    if (nameMatch) {
      feat.name = nameMatch[1];
    }

    const levelMatch = propsString.match(/level=\{?(\d+)\}?/);
    if (levelMatch) {
      feat.level = parseInt(levelMatch[1], 10);
    }

    const bookMatch = propsString.match(/book="([^"]+)"/);
    if (bookMatch) {
      feat.book = bookMatch[1];
    }

    const abilityMatch = propsString.match(/abilityIncrease=\{?\[([^\]]*)\]\}?/);
    if (abilityMatch) {
      const abilities = abilityMatch[1].split(',').map((a) => a.trim().replace(/"/g, ''));
      feat.abilityIncrease = abilities;
    }

    const prereqMatch = propsString.match(/prerequisite="([^"]+)"/);
    if (prereqMatch) {
      feat.prerequisite = prereqMatch[1];
    }

    const youGain = parseYouGain(propsString);
    if (youGain !== undefined) {
      feat.youGain = youGain;
    }

    feat.category = feat.level === 0 ? 'Origin' : 'General';

    const bodyStart = match.index + match[0].length;
    const bodyEnd = content.indexOf('</Feat>', bodyStart);
    const body = bodyEnd === -1 ? '' : content.slice(bodyStart, bodyEnd);
    feat.contentHtml = markdownToHtml(body);

    feats.push(feat);
  }

  return feats;
}

export function generateOutput(feats) {
  return `// Auto-generated by extract-feats.js
// Do not edit manually

export const BOOKS = ${JSON.stringify(BOOKS, null, 2)};

export const ABILITIES = ${JSON.stringify(ABILITIES, null, 2)};

export const FEATS = ${JSON.stringify(feats, null, 2)};
`;
}

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  try {
    const content = readFileSync(FEATS_PATH, 'utf8');
    const feats = extractFeats(content);
    const output = generateOutput(feats);
    writeFileSync(OUTPUT_PATH, output, 'utf8');
    console.log(`Extracted ${feats.length} feats to ${OUTPUT_PATH}`);
  } catch (error) {
    console.error('Error extracting feats:', error);
    process.exit(1);
  }
}
