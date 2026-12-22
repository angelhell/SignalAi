import { useState } from 'react';
import { Check, Copy, Download, Play } from 'lucide-react';
import type { BriefingEdition, TimedSegment } from '../types/briefing';
import { formatExportScript, getTotalScriptStats } from '../utils/curation';

interface ScriptViewProps {
  edition: BriefingEdition;
  segments: TimedSegment[];
  speed: number;
  activeStoryIndex: number;
  onPlayStory: (storyIndex: number) => void;
  onUpdateScriptLine: (
    segmentKind: 'intro' | 'story' | 'outro',
    storyIndex: number,
    newText: string
  ) => void;
}

export function ScriptView({
  edition,
  segments,
  speed,
  activeStoryIndex,
  onPlayStory,
  onUpdateScriptLine,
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
      // Fallback copy via temporary textarea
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
      <div className="flex flex-col gap-4 border-y border-stone-200 py-4 sm:flex-row sm:items-center sm:justify-between">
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
            <span className="font-mono tabular-nums font-medium text-stone-900">
              {stats.totalWords}
            </span>{' '}
            words at {speed.toFixed(speed % 1 === 0 ? 1 : 2)}x pace ·{' '}
            <span
              className={
                stats.withinTargetWindow ? 'text-emerald-800' : 'text-amber-800'
              }
            >
              {stats.withinTargetWindow
                ? 'Within 60s target window'
                : 'Outside 45s–70s target window'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-800 transition-colors hover:bg-stone-50 whitespace-nowrap"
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
            className="inline-flex h-10 items-center gap-1.5 rounded-md bg-stone-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-stone-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export .txt</span>
          </button>
        </div>
      </div>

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
