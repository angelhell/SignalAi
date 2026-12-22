import { useCallback, useEffect, useState } from 'react';
import { AudioDeck } from './components/AudioDeck';
import { ArchiveView } from './components/ArchiveView';
import { BriefingView } from './components/BriefingView';
import { CurateModal } from './components/CurateModal';
import { Header } from './components/Header';
import { PipelineView } from './components/PipelineView';
import { ScriptView } from './components/ScriptView';
import { SEED_EDITIONS } from './data/seedEdition';
import { useBriefingAudio } from './hooks/useBriefingAudio';
import type { AppSection, BriefingEdition } from './types/briefing';

const STORAGE_KEY = 'signal-five-editions-v1';

function loadSavedEditions(): BriefingEdition[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_EDITIONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Fallback to seed editions if localStorage is unavailable or malformed
  }
  return SEED_EDITIONS;
}

export default function App() {
  const [editions, setEditions] = useState<BriefingEdition[]>(loadSavedEditions);
  const [activeEditionId, setActiveEditionId] = useState<string>(
    () => loadSavedEditions()[0]?.id ?? SEED_EDITIONS[0].id
  );
  const [activeSection, setActiveSection] = useState<AppSection>('briefing');
  const [isCurateOpen, setIsCurateOpen] = useState(false);
  const [isCurating, setIsCurating] = useState(false);
  const [curateError, setCurateError] = useState<string | null>(null);

  const activeEdition =
    editions.find((e) => e.id === activeEditionId) ??
    editions[0] ??
    SEED_EDITIONS[0];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(editions));
    } catch {
      // Ignore storage quota errors
    }
  }, [editions]);

  const audio = useBriefingAudio(activeEdition);

  const handleUpdateScriptLine = useCallback(
    (
      segmentKind: 'intro' | 'story' | 'outro',
      storyIndex: number,
      newText: string
    ) => {
      setEditions((prev) =>
        prev.map((ed) => {
          if (ed.id !== activeEdition.id) return ed;
          if (segmentKind === 'intro') {
            return { ...ed, introLine: newText };
          }
          if (segmentKind === 'outro') {
            return { ...ed, outroLine: newText };
          }
          return {
            ...ed,
            stories: ed.stories.map((st, idx) =>
              idx === storyIndex ? { ...st, scriptLine: newText } : st
            ),
          };
        })
      );
    },
    [activeEdition.id]
  );

  const handleRunCuration = async (payload: {
    mode: 'live' | 'notes';
    focusTopic: string;
    rawNotes: string;
  }) => {
    setIsCurating(true);
    setCurateError(null);
    try {
      const nextEditionNum =
        Math.max(...editions.map((e) => e.editionNumber), 148) + 1;
      const response = await fetch('/api/curate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          editionNumber: nextEditionNum,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to run curation pipeline.');
      }
      const created = data.edition as BriefingEdition;
      setEditions((prev) => [created, ...prev]);
      setActiveEditionId(created.id);
      setActiveSection('briefing');
      setIsCurateOpen(false);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to complete curation.';
      setCurateError(msg);
    } finally {
      setIsCurating(false);
    }
  };

  const handleDeleteEdition = (id: string) => {
    setEditions((prev) => {
      const next = prev.filter((e) => e.id !== id);
      if (activeEditionId === id && next[0]) {
        setActiveEditionId(next[0].id);
      }
      return next;
    });
  };

  const handleRestoreDefaults = () => {
    setEditions(SEED_EDITIONS);
    setActiveEditionId(SEED_EDITIONS[0].id);
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-stone-900 flex flex-col">
      <Header
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onOpenCurate={() => {
          setCurateError(null);
          setIsCurateOpen(true);
        }}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8 sm:px-8 sm:py-10 space-y-8">
        {/* Edition Masthead */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
            <span className="font-mono tabular-nums font-medium text-stone-700">
              Edition #{activeEdition.editionNumber}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeEdition.dateLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{activeEdition.focusTopic}</span>
          </div>

          <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-stone-900 text-balance max-w-3xl">
            Five High-Signal AI Developments for 60-Second Delivery
          </h1>

          <p className="max-w-2xl text-[15px] leading-relaxed text-stone-600">
            Daily signal curation filtering announcements, research preprints, and
            tooling shifts down to five concise spoken briefings.
          </p>
        </section>

        {/* Persistent Minimal Audio Player */}
        <AudioDeck
          edition={activeEdition}
          engineMode={audio.engineMode}
          onSwitchEngine={audio.switchEngine}
          voice={audio.voice}
          onChangeVoice={audio.setVoice}
          speed={audio.speed}
          onChangeSpeed={audio.changeSpeed}
          isPlaying={audio.isPlaying}
          isSynthesizing={audio.isSynthesizing}
          ttsError={audio.ttsError}
          onClearTtsError={audio.clearTtsError}
          currentTimeSec={audio.currentTimeSec}
          effectiveTotalSec={audio.effectiveTotalSec}
          activeStoryIndex={audio.activeStoryIndex}
          studioAudioUrl={audio.studioAudioUrl}
          onTogglePlay={audio.togglePlay}
          onSeek={audio.seekTo}
          onSkipStory={audio.skipStory}
        />

        {/* Active View Content */}
        {activeSection === 'briefing' && (
          <BriefingView
            edition={activeEdition}
            segments={audio.segments}
            activeStoryIndex={audio.activeStoryIndex}
            onPlayStory={audio.jumpToStory}
            onOpenScript={() => setActiveSection('script')}
            onOpenPipeline={() => setActiveSection('pipeline')}
          />
        )}

        {activeSection === 'script' && (
          <ScriptView
            edition={activeEdition}
            segments={audio.segments}
            speed={audio.speed}
            activeStoryIndex={audio.activeStoryIndex}
            onPlayStory={audio.jumpToStory}
            onUpdateScriptLine={handleUpdateScriptLine}
          />
        )}

        {activeSection === 'pipeline' && (
          <PipelineView
            edition={activeEdition}
            onOpenCurate={() => {
              setCurateError(null);
              setIsCurateOpen(true);
            }}
          />
        )}

        {activeSection === 'archive' && (
          <ArchiveView
            editions={editions}
            activeEditionId={activeEdition.id}
            onSelectEdition={(id) => {
              setActiveEditionId(id);
              setActiveSection('briefing');
            }}
            onDeleteEdition={handleDeleteEdition}
            onRestoreDefaults={handleRestoreDefaults}
          />
        )}
      </main>

      <footer className="border-t border-stone-200 bg-[#FBF9F5]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-stone-500 sm:px-8">
          <span>Signal Five · Daily 60-Second AI Curation</span>
          <span className="font-mono tabular-nums">
            5 stories · ~60s runtime
          </span>
        </div>
      </footer>

      <CurateModal
        isOpen={isCurateOpen}
        onClose={() => setIsCurateOpen(false)}
        onCurateSuccess={handleRunCuration}
        isSubmitting={isCurating}
        serverError={curateError}
      />
    </div>
  );
}
