import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoBalanceEditionTo60Seconds,
  buildFullNarrationText,
  buildTimedSegments,
  countWords,
  estimateDurationSeconds,
  findActiveStoryIndexAtTime,
  formatExportScript,
  formatTimecode,
  getTotalScriptStats,
  moveSelectedStory,
  swapCandidateIntoSlot,
  validateCurationInput,
} from './curation';
import { SEED_EDITIONS } from '../data/seedEdition';

test('countWords handles spacing and empty strings', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   '), 0);
  assert.equal(countWords('Five high-signal stories today.'), 4);
});

test('formatTimecode formats seconds into MM:SS', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(9), '00:09');
  assert.equal(formatTimecode(60), '01:00');
  assert.equal(formatTimecode(75), '01:15');
});

test('seed edition builds 7 timed segments around 60 seconds and includes 10 shortlist candidates', () => {
  const edition = SEED_EDITIONS[0];
  assert.equal(edition.shortlist?.length, 10);
  const segments = buildTimedSegments(edition, 1.0);
  assert.equal(segments.length, 7);
  assert.equal(segments[0].kind, 'intro');
  assert.equal(segments[1].storyIndex, 0);
  assert.equal(segments[5].storyIndex, 4);
  assert.equal(segments[6].kind, 'outro');

  const stats = getTotalScriptStats(edition, 1.0);
  assert.ok(stats.totalSeconds >= 55 && stats.totalSeconds <= 63, `Expected ~60s, got ${stats.totalSeconds}s`);
  assert.equal(stats.withinTargetWindow, true);
});

test('playback speed scales segment duration cleanly', () => {
  const normal = estimateDurationSeconds(155, 1.0);
  const fast = estimateDurationSeconds(155, 1.25);
  assert.equal(normal, 60);
  assert.ok(fast < normal);
});

test('findActiveStoryIndexAtTime tracks active story across timecodes', () => {
  const segments = buildTimedSegments(SEED_EDITIONS[0], 1.0);
  assert.equal(findActiveStoryIndexAtTime(segments, 0), -1);
  assert.equal(findActiveStoryIndexAtTime(segments, segments[1].startSec + 1), 0);
  assert.equal(findActiveStoryIndexAtTime(segments, segments[3].startSec + 1), 2);
  assert.equal(findActiveStoryIndexAtTime(segments, segments[6].startSec + 1), -1);
});

test('formatExportScript includes edition metadata and all 5 stories', () => {
  const exported = formatExportScript(SEED_EDITIONS[0], 1.0);
  assert.match(exported, /SIGNAL FIVE — EDITION #148/);
  assert.match(exported, /STORY 01/);
  assert.match(exported, /STORY 05/);
  assert.ok(buildFullNarrationText(SEED_EDITIONS[0]).length > 200);
});

test('validateCurationInput enforces minimum notes length in notes mode', () => {
  const shortRes = validateCurationInput({
    mode: 'notes',
    focusTopic: 'Agents',
    rawNotes: 'too short',
  });
  assert.equal(shortRes.valid, false);
  assert.ok(shortRes.error);

  const liveRes = validateCurationInput({
    mode: 'live',
    focusTopic: 'Open Weights',
    rawNotes: '',
  });
  assert.equal(liveRes.valid, true);
});

test('swapCandidateIntoSlot replaces story in target slot and normalizes ordinal prefix', () => {
  const edition = SEED_EDITIONS[0];
  const reserveCandidate = edition.shortlist!.find((c) => !c.selected)!;
  const updated = swapCandidateIntoSlot(edition, reserveCandidate.id, 2);

  assert.equal(updated.stories.length, 5);
  assert.equal(updated.stories[1].id, reserveCandidate.id);
  assert.equal(updated.stories[1].rank, 2);
  assert.match(updated.stories[1].scriptLine, /^Second,/);
  assert.doesNotMatch(updated.stories[1].scriptLine, /^Second,\s+next,/i);
});

test('moveSelectedStory reorders stories and updates spoken ordinal prefixes', () => {
  const edition = SEED_EDITIONS[0];
  const firstId = edition.stories[0].id;
  const moved = moveSelectedStory(edition, firstId, 1);

  assert.equal(moved.stories[1].id, firstId);
  assert.match(moved.stories[0].scriptLine, /^First,/);
  assert.match(moved.stories[1].scriptLine, /^Second,/);
});

test('autoBalanceEditionTo60Seconds tightens overly long scripts toward 60s window', () => {
  const bloated = {
    ...SEED_EDITIONS[0],
    introLine: 'Welcome back everyone to another really long and noticeably extended daily briefing on artificial intelligence.',
    stories: SEED_EDITIONS[0].stories.map((st) => ({
      ...st,
      scriptLine: `${st.scriptLine} Furthermore, this currently provides significantly more context that noticeably extends the spoken narration well beyond sixty seconds.`,
    })),
  };
  const before = getTotalScriptStats(bloated, 1.0);
  assert.ok(before.totalSeconds > 70);

  const balanced = autoBalanceEditionTo60Seconds(bloated, 1.0);
  const after = getTotalScriptStats(balanced, 1.0);
  assert.ok(after.totalSeconds <= 63, `Expected <= 63s after balancing, got ${after.totalSeconds}s`);
  assert.ok(after.totalSeconds >= 50);
});
