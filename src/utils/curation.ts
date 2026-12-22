import type {
  BriefingEdition,
  CandidateStory,
  CuratedStory,
  TimedSegment,
  VisualMotif,
} from '../types/briefing';

export const BASELINE_WORDS_PER_MINUTE = 155;
const ORDINAL_PREFIXES = ['First,', 'Second,', 'Third,', 'Fourth,', 'Fifth,'];

export function inferVisualMotif(category: string, headline: string): VisualMotif {
  const text = `${category} ${headline}`.toLowerCase();
  if (/audio|speech|voice|sound|tts|synthesis|music/.test(text)) {
    return 'audio-spectrum';
  }
  if (/agent|mcp|tool|ide|sandbox|workflow|robotics|gripper|ci/.test(text)) {
    return 'sandbox-graph';
  }
  if (/eval|benchmark|horizon|drift|reasoning|parity|math|retention/.test(text)) {
    return 'horizon-curve';
  }
  if (/policy|eu|schema|audit|compliance|governance|regulation|grid|carbon/.test(text)) {
    return 'schema-grid';
  }
  return 'throughput-bars';
}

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
    withinTargetWindow: totalSeconds >= 55 && totalSeconds <= 63,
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
        error:
          'Paste at least 40 characters of AI developments or source notes to shortlist and filter.',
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

export function normalizeOrdinalPrefix(scriptLine: string, rankIndex: number): string {
  const cleaned = scriptLine
    .trim()
    .replace(/^(First|Second|Third|Fourth|Fifth|Next),?\s+/i, '');
  const prefix = ORDINAL_PREFIXES[rankIndex] || 'Next,';
  if (!cleaned) return prefix;
  const loweredFirst =
    cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
  return `${prefix} ${loweredFirst}`;
}

export function buildStoriesFromShortlist(
  shortlist: CandidateStory[]
): CuratedStory[] {
  const selected = shortlist
    .filter((c) => c.selected)
    .sort((a, b) => a.rankOrder - b.rankOrder)
    .slice(0, 5);

  return selected.map((item, idx) => ({
    id: item.id,
    rank: (idx + 1) as 1 | 2 | 3 | 4 | 5,
    category: item.category,
    headline: item.headline,
    summary: item.summary,
    scriptLine: normalizeOrdinalPrefix(item.scriptLine, idx),
    signalReason: item.signalReason,
    sourceName: item.sourceName,
    sourceUrl: item.sourceUrl,
    visualMotif:
      item.visualMotif ?? inferVisualMotif(item.category, item.headline),
    customImageUrl: item.customImageUrl,
  }));
}

export function ensureShortlist(edition: BriefingEdition): CandidateStory[] {
  if (edition.shortlist && edition.shortlist.length >= 5) {
    return edition.shortlist;
  }
  return edition.stories.map((st, idx) => ({
    id: st.id,
    category: st.category,
    headline: st.headline,
    summary: st.summary,
    scriptLine: st.scriptLine,
    signalReason: st.signalReason,
    sourceName: st.sourceName,
    sourceUrl: st.sourceUrl,
    visualMotif: st.visualMotif ?? inferVisualMotif(st.category, st.headline),
    customImageUrl: st.customImageUrl,
    selected: true,
    rankOrder: idx + 1,
  }));
}

export function swapCandidateIntoSlot(
  edition: BriefingEdition,
  candidateId: string,
  targetRank: 1 | 2 | 3 | 4 | 5
): BriefingEdition {
  const shortlist = ensureShortlist(edition);
  const incoming = shortlist.find((c) => c.id === candidateId);
  if (!incoming) return edition;

  const currentInSlot = shortlist
    .filter((c) => c.selected)
    .sort((a, b) => a.rankOrder - b.rankOrder)[targetRank - 1];

  const updatedShortlist = shortlist.map((c) => {
    if (c.id === incoming.id) {
      return { ...c, selected: true, rankOrder: targetRank };
    }
    if (currentInSlot && c.id === currentInSlot.id) {
      if (incoming.selected) {
        return { ...c, selected: true, rankOrder: incoming.rankOrder };
      }
      return { ...c, selected: false, rankOrder: 99 };
    }
    return c;
  });

  const nextStories = buildStoriesFromShortlist(updatedShortlist);
  return {
    ...edition,
    shortlist: updatedShortlist,
    stories: nextStories,
  };
}

export function moveSelectedStory(
  edition: BriefingEdition,
  storyId: string,
  direction: -1 | 1
): BriefingEdition {
  const shortlist = ensureShortlist(edition);
  const selected = shortlist
    .filter((c) => c.selected)
    .sort((a, b) => a.rankOrder - b.rankOrder);
  const idx = selected.findIndex((c) => c.id === storyId);
  if (idx === -1) return edition;

  const swapIdx = idx + direction;
  if (swapIdx < 0 || swapIdx >= selected.length) return edition;

  const reordered = [...selected];
  const temp = reordered[idx];
  reordered[idx] = reordered[swapIdx];
  reordered[swapIdx] = temp;

  const rankMap = new Map<string, number>();
  reordered.forEach((item, i) => rankMap.set(item.id, i + 1));

  const updatedShortlist = shortlist.map((c) =>
    rankMap.has(c.id) ? { ...c, rankOrder: rankMap.get(c.id)! } : c
  );

  return {
    ...edition,
    shortlist: updatedShortlist,
    stories: buildStoriesFromShortlist(updatedShortlist),
  };
}

