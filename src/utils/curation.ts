import type { BriefingEdition, TimedSegment } from '../types/briefing';

export const BASELINE_WORDS_PER_MINUTE = 155;

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateDurationSeconds(words: number, speed = 1): number {
  if (words <= 0) return 0;
  const safeSpeed = Math.max(0.5, Math.min(2.0, speed));
  const wpm = BASELINE_WORDS_PER_MINUTE * safeSpeed;
  return Math.max(1, Math.round((words / wpm) * 60));
}

export function formatTimecode(totalSeconds: number): string {
  const clamped = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function buildTimedSegments(
  edition: BriefingEdition,
  speed = 1
): TimedSegment[] {
  const rawParts: Array<{
    id: string;
    kind: 'intro' | 'story' | 'outro';
    storyIndex: number;
    label: string;
    headline?: string;
    text: string;
  }> = [
    {
      id: `${edition.id}-intro`,
      kind: 'intro',
      storyIndex: -1,
      label: 'Opening',
      text: edition.introLine,
    },
    ...edition.stories.map((story, idx) => ({
      id: story.id,
      kind: 'story' as const,
      storyIndex: idx,
      label: `Story 0${story.rank}`,
      headline: story.headline,
      text: story.scriptLine,
    })),
    {
      id: `${edition.id}-outro`,
      kind: 'outro',
      storyIndex: -1,
      label: 'Closing',
      text: edition.outroLine,
    },
  ];

  let cursor = 0;
  return rawParts.map((part) => {
    const wordCount = countWords(part.text);
    const durationSec = estimateDurationSeconds(wordCount, speed);
    const startSec = cursor;
    const endSec = cursor + durationSec;
    cursor = endSec;
    return {
      ...part,
      wordCount,
      startSec,
      endSec,
      durationSec,
      timeRangeLabel: `${formatTimecode(startSec)} – ${formatTimecode(endSec)}`,
    };
  });
}

export function getTotalScriptStats(edition: BriefingEdition, speed = 1): {
  totalWords: number;
  totalSeconds: number;
  formattedDuration: string;
  withinTargetWindow: boolean;
} {
  const segments = buildTimedSegments(edition, speed);
  const totalWords = segments.reduce((sum, seg) => sum + seg.wordCount, 0);
  const totalSeconds = segments.length > 0 ? segments[segments.length - 1].endSec : 0;
  return {
    totalWords,
    totalSeconds,
    formattedDuration: formatTimecode(totalSeconds),
    withinTargetWindow: totalSeconds >= 45 && totalSeconds <= 70,
  };
}

export function findActiveStoryIndexAtTime(
  segments: TimedSegment[],
  currentTimeSec: number
): number {
  if (segments.length === 0) return -1;
  const clamped = Math.max(0, currentTimeSec);
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (clamped >= seg.startSec && clamped < seg.endSec) {
      return seg.storyIndex;
    }
  }
  const last = segments[segments.length - 1];
  return clamped >= last.endSec ? -1 : last.storyIndex;
}

export function buildFullNarrationText(edition: BriefingEdition): string {
  const lines = [
    edition.introLine,
    ...edition.stories.map((story) => story.scriptLine),
    edition.outroLine,
  ];
  return lines.map((line) => line.trim()).filter(Boolean).join(' ');
}

export function formatExportScript(edition: BriefingEdition, speed = 1): string {
  const segments = buildTimedSegments(edition, speed);
  const stats = getTotalScriptStats(edition, speed);
  const header = [
    `SIGNAL FIVE — EDITION #${edition.editionNumber}`,
    `${edition.dateLabel} · Focus: ${edition.focusTopic}`,
    `Estimated Runtime: ${stats.formattedDuration} (${stats.totalWords} words at ${speed.toFixed(2)}x)`,
    '------------------------------------------------------------',
    '',
  ].join('\n');

  const body = segments
    .map((seg) => {
      const heading = seg.headline
        ? `[${seg.timeRangeLabel}] ${seg.label.toUpperCase()} — ${seg.headline}`
        : `[${seg.timeRangeLabel}] ${seg.label.toUpperCase()}`;
      return `${heading}\n${seg.text}`;
    })
    .join('\n\n');

  return `${header}${body}\n`;
}

export function validateCurationInput(input: {
  mode: 'live' | 'notes';
  focusTopic: string;
  rawNotes: string;
}): { valid: boolean; error?: string } {
  if (input.mode === 'notes') {
    const trimmedNotes = input.rawNotes.trim();
    if (trimmedNotes.length < 40) {
      return {
        valid: false,
        error: 'Paste at least 40 characters of AI developments or source notes to filter into 5 stories.',
      };
    }
  }
  if (input.focusTopic.trim().length > 80) {
    return {
      valid: false,
      error: 'Focus topic must be 80 characters or fewer.',
    };
  }
  return { valid: true };
}
