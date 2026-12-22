export type VisualMotif =
  | 'throughput-bars'
  | 'sandbox-graph'
  | 'audio-spectrum'
  | 'horizon-curve'
  | 'schema-grid';

export interface CuratedStory {
  id: string;
  rank: 1 | 2 | 3 | 4 | 5;
  category: string;
  headline: string;
  summary: string;
  scriptLine: string;
  signalReason: string;
  sourceName: string;
  sourceUrl?: string;
  visualMotif?: VisualMotif;
  customImageUrl?: string;
}

export interface CandidateStory {
  id: string;
  category: string;
  headline: string;
  summary: string;
  scriptLine: string;
  signalReason: string;
  sourceName: string;
  sourceUrl?: string;
  visualMotif?: VisualMotif;
  customImageUrl?: string;
  selected: boolean;
  rankOrder: number;
}

export interface FilteredItem {
  headline: string;
  category: string;
  reason: string;
}

export interface PipelineStats {
  scannedCount: number;
  shortlistedCount: number;
  selectedCount: number;
  targetSeconds: number;
  filteredOut: FilteredItem[];
}

export interface BriefingEdition {
  id: string;
  dateLabel: string;
  isoDate: string;
  editionNumber: number;
  focusTopic: string;
  introLine: string;
  outroLine: string;
  stories: CuratedStory[];
  shortlist?: CandidateStory[];
  pipeline: PipelineStats;
  isLiveGenerated?: boolean;
}

export interface TimedSegment {
  id: string;
  kind: 'intro' | 'story' | 'outro';
  storyIndex: number; // -1 for intro/outro, 0..4 for stories
  label: string;
  headline?: string;
  text: string;
  wordCount: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  timeRangeLabel: string;
}

export type VoiceOption = 'Kore' | 'Charon' | 'Fenrir' | 'Zephyr' | 'Puck';
export type AudioEngineMode = 'gemini-tts' | 'browser-speech';
export type AppSection = 'briefing' | 'video' | 'script' | 'pipeline' | 'archive';
