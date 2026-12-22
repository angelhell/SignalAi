import { RotateCcw, Trash2 } from 'lucide-react';
import type { BriefingEdition } from '../types/briefing';

interface ArchiveViewProps {
  editions: BriefingEdition[];
  activeEditionId: string;
  onSelectEdition: (id: string) => void;
  onDeleteEdition: (id: string) => void;
  onRestoreDefaults: () => void;
}

export function ArchiveView({
  editions,
  activeEditionId,
  onSelectEdition,
  onDeleteEdition,
  onRestoreDefaults,
}: ArchiveViewProps) {
  return (
    <section aria-label="Saved Briefing Archive" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-y border-stone-200 py-4">
        <div>
          <h2 className="font-editorial text-xl font-medium text-stone-900">
            Briefing Archive
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Past and curated Signal Five editions saved in your browser.
          </p>
        </div>

        <button
          type="button"
          onClick={onRestoreDefaults}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Restore Defaults</span>
        </button>
      </div>

      {editions.length === 0 ? (
        <div className="rounded-lg border border-stone-200 bg-white p-8 text-center">
          <p className="text-sm text-stone-600">
            No saved editions in your archive.
          </p>
          <button
            type="button"
            onClick={onRestoreDefaults}
            className="mt-4 rounded-md bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white hover:bg-[#172D6E]"
          >
            Load Default Editions
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
          {editions.map((ed) => {
            const isActive = ed.id === activeEditionId;
            return (
              <li
                key={ed.id}
                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span className="font-mono tabular-nums font-medium text-stone-800">
                      Edition #{ed.editionNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{ed.dateLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ed.focusTopic}</span>
                    {isActive && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#1E3A8A]">
                          Currently Loaded
                        </span>
                      </>
                    )}
                  </div>
                  <p className="truncate text-sm font-medium text-stone-900">
                    {ed.stories[0]?.headline}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectEdition(ed.id)}
                    className={`h-9 rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-stone-100 text-stone-700'
                        : 'bg-[#1E3A8A] text-white hover:bg-[#172D6E]'
                    }`}
                  >
                    {isActive ? 'Open' : 'Load Edition'}
                  </button>
                  {editions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteEdition(ed.id)}
                      aria-label={`Delete Edition #${ed.editionNumber}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-stone-200 text-stone-500 transition-colors hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
