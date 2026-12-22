import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_EDITIONS } from '../data/seedEdition';
import { buildTimedSegments } from './curation';
import {
  getScaledTimelineTime,
  getVideoFrameState,
  hitTestTimelinePosition,
} from './videoStoryboard';

test('getVideoFrameState resolves active story, caption chunk, and chapter fills', () => {
  const edition = SEED_EDITIONS[0];
  const segments = buildTimedSegments(edition, 1.0);
  const totalSec = segments[segments.length - 1].endSec;

  // Mid-way through Story 02
  const story2 = segments[2];
  const sampleTime = story2.startSec + story2.durationSec * 0.5;
  const frame = getVideoFrameState(segments, edition, sampleTime, totalSec);

  assert.equal(frame.activeStory?.rank, 2);
  assert.ok(frame.captionWords.length > 0);
  assert.ok(frame.captionWords.some((w) => w.state === 'current'));
  assert.equal(frame.chapters.length, 7);
  assert.equal(frame.chapters[0].fillPct, 100); // Intro complete
  assert.equal(frame.chapters[1].fillPct, 100); // Story 01 complete
  assert.equal(frame.chapters[2].isActive, true); // Story 02 active
  assert.equal(frame.chapters[4].fillPct, 0); // Story 04 upcoming
});

test('getScaledTimelineTime maps Studio WAV duration back onto segment timeline', () => {
  const segments = buildTimedSegments(SEED_EDITIONS[0], 1.0);
  const estimatedTotal = segments[segments.length - 1].endSec;
  // Suppose WAV actual audio is 50s while estimated is 59s; at 25s WAV time we are halfway
  const scaled = getScaledTimelineTime(segments, 25, 50);
  assert.ok(Math.abs(scaled - estimatedTotal * 0.5) < 0.01);
});

test('hitTestTimelinePosition resolves normalized click to timestamp and story', () => {
  const segments = buildTimedSegments(SEED_EDITIONS[0], 1.0);
  const hitStart = hitTestTimelinePosition(segments, 0, 59);
  assert.equal(hitStart.targetSec, 0);
  assert.equal(hitStart.storyIndex, -1);

  const hitMid = hitTestTimelinePosition(segments, 0.5, 59);
  assert.equal(hitMid.targetSec, 29.5);
  assert.ok(hitMid.storyIndex >= 1 && hitMid.storyIndex <= 3);
});
