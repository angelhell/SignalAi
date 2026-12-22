import { useCallback, useEffect, useState } from 'react';
import { AudioDeck } from './components/AudioDeck';
import { ArchiveView } from './components/ArchiveView';
import { BriefingView } from './components/BriefingView';
import { CurateModal } from './components/CurateModal';
import { Header } from './components/Header';
import { PipelineView } from './components/PipelineView';
import { ScriptView } from './components/ScriptView';
import { VideoPlayerView } from './components/VideoPlayerView';
import { SEED_EDITIONS } from './data/seedEdition';
import { useBriefingAudio } from './hooks/useBriefingAudio';
import type {
  AppSection,
  BriefingEdition,
  VisualMotif,
} from './types/briefing';
import {
  autoBalanceEditionTo60Seconds,
  BASELINE_WORDS_PER_MINUTE,
  ensureShortlist,
  moveSelectedStory,
  normalizeOrdinalPrefix,
  swapCandidateIntoSlot,
} from './utils/curation';

const STORAGE_KEY = 'signal-five-editions-v1';

function hydrateEdition(ed: BriefingEdition): BriefingEdition {
  const seedMatch = SEED_EDITIONS.find((s) => s.id === ed.id);
  const shortlist =
    ed.shortlist && ed.shortlist.length >= 6
      ? ed.shortlist
      : seedMatch?.shortlist ?? ensureShortlist(ed);
  return {
    ...ed,
    shortlist,
    stories: ed.stories.map((st) => ({
      ...st,
      visualMotif:
        st.visualMotif ??
        seedMatch?.stories.find((s) => s.id === st.id)?.visualMotif,
    })),
  };
}