const FILLER_PHRASES = [
  /\bnoticeably\s+/gi,
  /\bcurrently\s+/gi,
  /\bactually\s+/gi,
  /\bsignificantly\s+/gi,
  /\breally\s+/gi,
  /\bjust\s+/gi,
  /\ba major\s+/gi,
  /\bvery\s+/gi,
];

function tightenLineToWordCap(text: string, maxWords: number): string {
  let result = text.trim();
  for (const pattern of FILLER_PHRASES) {
    if (countWords(result) <= maxWords) break;
    result = result.replace(pattern, '');
  }
  result = result.replace(/\s+/g, ' ').trim();

  if (countWords(result) <= maxWords) return result;

  // Prefer trimming at a complete sentence boundary first
  const sentences = result.match(/[^.!?]+[.!?]+/g);
  if (sentences && sentences.length > 1) {
    let acc = '';
    for (const sentence of sentences) {
      const candidate = acc ? `${acc} ${sentence.trim()}` : sentence.trim();
      if (countWords(candidate) <= maxWords) {
        acc = candidate;
      } else {
        break;
      }
    }
    if (acc && countWords(acc) >= Math.max(8, Math.floor(maxWords * 0.6))) {
      return acc;
    }
  }

  // Prefer trimming at a comma/semicolon clause boundary near the word cap
  const clauses = result.split(/,\s+/);
  if (clauses.length > 1) {
    let acc = clauses[0];
    for (let i = 1; i < clauses.length; i += 1) {
      const candidate = `${acc}, ${clauses[i]}`;
      if (countWords(candidate) <= maxWords) {
        acc = candidate;
      } else {
        break;
      }
    }
    if (countWords(acc) <= maxWords && countWords(acc) >= Math.max(8, Math.floor(maxWords * 0.65))) {
      const normalized = acc.replace(/[,;:\-]+$/, '');
      return /[.!?]$/.test(normalized) ? normalized : `${normalized}.`;
    }
  }

  const words = result.split(/\s+/);
  if (words.length > maxWords) {
    const sliced = words.slice(0, maxWords);
    let candidate = sliced.join(' ').replace(/[,;:\-]+$/, '');
    if (!/[.!?]$/.test(candidate)) {
      candidate += '.';
    }
    return candidate;
  }
  return result;
}

export function autoBalanceEditionTo60Seconds(
  edition: BriefingEdition,
  speed = 1
): BriefingEdition {
  const targetTotalWords = Math.round(BASELINE_WORDS_PER_MINUTE * speed);
  const currentStats = getTotalScriptStats(edition, speed);
  if (currentStats.totalSeconds >= 57 && currentStats.totalSeconds <= 61) {
    return edition;
  }

  let introLine = edition.introLine.trim();
  let outroLine = edition.outroLine.trim();
  let stories = edition.stories.map((s) => ({ ...s }));

  if (currentStats.totalWords > targetTotalWords) {
    // Only trim intro/outro if they exceed a crisp 12-word frame
    if (countWords(introLine) > 12) {
      introLine = tightenLineToWordCap(introLine, 12);
    }
    if (countWords(outroLine) > 12) {
      outroLine = tightenLineToWordCap(outroLine, 12);
    }

    const remainingBudget = Math.max(
      95,
      targetTotalWords - countWords(introLine) - countWords(outroLine)
    );
    const perStoryMax = Math.max(18, Math.floor(remainingBudget / stories.length));

    stories = stories.map((st) => ({
      ...st,
      scriptLine: tightenLineToWordCap(st.scriptLine, perStoryMax),
    }));
  } else if (currentStats.totalWords < targetTotalWords - 8) {
    const deficit = targetTotalWords - currentStats.totalWords;
    if (countWords(introLine) < 13 && deficit > 4) {
      introLine = `Welcome to Signal Five for ${edition.dateLabel}. Here are five high-signal AI developments in sixty seconds.`;
    }
    const afterIntro =
      countWords(introLine) +
      stories.reduce((sum, s) => sum + countWords(s.scriptLine), 0) +
      countWords(outroLine);
    if (afterIntro < targetTotalWords - 4) {
      outroLine = `That concludes Signal Five edition ${edition.editionNumber} for ${edition.dateLabel}. Thanks for listening and stay sharp.`;
    }
  }

  // Sync updated scriptLines back into shortlist too
  const storyMap = new Map(stories.map((s) => [s.id, s.scriptLine]));
  const updatedShortlist = edition.shortlist?.map((c) =>
    storyMap.has(c.id) ? { ...c, scriptLine: storyMap.get(c.id)! } : c
  );

  return {
    ...edition,
    introLine,
    outroLine,
    stories,
    shortlist: updatedShortlist,
  };
}
