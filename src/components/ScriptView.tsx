import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  Play,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { BriefingEdition, TimedSegment } from '../types/briefing';
import { formatExportScript, getTotalScriptStats } from '../utils/curation';

interface ScriptViewProps {
  edition: BriefingEdition;
  segments: TimedSegment[];
  speed: number;
  activeStoryIndex: number;
  isAiBalancing: boolean;
  aiBalanceError: string | null;
  onClearAiBalanceError: () => void;
  onPlayStory: (storyIndex: number) => void;
  onUpdateScriptLine: (
    segmentKind: 'intro' | 'story' | 'outro',
    storyIndex: number,
    newText: string
  ) => void;
  onAutoBalance: () => void;
  onAiBalance: () => void;
}

export function ScriptView({
  edition,
  segments,
  speed,
  activeStoryIndex,
  isAiBalancing,
  aiBalanceError,
  onClearAiBalanceError,
  onPlayStory,
  onUpdateScriptLine,
  onAutoBalance,
  onAiBalance,
}: ScriptViewProps) {
  const [copied, setCopied] = useState(false);
  const stats = getTotalScriptStats(edition, speed);

  const handleCopy = async () => {
    const text = formatExportScript(edition, speed);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    const text = formatExportScript(edition, speed);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `signal-five-script-${edition.isoDate}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="60-Second Video and Audio Script" className="space-y-6">
      {/* Script budget header */}
      <div className="flex flex-col gap-4 border-y border-stone-200 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <h2 className="font-editorial text-xl font-medium text-stone-900">
            60-Second Delivery Script
          </h2>
          <p className="text-xs text-stone-600">
            <span
              data-testid="script-runtime"
              className="font-mono tabular-nums font-medium text-stone-900"
            >
              {stats.formattedDuration}
            </span>{' '}
            estimated runtime ·{' '}
            <span
              data-testid="script-wordcount"
              className="font-mono tabular-nums font-medium text-stone-900"
            >
              {stats.totalWords}
            </span>{' '}
            words at {speed.toFixed(speed % 1 === 0 ? 1 : 2)}x pace ·{' '}
            <span
              className={
                stats.withinTargetWindow ? 'text-emerald-800' : 'text-amber-800'
              }
            >
              {stats.withinTargetWindow
                ? 'Within 55s–63s target window'
                : 'Outside 55s–63s target window'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAutoBalance}
            data-testid="auto-balance-60s"
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#1E3A8A] bg-[#1E3A8A]/10 px-3 text-xs font-medium text-[#1E3A8A] transition-colors hover:bg-[#1E3A8A]/15 whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Auto-Balance 60s</span>
          </button>

          <button
            type="button"
            onClick={onAiBalance}
            disabled={isAiBalancing}
            data-testid="ai-balance-60s"
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-stone-200 bg-white px-3 text-xs font-medium text-stone-800 transition-colors hover:bg-stone-50 disabled:opacity-60 whitespace-nowrap"
          >
            {isAiBalancing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Rewriting</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>AI Tighten 60s</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-stone-200 bg-white px-3 text-xs font-medium text-stone-800 transition-colors hover:bg-stone-50 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Script</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex h-10 items-center gap-1.5 rounded-md bg-stone-900 px-3 text-xs font-medium text-white transition-colors hover:bg-stone-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export .txt</span>
          </button>
        </div>
      </div>

      {aiBalanceError && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{aiBalanceError}</span>
          <button
            type="button"
            onClick={onClearAiBalanceError}
            className="self-start sm:self-center font-medium text-amber-900 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Timed teleprompter segments */}
      <div className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
        {segments.map((seg) => {
          const isCurrent =
            seg.kind === 'story' && activeStoryIndex === seg.storyIndex;
          return (
            <div
              key={seg.id}
              className={`p-5 sm:p-6 transition-colors ${
                isCurrent ? 'bg-[#F4F0E8]/70' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2.5 text-xs">
                  <span
                    className={`font-mono font-medium tabular-nums ${
                      isCurrent ? 'text-[#1E3A8A]' : 'text-stone-500'
                    }`}
                  >
                    {seg.timeRangeLabel}
                  </span>
                  <span aria-hidden="true" className="text-stone-300">
                    ·
                  </span>
                  <span className="font-medium text-stone-900">{seg.label}</span>
                  {seg.headline && (
                    <>
                      <span aria-hidden="true" className="text-stone-300">
                        ·
                      </span>
                      <span className="text-stone-500 truncate max-w-xs sm:max-w-md">
                        {seg.headline}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs tabular-nums text-stone-400">
                    {seg.wordCount}w / {seg.durationSec}s
                  </span>
                  {seg.kind === 'story' && (
                    <button
                      type="button"
                      onClick={() => onPlayStory(seg.storyIndex)}
                      aria-label={`Play ${seg.label}`}
                      className="inline-flex h-8 items-center gap-1 rounded border border-stone-200 px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                    >
                      <Play className="h-3 w-3" aria-hidden="true" />
                      <span>Cue</span>
                    </button>
                  )}
                </div>
              </div>

              <label htmlFor={`script-edit-${seg.id}`} className="sr-only">
                Edit spoken script for {seg.label}
              </label>
              <textarea
                id={`script-edit-${seg.id}`}
                rows={2}
                value={seg.text}
                onChange={(e) =>
                  onUpdateScriptLine(seg.kind, seg.storyIndex, e.target.value)
                }
                className="w-full resize-none rounded-md border border-transparent bg-transparent p-1.5 text-[15px] leading-relaxed text-stone-900 transition-colors hover:border-stone-200 focus:border-[#1E3A8A] focus:bg-[#FBF9F5] focus:outline-none"
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