function loadSavedEditions(): BriefingEdition[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_EDITIONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((ed) => hydrateEdition(ed as BriefingEdition));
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
  const [isAiBalancing, setIsAiBalancing] = useState(false);
  const [aiBalanceError, setAiBalanceError] = useState<string | null>(null);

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
          const targetStoryId = ed.stories[storyIndex]?.id;
          return {
            ...ed,
            stories: ed.stories.map((st, idx) =>
              idx === storyIndex ? { ...st, scriptLine: newText } : st
            ),
            shortlist: ed.shortlist?.map((c) =>
              c.id === targetStoryId ? { ...c, scriptLine: newText } : c
            ),
          };
        })
      );
    },
    [activeEdition.id]
  );

  const handleSwapCandidate = useCallback(
    (candidateId: string, targetRank: 1 | 2 | 3 | 4 | 5) => {
      setEditions((prev) =>
        prev.map((ed) =>
          ed.id === activeEdition.id
            ? swapCandidateIntoSlot(ed, candidateId, targetRank)
            : ed
        )
      );
    },
    [activeEdition.id]
  );

  const handleMoveStory = useCallback(
    (storyId: string, direction: -1 | 1) => {
      setEditions((prev) =>
        prev.map((ed) =>
          ed.id === activeEdition.id
            ? moveSelectedStory(ed, storyId, direction)
            : ed
        )
      );
    },
    [activeEdition.id]
  );

  const handleAutoBalanceScript = useCallback(() => {
    setAiBalanceError(null);
    setEditions((prev) =>
      prev.map((ed) =>
        ed.id === activeEdition.id
          ? autoBalanceEditionTo60Seconds(ed, audio.speed)
          : ed
      )
    );
  }, [activeEdition.id, audio.speed]);

  const handleAiBalanceScript = useCallback(async () => {
    setIsAiBalancing(true);
    setAiBalanceError(null);
    try {
      const targetWords = Math.round(BASELINE_WORDS_PER_MINUTE * audio.speed);
      const response = await fetch('/api/balance-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          introLine: activeEdition.introLine,
          scriptLines: activeEdition.stories.map((s) => s.scriptLine),
          outroLine: activeEdition.outroLine,
          targetWords,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to balance script with AI.');
      }

      const nextLines = (data.scriptLines as string[]).map((line, idx) =>
        normalizeOrdinalPrefix(line, idx)
      );

      setEditions((prev) =>
        prev.map((ed) => {
          if (ed.id !== activeEdition.id) return ed;
          const updatedStories = ed.stories.map((st, idx) => ({
            ...st,
            scriptLine: nextLines[idx] ?? st.scriptLine,
          }));
          const lineMap = new Map(updatedStories.map((s) => [s.id, s.scriptLine]));
          return {
            ...ed,
            introLine: String(data.introLine || ed.introLine),
            outroLine: String(data.outroLine || ed.outroLine),
            stories: updatedStories,
            shortlist: ed.shortlist?.map((c) =>
              lineMap.has(c.id) ? { ...c, scriptLine: lineMap.get(c.id)! } : c
            ),
          };
        })
      );
    } catch (err) {
      setAiBalanceError(
        err instanceof Error ? err.message : 'Unable to rewrite script.'
      );
    } finally {
      setIsAiBalancing(false);
    }
  }, [activeEdition, audio.speed]);

  const handleUpdateStoryVisual = useCallback(
    (
      storyId: string,
      patch: { visualMotif?: VisualMotif; customImageUrl?: string | undefined }
    ) => {
      setEditions((prev) =>
        prev.map((ed) => {
          if (ed.id !== activeEdition.id) return ed;
          return {
            ...ed,
            stories: ed.stories.map((st) =>
              st.id === storyId ? { ...st, ...patch } : st
            ),
            shortlist: ed.shortlist?.map((c) =>
              c.id === storyId ? { ...c, ...patch } : c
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
      const created = hydrateEdition(data.edition as BriefingEdition);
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

        {/* Persistent Minimal Audio Player (hidden on Video view where unified Video+Audio stage renders) */}
        {activeSection !== 'video' && (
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
        )}

        {/* Active View Content */}
        {activeSection === 'briefing' && (
          <BriefingView
            edition={activeEdition}
            segments={audio.segments}
            activeStoryIndex={audio.activeStoryIndex}
            onPlayStory={audio.jumpToStory}
            onOpenVideo={() => setActiveSection('video')}
            onOpenScript={() => setActiveSection('script')}
            onOpenPipeline={() => setActiveSection('pipeline')}
          />
        )}

        {activeSection === 'video' && (
          <VideoPlayerView
            edition={activeEdition}
            segments={audio.segments}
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
            actualAudioDurationSec={audio.actualAudioDurationSec}
            studioAudioUrl={audio.studioAudioUrl}
            studioAudioBuffer={audio.studioAudioBuffer}
            onEnsureStudioAudio={audio.generateStudioAudioOnly}
            onTogglePlay={audio.togglePlay}
            onSeek={audio.seekTo}
            onJumpToStory={audio.jumpToStory}
            onSkipStory={audio.skipStory}
            onUpdateStoryVisual={handleUpdateStoryVisual}
          />
        )}

        {activeSection === 'script' && (
          <ScriptView
            edition={activeEdition}
            segments={audio.segments}
            speed={audio.speed}
            activeStoryIndex={audio.activeStoryIndex}
            isAiBalancing={isAiBalancing}
            aiBalanceError={aiBalanceError}
            onClearAiBalanceError={() => setAiBalanceError(null)}
            onPlayStory={audio.jumpToStory}
            onUpdateScriptLine={handleUpdateScriptLine}
            onAutoBalance={handleAutoBalanceScript}
            onAiBalance={handleAiBalanceScript}
          />
        )}

        {activeSection === 'pipeline' && (
          <PipelineView
            edition={activeEdition}
            onOpenCurate={() => {
              setCurateError(null);
              setIsCurateOpen(true);
            }}
            onSwapCandidate={handleSwapCandidate}
            onMoveStory={handleMoveStory}
            onOpenBriefing={() => setActiveSection('briefing')}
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
