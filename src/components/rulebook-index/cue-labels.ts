// Cue copy for the site index.
//
// The four cues are the same `RulebookCue` values the rulebook model already
// carries, so the labels live in one place instead of being repeated in the
// view's markup.
import type { RulebookCue } from './rulebook-parts';

export const CUE_LABEL: Record<RulebookCue, string> = {
	build: 'Character creation',
	table: 'At the table',
	lookup: 'Lookup',
	session: 'Between sessions',
};
