export interface Feat {
  name: string;
  level: number;
  book?: string;
  abilityIncrease?: readonly string[];
  prerequisite?: string;
  youGain?: boolean | string;
  contentHtml: string;
}

export interface FeatFilterState {
  search?: string;
  ability?: string;
  book?: string;
  level?: string;
}

/**
 * The book filter's value for a feat that names no book. The dataset carries
 * such feats - ten of the 248 - and before this constant existed no named book
 * option could return them, so picking any book dropped them for good. The
 * value doubles as the option's label because the two are the same word on
 * purpose: a reader chooses the bucket by the name the card's footer prints.
 * It shares no spelling with a book code (`phb`, `hof`, `fef`, `echh`), so it
 * cannot collide with a real book.
 */
export const UNATTRIBUTED_BOOK = 'Unattributed';

export interface LevelBucket {
  value: string;
  label: string;
  matches: (level: number) => boolean;
}

export const LEVEL_BUCKETS: LevelBucket[] = [
  { value: '0', label: 'Level 0', matches: (level) => level === 0 },
  { value: '4-18', label: 'Level 4-18', matches: (level) => level >= 4 && level <= 18 },
  { value: '19', label: 'Level 19', matches: (level) => level === 19 },
  { value: '21', label: 'Level 21', matches: (level) => level === 21 },
];

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + 1);
      }
    }
  }
  return dp[m][n];
}

export function fuzzyMatch(query: string, text: string): boolean {
  if (!query) return true;
  const lowerQuery = query.toLowerCase();
  const lowerText = text.toLowerCase();
  if (lowerText.includes(lowerQuery)) return true;
  const distance = levenshtein(lowerQuery, lowerText);
  return distance <= Math.floor(query.length / 3);
}

export function matchesLevel(featLevel: number, selectedLevel: string): boolean {
  if (selectedLevel === 'All') return true;
  const bucket = LEVEL_BUCKETS.find((b) => b.value === selectedLevel);
  return bucket ? bucket.matches(featLevel) : true;
}

export function filterFeats<T extends Feat>(
  feats: readonly T[],
  state: FeatFilterState = {},
): T[] {
  const search = state.search ?? '';
  const ability = state.ability ?? 'All';
  const book = state.book ?? 'All';
  const level = state.level ?? 'All';

  return feats.filter((feat) => {
    const matchesSearch = !search || fuzzyMatch(search, feat.name);
    const matchesAbility =
      ability === 'All' ||
      (feat.abilityIncrease !== undefined && feat.abilityIncrease.includes(ability));
    const matchesBook =
      book === 'All' ||
      (book === UNATTRIBUTED_BOOK ? !feat.book : feat.book === book);
    const matchesLevelFilter = matchesLevel(feat.level, level);
    return matchesSearch && matchesAbility && matchesBook && matchesLevelFilter;
  });
}
