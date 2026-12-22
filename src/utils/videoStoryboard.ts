import type { BriefingEdition, CuratedStory, TimedSegment } from '../types/briefing';
import { formatTimecode } from './curation';

export type VideoAspect = '16:9' | '9:16';
export type VideoTheme = 'editorial-light' | 'studio-dark';

export interface ChapterIndicator {
  id: string;
  label: string;
  shortLabel: string;
  startSec: number;
  endSec: number;
  widthPct: number;
  fillPct: number;
  isActive: boolean;
  storyIndex: number;
}

export interface VideoFrameState {
  activeSegment: TimedSegment | null;
  activeStory: CuratedStory | null;
  segmentProgress: number;
  words: string[];
  activeWordIndex: number;
  captionChunk: string;
  captionWords: Array<{ word: string; state: 'spoken' | 'current' | 'upcoming' }>;
  chapters: ChapterIndicator[];
  elapsedLabel: string;
  totalLabel: string;
}

export function getScaledTimelineTime(
  segments: TimedSegment[],
  currentTimeSec: number,
  actualAudioDurationSec: number | null
): number {
  if (segments.length === 0) return 0;
  const estimatedTotal = segments[segments.length - 1].endSec;
  if (actualAudioDurationSec && actualAudioDurationSec > 0 && estimatedTotal > 0) {
    return Math.max(
      0,
      Math.min(estimatedTotal, (currentTimeSec / actualAudioDurationSec) * estimatedTotal)
    );
  }
  return Math.max(0, Math.min(estimatedTotal, currentTimeSec));
}

export function getVideoFrameState(
  segments: TimedSegment[],
  edition: BriefingEdition,
  timelineTimeSec: number,
  displayTotalSec: number
): VideoFrameState {
  if (segments.length === 0) {
    return {
      activeSegment: null,
      activeStory: null,
      segmentProgress: 0,
      words: [],
      activeWordIndex: -1,
      captionChunk: '',
      captionWords: [],
      chapters: [],
      elapsedLabel: '00:00',
      totalLabel: formatTimecode(displayTotalSec),
    };
  }

  const estimatedTotal = segments[segments.length - 1].endSec || 1;
  const clamped = Math.max(0, Math.min(timelineTimeSec, estimatedTotal));

  let activeIndex = segments.findIndex(
    (seg) => clamped >= seg.startSec && clamped < seg.endSec
  );
  if (activeIndex === -1) {
    activeIndex = clamped >= estimatedTotal ? segments.length - 1 : 0;
  }

  const activeSegment = segments[activeIndex];
  const activeStory =
    activeSegment.storyIndex >= 0
      ? edition.stories[activeSegment.storyIndex] ?? null
      : null;

  const segDuration = Math.max(0.1, activeSegment.durationSec);
  const segmentProgress = Math.max(
    0,
    Math.min(1, (clamped - activeSegment.startSec) / segDuration)
  );

  const words = activeSegment.text.trim().split(/\s+/).filter(Boolean);
  const activeWordIndex =
    words.length > 0
      ? Math.min(words.length - 1, Math.floor(segmentProgress * words.length))
      : -1;

  // Group into 7-word readable subtitle windows
  const windowSize = 7;
  const windowStart =
    activeWordIndex >= 0
      ? Math.floor(activeWordIndex / windowSize) * windowSize
      : 0;
  const windowWords = words.slice(windowStart, windowStart + windowSize);
  const captionWords = windowWords.map((word, idx) => {
    const globalIdx = windowStart + idx;
    const state: 'spoken' | 'current' | 'upcoming' =
      globalIdx < activeWordIndex
        ? 'spoken'
        : globalIdx === activeWordIndex
          ? 'current'
          : 'upcoming';
    return { word, state };
  });

  const chapters: ChapterIndicator[] = segments.map((seg, idx) => {
    const widthPct = (seg.durationSec / estimatedTotal) * 100;
    let fillPct = 0;
    if (clamped >= seg.endSec) {
      fillPct = 100;
    } else if (clamped > seg.startSec) {
      fillPct = ((clamped - seg.startSec) / Math.max(0.1, seg.durationSec)) * 100;
    }
    const shortLabel =
      seg.kind === 'intro'
        ? 'Intro'
        : seg.kind === 'outro'
          ? 'Outro'
          : `0${seg.storyIndex + 1}`;

    return {
      id: seg.id,
      label: seg.label,
      shortLabel,
      startSec: seg.startSec,
      endSec: seg.endSec,
      widthPct,
      fillPct,
      isActive: idx === activeIndex,
      storyIndex: seg.storyIndex,
    };
  });

  const displayElapsed =
    estimatedTotal > 0 ? (clamped / estimatedTotal) * displayTotalSec : clamped;

  return {
    activeSegment,
    activeStory,
    segmentProgress,
    words,
    activeWordIndex,
    captionChunk: windowWords.join(' '),
    captionWords,
    chapters,
    elapsedLabel: formatTimecode(displayElapsed),
    totalLabel: formatTimecode(displayTotalSec),
  };
}

export function hitTestTimelinePosition(
  segments: TimedSegment[],
  normalizedX: number,
  displayTotalSec: number
): { targetSec: number; storyIndex: number } {
  const clampedNorm = Math.max(0, Math.min(1, normalizedX));
  if (segments.length === 0) {
    return { targetSec: 0, storyIndex: -1 };
  }
  const estimatedTotal = segments[segments.length - 1].endSec || 1;
  const timelineSec = clampedNorm * estimatedTotal;
  const seg =
    segments.find((s) => timelineSec >= s.startSec && timelineSec < s.endSec) ??
    segments[segments.length - 1];
  return {
    targetSec: clampedNorm * displayTotalSec,
    storyIndex: seg.storyIndex,
  };
}
