import {
  Download,
  Loader2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import type {
  AudioEngineMode,
  BriefingEdition,
  VoiceOption,
} from '../types/briefing';
import { formatTimecode } from '../utils/curation';

interface AudioDeckProps {
  edition: BriefingEdition;
  engineMode: AudioEngineMode;
  onSwitchEngine: (mode: AudioEngineMode) => void;
  voice: VoiceOption;
  onChangeVoice: (voice: VoiceOption) => void;
  speed: number;
  onChangeSpeed: (speed: number) => void;
  isPlaying: boolean;
  isSynthesizing: boolean;
  ttsError: string | null;
  onClearTtsError: () => void;
  currentTimeSec: number;
  effectiveTotalSec: number;
  activeStoryIndex: number;
  studioAudioUrl: string | null;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onSkipStory: (direction: -1 | 1) => void;
}

const VOICES: VoiceOption[] = ['Kore', 'Charon', 'Fenrir', 'Zephyr', 'Puck'];
const SPEEDS = [0.9, 1.0, 1.15, 1.25];

export function AudioDeck({
  edition,
  engineMode,
  onSwitchEngine,
  voice,
  onChangeVoice,
  speed,
  onChangeSpeed,
  isPlaying,
  isSynthesizing,
  ttsError,
  onClearTtsError,
  currentTimeSec,
  effectiveTotalSec,
  activeStoryIndex,
  studioAudioUrl,
  onTogglePlay,
  onSeek,
  onSkipStory,
}: AudioDeckProps) {
  const progressPct =
    effectiveTotalSec > 0
      ? Math.min(100, Math.max(0, (currentTimeSec / effectiveTotalSec) * 100))
      : 0;

  const activeStory =
    activeStoryIndex >= 0 ? edition.stories[activeStoryIndex] : null;

  return (
    <section
      aria-label="Audio Briefing Player"
      className="rounded-lg border border-stone-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-5">
        {/* Top row: Playback controls + Active segment info */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center min-w-0">
            <div className="flex items-center justify-between gap-3 sm:justify-start">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onTogglePlay}
                  disabled={isSynthesizing}
                  aria-label={isPlaying ? 'Pause briefing audio' : 'Play 60-second briefing'}
                  className="flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#172D6E] disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
                >
                  {isSynthesizing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Synthesizing</span>
                    </>
                  ) : isPlaying ? (
                    <>
                      <Pause className="h-4 w-4" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      <span>Play Briefing</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSkipStory(-1)}
                    aria-label="Previous story"
                    className="flex h-10 w-10 items-center justify-center rounded-md border border-stone-200 text-stone-700 transition-colors hover:bg-stone-50 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
                  >
                    <SkipBack className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSkipStory(1)}
                    aria-label="Next story"
                    className="flex h-10 w-10 items-center justify-center rounded-md border border-stone-200 text-stone-700 transition-colors hover:bg-stone-50 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
                  >
                    <SkipForward className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Mobile-only compact timecode aligned with play row */}
              <span className="font-mono text-sm font-medium tabular-nums text-stone-800 sm:hidden">
                {formatTimecode(currentTimeSec)} / {formatTimecode(effectiveTotalSec)}
              </span>
            </div>

            <div className="min-w-0 sm:ml-1">
              <p className="text-xs font-medium text-stone-500">
                {activeStory
                  ? `Story 0${activeStory.rank} · ${activeStory.category}`
                  : isPlaying
                    ? 'Opening / Closing'
                    : 'Ready · 5 Stories'}
              </p>
              <p className="truncate text-sm font-medium text-stone-900 sm:max-w-md">
                {activeStory ? activeStory.headline : edition.focusTopic}
              </p>
            </div>
          </div>

          {/* Desktop timecode & WAV download */}
          <div className="hidden sm:flex items-center gap-3 shrink-0">
            <span
              data-testid="audio-timecode"
              className="font-mono text-sm font-medium tabular-nums text-stone-800"
            >
              {formatTimecode(currentTimeSec)} / {formatTimecode(effectiveTotalSec)}
            </span>
            {studioAudioUrl && engineMode === 'gemini-tts' && (
              <a
                href={studioAudioUrl}
                download={`signal-five-edition-${edition.editionNumber}.wav`}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-stone-200 px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>WAV</span>
              </a>
            )}
          </div>
        </div>

        {/* Scrubber bar with 5 story segment markers */}
        <div className="relative flex flex-col gap-1.5">
          <label htmlFor="briefing-scrubber" className="sr-only">
            Seek briefing playback position
          </label>
          <div className="relative h-2 w-full rounded-full bg-stone-100">
            <div
              className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-[#1E3A8A] transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
            <input
              id="briefing-scrubber"
              type="range"
              min={0}
              max={effectiveTotalSec || 60}
              step={0.5}
              value={currentTimeSec}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
        </div>

        {/* Bottom controls: Engine mode, Voice & Speed */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-stone-100 pt-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-stone-500">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Voice Engine:</span>
            </span>
            <div
              role="group"
              aria-label="Audio engine"
              className="inline-flex rounded-md bg-stone-100 p-0.5"
            >
              <button
                type="button"
                onClick={() => onSwitchEngine('browser-speech')}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  engineMode === 'browser-speech'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Instant Voice
              </button>
              <button
                type="button"
                onClick={() => onSwitchEngine('gemini-tts')}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  engineMode === 'gemini-tts'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Studio TTS
              </button>
            </div>

            {engineMode === 'gemini-tts' && (
              <div className="flex items-center gap-1.5 ml-1">
                <label htmlFor="tts-voice-select" className="text-stone-500">
                  Voice
                </label>
                <select
                  id="tts-voice-select"
                  value={voice}
                  onChange={(e) => onChangeVoice(e.target.value as VoiceOption)}
                  className="rounded-md border border-stone-200 bg-white px-2 py-1 text-xs font-medium text-stone-800 focus-visible:outline-2 focus-visible:outline-[#1E3A8A]"
                >
                  {VOICES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-stone-500 mr-1">Pace:</span>
            {SPEEDS.map((s) => {
              const label =
                s === 0.9 || s === 1.0 ? `${s.toFixed(1)}x` : `${s.toFixed(2)}x`;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChangeSpeed(s)}
                  aria-pressed={speed === s}
                  className={`rounded px-2 py-1 font-mono text-xs tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                    speed === s
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Honest error banner if Studio TTS fails (e.g. missing API key) */}
        {ttsError && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between"
          >
            <span>{ttsError}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onClearTtsError();
                  onSwitchEngine('browser-speech');
                }}
                className="rounded border border-amber-400 bg-white px-2.5 py-1 font-medium text-amber-950 hover:bg-amber-100 whitespace-nowrap"
              >
                Use Instant Voice
              </button>
              <button
                type="button"
                onClick={onClearTtsError}
                className="px-2 py-1 text-amber-800 hover:text-amber-950"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
