import { useState } from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp } from 'lucide-react';
import type { BriefingEdition } from '../types/briefing';
import { countWords, ensureShortlist } from '../utils/curation';

interface PipelineViewProps {
  edition: BriefingEdition;
  onOpenCurate: () => void;
  onSwapCandidate: (candidateId: string, targetRank: 1 | 2 | 3 | 4 | 5) => void;
  onMoveStory: (storyId: string, direction: -1 | 1) => void;
  onOpenBriefing: () => void;
}

export function PipelineView({
  edition,
  onOpenCurate,
  onSwapCandidate,
  onMoveStory,
  onOpenBriefing,
}: PipelineViewProps) {
  const { pipeline } = edition;
  const shortlist = ensureShortlist(edition);
  const selectedCandidates = shortlist
    .filter((c) => c.selected)
    .sort((a, b) => a.rankOrder - b.rankOrder);
  const reserveCandidates = shortlist.filter((c) => !c.selected);

  const [targetSlots, setTargetSlots] = useState<Record<string, 1 | 2 | 3 | 4 | 5>>({});
  const [swapFeedback, setSwapFeedback] = useState<string | null>(null);

  const stages = [
    {
      step: '01',
      title: 'Ingest & Scan',
      metric: `${pipeline.scannedCount} items`,
      description:
        'Aggregates model releases, research preprints, developer tooling updates, and policy filings from the last 24–48 hours.',
    },
    {
      step: '02',
      title: 'Deduplicate & Shortlist',
      metric: `${shortlist.length} retained`,
      description:
        'Removes promotional wrappers and redundant announcements, shortlisting up to 10 high-signal candidates for editorial review.',
    },
    {
      step: '03',
      title: 'Final Five Selection',
      metric: `${edition.stories.length} active`,
      description:
        'Ranks the five developments entering the 60-second video and audio broadcast, with reserve swaps available below.',
    },
    {
      step: '04',
      title: '60-Second Script',
      metric: `~${pipeline.targetSeconds}s cap`,
      description:
        'Formats each selected signal into a calibrated ~25-word spoken segment for concise 60-second delivery.',
    },
  ];

  const handleSwap = (candidateId: string, headline: string) => {
    const rank = targetSlots[candidateId] ?? 5;
    onSwapCandidate(candidateId, rank);
    setSwapFeedback(`Moved "${headline}" into Slot 0${rank}. Spoken ordinals updated.`);
  };

  return (
    <section aria-label="Daily Curation Pipeline" className="space-y-8">
      <div className="flex flex-col gap-4 border-y border-stone-200 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-editorial text-xl font-medium text-stone-900">
            Daily Curation Pipeline &amp; Shortlist
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            How {pipeline.scannedCount} raw developments were filtered to{' '}
            {shortlist.length} candidates and 5 active stories for Edition #
            {edition.editionNumber}.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCurate}
          className="rounded-md bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#172D6E] whitespace-nowrap self-start sm:self-center shrink-0"
        >
          Run Pipeline Now
        </button>
      </div>

      {/* Four-stage funnel */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stages.map((stage) => (
          <div
            key={stage.step}
            className="flex flex-col justify-between rounded-lg border border-stone-200 bg-white p-5"
          >
            <div>
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span className="font-mono tabular-nums">{stage.step}</span>
                <span className="font-mono tabular-nums font-medium text-stone-900">
                  {stage.metric}
                </span>
              </div>
              <h3 className="mt-3 text-base font-semibold text-stone-900">
                {stage.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-600">
                {stage.description}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Editorial Shortlist Picker: Active 5 vs Reserve Bench */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-stone-900">
              Editorial Shortlist ({shortlist.length} Candidates)
            </h3>
            <p className="text-xs text-stone-600">
              Reorder your top five broadcast sequence or swap in any reserve candidate from positions 06–10.
            </p>
          </div>
          {swapFeedback && (
            <div className="flex items-center gap-3 rounded-md border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-800">
              <span>{swapFeedback}</span>
              <button
                type="button"
                onClick={onOpenBriefing}
                className="font-medium text-[#1E3A8A] underline underline-offset-2 whitespace-nowrap"
              >
                View Briefing
              </button>
            </div>
          )}
        </div>

        {/* Active 5 Slots */}
        <div className="space-y-2.5">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-stone-500">
            Active Broadcast Sequence (01–05)
          </p>
          <div
            data-testid="active-shortlist"
            className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white"
          >
            {selectedCandidates.map((item, idx) => (
              <div
                key={item.id}
                data-testid={`active-slot-${idx + 1}`}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span className="font-mono text-sm font-medium tabular-nums text-[#1E3A8A] pt-0.5 shrink-0">
                    0{idx + 1}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                      <span className="font-medium text-stone-700">{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.sourceName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {countWords(item.scriptLine)}w
                      </span>
                    </div>
                    <p className="text-sm font-medium text-stone-900">
                      {item.headline}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pl-8 sm:pl-0 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveStory(item.id, -1)}
                    aria-label={`Move slot 0${idx + 1} up`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded border border-stone-200 bg-[#FBF9F5] text-stone-700 hover:bg-stone-100 disabled:opacity-35"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === selectedCandidates.length - 1}
                    onClick={() => onMoveStory(item.id, 1)}
                    aria-label={`Move slot 0${idx + 1} down`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded border border-stone-200 bg-[#FBF9F5] text-stone-700 hover:bg-stone-100 disabled:opacity-35"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Reserve Candidates (06-10) */}
        <div className="space-y-2.5">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-stone-500">
            Reserve Bench ({reserveCandidates.length} Candidates)
          </p>
          {reserveCandidates.length === 0 ? (
            <p className="rounded-lg border border-stone-200 bg-white p-5 text-sm text-stone-500">
              No reserve candidates stored on this edition. Run the live pipeline to shortlist 10 items.
            </p>
          ) : (
            <div
              data-testid="reserve-shortlist"
              className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white"
            >
              {reserveCandidates.map((cand, idx) => {
                const chosenRank = targetSlots[cand.id] ?? 5;
                return (
                  <div
                    key={cand.id}
                    data-testid={`reserve-candidate-${idx + 1}`}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span className="font-mono text-sm font-medium tabular-nums text-stone-400 pt-0.5 shrink-0">
                        {String(idx + 6).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                          <span className="font-medium text-stone-700">
                            {cand.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{cand.sourceName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {countWords(cand.scriptLine)}w
                          </span>
                        </div>
                        <p className="text-sm font-medium text-stone-900">
                          {cand.headline}
                        </p>
                        <p className="text-xs leading-relaxed text-stone-600">
                          {cand.signalReason}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pl-8 sm:pl-0 shrink-0">
                      <label htmlFor={`slot-select-${cand.id}`} className="sr-only">
                        Target slot for {cand.headline}
                      </label>
                      <select
                        id={`slot-select-${cand.id}`}
                        value={chosenRank}
                        onChange={(e) =>
                          setTargetSlots((prev) => ({
                            ...prev,
                            [cand.id]: Number(e.target.value) as 1 | 2 | 3 | 4 | 5,
                          }))
                        }
                        className="h-9 rounded-md border border-stone-200 bg-[#FBF9F5] px-2 text-xs font-mono font-medium text-stone-800"
                      >
                        {[1, 2, 3, 4, 5].map((r) => (
                          <option key={r} value={r}>
                            Slot 0{r}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleSwap(cand.id, cand.headline)}
                        data-testid={`swap-candidate-${idx + 1}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md border border-stone-200 bg-white px-3 text-xs font-medium text-stone-800 transition-colors hover:border-[#1E3A8A] hover:text-[#1E3A8A] whitespace-nowrap"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Swap In</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Filtered-out noise log */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-stone-900">
          Filtered-Out Noise ({pipeline.filteredOut.length} examples)
        </h3>
        {pipeline.filteredOut.length === 0 ? (
          <p className="rounded-lg border border-stone-200 bg-white p-5 text-sm text-stone-500">
            No excluded items logged for this edition.
          </p>
        ) : (
          <div className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
            {pipeline.filteredOut.map((item, idx) => (
              <div
                key={`${item.headline}-${idx}`}
                className="flex flex-col gap-1.5 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-stone-500">
                    {item.category}
                  </p>
                  <p className="text-sm font-medium text-stone-800">
                    {item.headline}
                  </p>
                </div>
                <p className="text-xs text-stone-600 sm:max-w-sm sm:text-right">
                  {item.reason}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
