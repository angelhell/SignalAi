import type { BriefingEdition } from '../types/briefing';

interface PipelineViewProps {
  edition: BriefingEdition;
  onOpenCurate: () => void;
}

export function PipelineView({ edition, onOpenCurate }: PipelineViewProps) {
  const { pipeline } = edition;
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
      title: 'Deduplicate & Filter',
      metric: `${pipeline.shortlistedCount} retained`,
      description:
        'Removes promotional wrappers, unverified rumors, redundant press announcements, and minor benchmark deltas.',
    },
    {
      step: '03',
      title: 'Top Five Selection',
      metric: `${pipeline.selectedCount} signals`,
      description:
        'Ranks the five developments with the highest technical, workflow, or deployment consequence.',
    },
    {
      step: '04',
      title: '60-Second Script',
      metric: `~${pipeline.targetSeconds}s cap`,
      description:
        'Formats each signal into a ~25-word spoken segment calibrated for clear, 60-second audio and video delivery.',
    },
  ];

  return (
    <section aria-label="Daily Curation Pipeline" className="space-y-8">
      <div className="flex flex-col gap-4 border-y border-stone-200 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-editorial text-xl font-medium text-stone-900">
            Daily Curation Pipeline
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            How {pipeline.scannedCount} raw developments were filtered down to five
            60-second stories for Edition #{edition.editionNumber}.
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
