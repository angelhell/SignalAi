import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AudioEngineMode,
  BriefingEdition,
  TimedSegment,
  VoiceOption,
} from '../types/briefing';
import {
  buildFullNarrationText,
  buildTimedSegments,
  findActiveStoryIndexAtTime,
} from '../utils/curation';

interface CachedAudio {
  url: string;
  durationSec: number;
  arrayBuffer: ArrayBuffer;
}

export function useBriefingAudio(edition: BriefingEdition) {
  const [engineMode, setEngineMode] = useState<AudioEngineMode>('browser-speech');
  const [voice, setVoice] = useState<VoiceOption>('Kore');
  const [speed, setSpeed] = useState<number>(1.0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isSynthesizing, setIsSynthesizing] = useState<boolean>(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [actualAudioDurationSec, setActualAudioDurationSec] = useState<number | null>(null);
  const [studioAudioUrl, setStudioAudioUrl] = useState<string | null>(null);
  const [studioAudioBuffer, setStudioAudioBuffer] = useState<ArrayBuffer | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, CachedAudio>>(new Map());
  const timerRef = useRef<number | null>(null);
  const isPlayingRef = useRef<boolean>(false);

  const segments: TimedSegment[] = useMemo(
    () => buildTimedSegments(edition, speed),
    [edition, speed]
  );

  const estimatedTotalSec = useMemo(
    () => (segments.length > 0 ? segments[segments.length - 1].endSec : 60),
    [segments]
  );

  const effectiveTotalSec =
    engineMode === 'gemini-tts' && actualAudioDurationSec
      ? actualAudioDurationSec
      : estimatedTotalSec;

  const activeStoryIndex = useMemo(() => {
    if (!isPlaying && currentTimeSec === 0) return -1;
    if (engineMode === 'gemini-tts' && actualAudioDurationSec && estimatedTotalSec > 0) {
      const scaledTime = (currentTimeSec / actualAudioDurationSec) * estimatedTotalSec;
      return findActiveStoryIndexAtTime(segments, scaledTime);
    }
    return findActiveStoryIndexAtTime(segments, currentTimeSec);
  }, [
    isPlaying,
    currentTimeSec,
    engineMode,
    actualAudioDurationSec,
    estimatedTotalSec,
    segments,
  ]);

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopBrowserSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const stopAllPlayback = useCallback(() => {
    clearTimers();
    stopBrowserSpeech();
    if (audioRef.current) {
      audioRef.current.pause();
    }
    isPlayingRef.current = false;
    setIsPlaying(false);
  }, [clearTimers, stopBrowserSpeech]);

  const narrationKey = useMemo(() => {
    const text = buildFullNarrationText(edition);
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) {
      hash = (hash * 31 + text.charCodeAt(i)) | 0;
    }
    return `${edition.id}:${voice}:${text.length}:${hash}`;
  }, [edition, voice]);

  // Reset when edition, voice, or script narration changes
  useEffect(() => {
    stopAllPlayback();
    setCurrentTimeSec(0);
    setTtsError(null);
    const cached = audioCacheRef.current.get(narrationKey);
    setStudioAudioUrl(cached ? cached.url : null);
    setStudioAudioBuffer(cached ? cached.arrayBuffer : null);
    setActualAudioDurationSec(cached ? cached.durationSec : null);
  }, [narrationKey, stopAllPlayback]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimers();
      stopBrowserSpeech();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [clearTimers, stopBrowserSpeech]);

  const startBrowserPlaybackFrom = useCallback(
    (startSec: number) => {
      clearTimers();
      stopBrowserSpeech();

      const clampedStart = Math.max(0, Math.min(startSec, estimatedTotalSec));
      setCurrentTimeSec(clampedStart);
      isPlayingRef.current = true;
      setIsPlaying(true);

      // Speak remaining segments via Web Speech API if available
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const remaining = segments.filter((seg) => seg.endSec > clampedStart);
        remaining.forEach((seg) => {
          const utterance = new SpeechSynthesisUtterance(seg.text);
          utterance.rate = speed;
          window.speechSynthesis.speak(utterance);
        });
      }

      const startedAt = performance.now();
      timerRef.current = window.setInterval(() => {
        if (!isPlayingRef.current) return;
        const elapsed = (performance.now() - startedAt) / 1000;
        const nextTime = clampedStart + elapsed;
        if (nextTime >= estimatedTotalSec) {
          clearTimers();
          stopBrowserSpeech();
          isPlayingRef.current = false;
          setIsPlaying(false);
          setCurrentTimeSec(0);
        } else {
          setCurrentTimeSec(nextTime);
        }
      }, 150);
    },
    [clearTimers, stopBrowserSpeech, estimatedTotalSec, segments, speed]
  );

  const ensureStudioAudio = useCallback(async (): Promise<CachedAudio | null> => {
    const cached = audioCacheRef.current.get(narrationKey);
    if (cached) {
      setStudioAudioUrl(cached.url);
      setStudioAudioBuffer(cached.arrayBuffer);
      setActualAudioDurationSec(cached.durationSec);
      return cached;
    }

    setIsSynthesizing(true);
    setTtsError(null);
    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: buildFullNarrationText(edition),
          voice,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to synthesize briefing audio.');
      }

      const byteChars = atob(data.audioBase64);
      const byteNums = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i += 1) {
        byteNums[i] = byteChars.charCodeAt(i);
      }
      const arrayBuffer = byteNums.buffer.slice(0);
      const blob = new Blob([byteNums], { type: data.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);

      const durationSec = await new Promise<number>((resolve) => {
        const probe = new Audio(url);
        probe.addEventListener('loadedmetadata', () => {
          resolve(Number.isFinite(probe.duration) ? probe.duration : estimatedTotalSec);
        });
        probe.addEventListener('error', () => resolve(estimatedTotalSec));
      });

      const entry: CachedAudio = { url, durationSec, arrayBuffer };
      audioCacheRef.current.set(narrationKey, entry);
      setStudioAudioUrl(url);
      setStudioAudioBuffer(arrayBuffer);
      setActualAudioDurationSec(durationSec);
      return entry;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate studio audio.';
      setTtsError(msg);
      return null;
    } finally {
      setIsSynthesizing(false);
    }
  }, [edition, voice, narrationKey, estimatedTotalSec]);

  const startStudioPlaybackFrom = useCallback(
    async (startSec: number) => {
      const entry = await ensureStudioAudio();
      if (!entry) return;

      clearTimers();
      stopBrowserSpeech();

      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;
      if (audio.src !== entry.url) {
        audio.src = entry.url;
      }
      audio.playbackRate = speed;
      audio.currentTime = Math.max(0, Math.min(startSec, entry.durationSec));

      audio.ontimeupdate = () => {
        setCurrentTimeSec(audio.currentTime);
      };
      audio.onended = () => {
        isPlayingRef.current = false;
        setIsPlaying(false);
        setCurrentTimeSec(0);
      };

      try {
        await audio.play();
        isPlayingRef.current = true;
        setIsPlaying(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Browser blocked audio playback.';
        setTtsError(msg);
        isPlayingRef.current = false;
        setIsPlaying(false);
      }
    },
    [ensureStudioAudio, clearTimers, stopBrowserSpeech, speed]
  );

  const togglePlay = useCallback(async () => {
    if (isPlaying) {
      stopAllPlayback();
      return;
    }
    const resumeAt = currentTimeSec >= effectiveTotalSec - 0.5 ? 0 : currentTimeSec;
    if (engineMode === 'gemini-tts') {
      await startStudioPlaybackFrom(resumeAt);
    } else {
      startBrowserPlaybackFrom(resumeAt);
    }
  }, [
    isPlaying,
    stopAllPlayback,
    currentTimeSec,
    effectiveTotalSec,
    engineMode,
    startStudioPlaybackFrom,
    startBrowserPlaybackFrom,
  ]);

  const seekTo = useCallback(
    async (targetSec: number) => {
      const clamped = Math.max(0, Math.min(targetSec, effectiveTotalSec));
      setCurrentTimeSec(clamped);
      if (isPlaying) {
        if (engineMode === 'gemini-tts') {
          await startStudioPlaybackFrom(clamped);
        } else {
          startBrowserPlaybackFrom(clamped);
        }
      } else if (engineMode === 'gemini-tts' && audioRef.current) {
        audioRef.current.currentTime = clamped;
      }
    },
    [
      effectiveTotalSec,
      isPlaying,
      engineMode,
      startStudioPlaybackFrom,
      startBrowserPlaybackFrom,
    ]
  );

  const jumpToStory = useCallback(
    async (storyIndex: number) => {
      const seg = segments.find((s) => s.storyIndex === storyIndex);
      if (!seg) return;
      let targetSec = seg.startSec;
      if (engineMode === 'gemini-tts' && actualAudioDurationSec && estimatedTotalSec > 0) {
        targetSec = (seg.startSec / estimatedTotalSec) * actualAudioDurationSec;
      }
      if (engineMode === 'gemini-tts') {
        await startStudioPlaybackFrom(targetSec);
      } else {
        startBrowserPlaybackFrom(targetSec);
      }
    },
    [
      segments,
      engineMode,
      actualAudioDurationSec,
      estimatedTotalSec,
      startStudioPlaybackFrom,
      startBrowserPlaybackFrom,
    ]
  );

  const skipStory = useCallback(
    async (direction: -1 | 1) => {
      const nextIdx =
        activeStoryIndex === -1
          ? direction === 1
            ? 0
            : 4
          : Math.max(0, Math.min(4, activeStoryIndex + direction));
      await jumpToStory(nextIdx);
    },
    [activeStoryIndex, jumpToStory]
  );

  const changeSpeed = useCallback(
    (newSpeed: number) => {
      const oldSegments = buildTimedSegments(edition, speed);
      const oldTotal =
        oldSegments.length > 0 ? oldSegments[oldSegments.length - 1].endSec : 60;
      const newSegments = buildTimedSegments(edition, newSpeed);
      const newTotal =
        newSegments.length > 0 ? newSegments[newSegments.length - 1].endSec : 60;

      const scaledTime =
        oldTotal > 0 && newTotal > 0
          ? (currentTimeSec / oldTotal) * newTotal
          : currentTimeSec;

      setSpeed(newSpeed);
      if (engineMode === 'browser-speech') {
        setCurrentTimeSec(scaledTime);
        if (isPlaying) {
          // Defer restart on next tick with updated segments via direct calculation
          clearTimers();
          stopBrowserSpeech();
          isPlayingRef.current = true;
          setIsPlaying(true);

          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            const remaining = newSegments.filter((seg) => seg.endSec > scaledTime);
            remaining.forEach((seg) => {
              const utterance = new SpeechSynthesisUtterance(seg.text);
              utterance.rate = newSpeed;
              window.speechSynthesis.speak(utterance);
            });
          }

          const startedAt = performance.now();
          timerRef.current = window.setInterval(() => {
            if (!isPlayingRef.current) return;
            const elapsed = (performance.now() - startedAt) / 1000;
            const nextTime = scaledTime + elapsed;
            if (nextTime >= newTotal) {
              clearTimers();
              stopBrowserSpeech();
              isPlayingRef.current = false;
              setIsPlaying(false);
              setCurrentTimeSec(0);
            } else {
              setCurrentTimeSec(nextTime);
            }
          }, 150);
        }
      } else if (audioRef.current) {
        audioRef.current.playbackRate = newSpeed;
      }
    },
    [
      edition,
      speed,
      currentTimeSec,
      engineMode,
      isPlaying,
      clearTimers,
      stopBrowserSpeech,
    ]
  );

  const switchEngine = useCallback(
    (mode: AudioEngineMode) => {
      stopAllPlayback();
      setCurrentTimeSec(0);
      setTtsError(null);
      setEngineMode(mode);
    },
    [stopAllPlayback]
  );

  return {
    engineMode,
    switchEngine,
    voice,
    setVoice,
    speed,
    changeSpeed,
    isPlaying,
    isSynthesizing,
    ttsError,
    clearTtsError: () => setTtsError(null),
    currentTimeSec,
    effectiveTotalSec,
    actualAudioDurationSec,
    activeStoryIndex,
    segments,
    studioAudioUrl,
    studioAudioBuffer,
    togglePlay,
    seekTo,
    jumpToStory,
    skipStory,
    generateStudioAudioOnly: ensureStudioAudio,
  };
}
