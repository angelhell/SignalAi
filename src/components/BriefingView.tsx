import { useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp, Play } from 'lucide-react';
import type { BriefingEdition, TimedSegment } from '../types/briefing';

interface BriefingViewProps {
  edition: BriefingEdition;
  segments: TimedSegment[];
  activeStoryIndex: number;
  onPlayStory: (storyIndex: number) => void;
  onOpenVideo: () => void;
  onOpenScript: () => void;
  onOpenPipeline: () => void;
}

export function BriefingView({
  edition,
  segments,
  activeStoryIndex,
  onPlayStory,
  onOpenVideo,
  onOpenScript,
  onOpenPipeline,
}: BriefingViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    edition.stories[0]?.id ?? null
  );

  return (
    <div className="space-y-8">
      {/* Pipeline Funnel Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-y border-stone-200 py-3.5 text-xs text-stone-600">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 sm:gap-x-5">
          <span>
            <strong className="font-mono tabular-nums font-medium text-stone-900">
              {edition.pipeline.scannedCount}
            </strong>{' '}
            developments scanned
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-stone-300">
            /
          </span>
          <span>
            <strong className="font-mono tabular-nums font-medium text-stone-900">
              {edition.pipeline.shortlistedCount}
            </strong>{' '}
            shortlisted
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-stone-300">
            /
          </span>
          <span>
            <strong className="font-mono tabular-nums font-medium text-[#1E3A8A]">
              {edition.pipeline.selectedCount}
            </strong>{' '}
            high-signal selected
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onOpenPipeline}
            className="font-medium text-stone-700 underline underline-offset-4 hover:text-stone-900 whitespace-nowrap"
          >
            Shortlist &amp; pipeline
          </button>
          <button
            type="button"
            onClick={onOpenScript}
            className="font-medium text-stone-700 underline underline-offset-4 hover:text-stone-900 whitespace-nowrap"
          >
            Open 60s script
          </button>
          <button
            type="button"
            onClick={onOpenVideo}
            className="font-medium text-[#1E3A8A] underline underline-offset-4 hover:text-[#172D6E] whitespace-nowrap"
          >
            Watch 60s video
          </button>
        </div>
      </div>

      {/* Five Ranked Stories */}
      <ol aria-label="Top five daily AI stories" className="divide-y divide-stone-200">
        {edition.stories.map((story, idx) => {
          const seg = segments.find((s) => s.storyIndex === idx);
          const isCurrent = activeStoryIndex === idx;
          const isExpanded = expandedId === story.id;

          return (
            <li
              key={story.id}
              data-testid={`story-item-${idx + 1}`}
              data-active={isCurrent ? 'true' : 'false'}
              className={`py-6 transition-colors ${
                isCurrent ? 'bg-[#F4F0E8]/75 -mx-4 px-4 rounded-lg' : ''
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                <div className="flex items-start gap-4 min-w-0">
                  <span
                    className={`font-mono text-lg font-medium tabular-nums pt-0.5 shrink-0 ${
                      isCurrent ? 'text-[#1E3A8A]' : 'text-stone-400'
                    }`}
                  >
                    0{story.rank}
                  </span>

                  <div className="min-w-0 space-y-2">
                    {/* Unboxed typographic metadata */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                      <span className="font-medium text-stone-700">
                        {story.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{story.sourceName}</span>
                      {seg && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {seg.timeRangeLabel}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="font-editorial text-xl font-medium leading-snug text-stone-900 text-balance">
                      {story.headline}
                    </h2>

                    <p className="max-w-2xl text-[15px] leading-relaxed text-stone-600">
                      {story.summary}
                    </p>

                    {isExpanded && (
                      <div className="mt-4 space-y-3 rounded-md border border-stone-200 bg-white p-4 text-sm">
                        <div>
                          <p className="text-xs font-medium text-stone-500">
                            60-Second Spoken Script ({seg?.wordCount ?? 0} words)
                          </p>
                          <p className="mt-1 leading-relaxed text-stone-800">
                            “{story.scriptLine}”
                          </p>
                        </div>
                        <div className="border-t border-stone-100 pt-2.5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-xs text-stone-600">
                            <span className="font-medium text-stone-800">
                              Signal rationale:{' '}
                            </span>
                            {story.signalReason}
                          </p>
                          {story.sourceUrl && (
                            <a
                              href={story.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A8A] hover:underline shrink-0"
                            >
                              <span>Source</span>
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Row actions */}
                <div className="flex items-center gap-2 pl-9 sm:pl-0 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPlayStory(idx)}
                    aria-label={`Play story 0${story.rank}: ${story.headline}`}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isCurrent
                        ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:text-stone-900'
                    }`}
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isCurrent ? 'Playing' : 'Cue'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(isExpanded ? null : story.id)
                    }
                    aria-expanded={isExpanded}
                    aria-label={`${isExpanded ? 'Hide' : 'Show'} script and rationale for story 0${story.rank}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-900"
                  >
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
