import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import { validateCurationInput } from '../utils/curation';

interface CurateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCurateSuccess: (payload: {
    mode: 'live' | 'notes';
    focusTopic: string;
    rawNotes: string;
  }) => Promise<void>;
  isSubmitting: boolean;
  serverError: string | null;
}

const PRESET_TOPICS = [
  'All High-Signal AI',
  'Open Weights & Inference',
  'Agents & Developer Tooling',
  'Multimodal & Speech',
  'AI Policy & Compute',
];

export function CurateModal({
  isOpen,
  onClose,
  onCurateSuccess,
  isSubmitting,
  serverError,
}: CurateModalProps) {
  const [mode, setMode] = useState<'live' | 'notes'>('live');
  const [focusTopic, setFocusTopic] = useState('All High-Signal AI');
  const [rawNotes, setRawNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateCurationInput({ mode, focusTopic, rawNotes });
    if (!check.valid) {
      setValidationError(check.error || 'Please check your input.');
      return;
    }
    setValidationError(null);
    await onCurateSuccess({ mode, focusTopic, rawNotes });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="curate-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-4"
    >
      <div className="w-full max-w-xl rounded-lg border border-stone-200 bg-[#FBF9F5] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-4">
          <div>
            <h2
              id="curate-modal-title"
              className="font-editorial text-xl font-medium text-stone-900"
            >
              Run Daily Curation Pipeline
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              Filter raw AI developments down to 5 high-signal stories formatted for
              60-second delivery.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close curation dialog"
            className="flex h-9 w-9 items-center justify-center rounded-md text-stone-500 hover:bg-stone-200/60 hover:text-stone-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Source mode selector */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-stone-700">
              Source Input
            </span>
            <div className="grid grid-cols-2 gap-2 rounded-md bg-stone-200/60 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('live');
                  setValidationError(null);
                }}
                className={`rounded px-3 py-2 text-xs font-medium transition-colors ${
                  mode === 'live'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Live Web Search
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('notes');
                  setValidationError(null);
                }}
                className={`rounded px-3 py-2 text-xs font-medium transition-colors ${
                  mode === 'notes'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Filter Pasted Notes
              </button>
            </div>
          </div>

          {/* Focus Topic */}
          <div className="space-y-2">
            <label
              htmlFor="focus-topic-input"
              className="block text-xs font-medium text-stone-700"
            >
              Editorial Focus
            </label>
            <input
              id="focus-topic-input"
              type="text"
              value={focusTopic}
              onChange={(e) => setFocusTopic(e.target.value)}
              placeholder="e.g., Open Weights & Inference"
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {PRESET_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => setFocusTopic(topic)}
                  className={`rounded border px-2.5 py-1 text-xs transition-colors ${
                    focusTopic === topic
                      ? 'border-[#1E3A8A] bg-[#1E3A8A]/10 text-[#1E3A8A] font-medium'
                      : 'border-stone-200 bg-white text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          {/* Raw notes textarea in notes mode */}
          {mode === 'notes' && (
            <div className="space-y-2">
              <label
                htmlFor="raw-notes-textarea"
                className="block text-xs font-medium text-stone-700"
              >
                Candidate Links, Releases & Research Notes
              </label>
              <textarea
                id="raw-notes-textarea"
                rows={5}
                value={rawNotes}
                onChange={(e) => setRawNotes(e.target.value)}
                placeholder="Paste raw headlines, changelog excerpts, or paper abstracts here. The pipeline will discard low-signal items and synthesize the top 5 into a 60-second script..."
                className="w-full rounded-md border border-stone-300 bg-white p-3 text-sm text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          )}

          {(validationError || serverError) && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {validationError || serverError}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-stone-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-md border border-stone-200 bg-white px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-md bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white hover:bg-[#172D6E] disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Curating Top 5...</span>
                </>
              ) : (
                <span>Generate 5-Story Briefing</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
