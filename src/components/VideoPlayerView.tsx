import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Captions,
  CircleDot,
  Download,
  ImagePlus,
  Info,
  Loader2,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Smartphone,
  Square,
  Volume2,
} from 'lucide-react';
import type {
  AudioEngineMode,
  BriefingEdition,
  TimedSegment,
  VisualMotif,
  VoiceOption,
} from '../types/briefing';
import { inferVisualMotif } from '../utils/curation';
import {
  getScaledTimelineTime,
  getVideoFrameState,
  hitTestTimelinePosition,
  type VideoAspect,
  type VideoTheme,
} from '../utils/videoStoryboard';
import { drawStoryVisualPanel } from '../utils/videoVisuals';

interface StudioAudioResult {
  url: string;
  durationSec: number;
  arrayBuffer: ArrayBuffer;
}

interface VideoPlayerViewProps {
  edition: BriefingEdition;
  segments: TimedSegment[];
  engineMode: AudioEngineMode;
  onSwitchEngine: (mode: AudioEngineMode) => void;
  voice: VoiceOption;
  onChangeVoice: (voice: VoiceOption) => void;
  speed: number;
  onChangeSpeed: (speed: number) => void;
  isPlaying: boolean;
  isSynthesizing: boolean;
  ttsError: string | null;
  onClearTtsError: () => void;
  currentTimeSec: number;
  effectiveTotalSec: number;
  actualAudioDurationSec: number | null;
  studioAudioUrl: string | null;
  studioAudioBuffer: ArrayBuffer | null;
  onEnsureStudioAudio: () => Promise<StudioAudioResult | null>;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onJumpToStory: (storyIndex: number) => void;
  onSkipStory: (direction: -1 | 1) => void;
  onUpdateStoryVisual: (
    storyId: string,
    patch: { visualMotif?: VisualMotif; customImageUrl?: string | undefined }
  ) => void;
}

const VOICES: VoiceOption[] = ['Kore', 'Charon', 'Fenrir', 'Zephyr', 'Puck'];
const SPEEDS = [0.9, 1.0, 1.15, 1.25];

const MOTIF_OPTIONS: Array<{ value: VisualMotif; label: string }> = [
  { value: 'throughput-bars', label: 'Throughput Bars' },
  { value: 'sandbox-graph', label: 'Architecture Graph' },
  { value: 'audio-spectrum', label: 'Audio Spectrum' },
  { value: 'horizon-curve', label: 'Horizon Curve' },
  { value: 'schema-grid', label: 'Compliance Grid' },
];

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const offscreen = document.createElement('canvas');
        offscreen.width = targetW;
        offscreen.height = targetH;
        const octx = offscreen.getContext('2d');
        if (!octx) {
          resolve(String(reader.result));
          return;
        }
        octx.drawImage(img, 0, 0, targetW, targetH);
        resolve(offscreen.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function VideoPlayerView({
  edition,
  segments,
  engineMode,
  onSwitchEngine,
  voice,
  onChangeVoice,
  speed,
  onChangeSpeed,
  isPlaying,
  isSynthesizing,
  ttsError,
  onClearTtsError,
  currentTimeSec,
  effectiveTotalSec,
  actualAudioDurationSec,
  studioAudioUrl,
  studioAudioBuffer,
  onEnsureStudioAudio,
  onTogglePlay,
  onSeek,
  onJumpToStory,
  onSkipStory,
  onUpdateStoryVisual,
}: VideoPlayerViewProps) {
  const [aspect, setAspect] = useState<VideoAspect>('16:9');
  const [theme, setTheme] = useState<VideoTheme>('editorial-light');
  const [showCaptions, setShowCaptions] = useState(true);
  const [showSignalOverlay, setShowSignalOverlay] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingMode, setRecordingMode] = useState<'muxed' | 'video-only' | null>(null);
  const [recordingDurationSec, setRecordingDurationSec] = useState<number | null>(null);
  const [recordingElapsedSec, setRecordingElapsedSec] = useState<number>(0);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [recordedFileLabel, setRecordedFileLabel] = useState<string>('Save .webm');
  const [recordNotice, setRecordNotice] = useState<string | null>(null);
  const [allowVideoOnlyOffer, setAllowVideoOnlyOffer] = useState(false);

  const [selectedSlideIdx, setSelectedSlideIdx] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const smoothTimeRef = useRef<number>(currentTimeSec);
  const lastRafSyncRef = useRef<number>(performance.now());
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const exportAudioCtxRef = useRef<AudioContext | null>(null);
  const exportSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const exportRafRef = useRef<number>(0);

  const displayTimeSec = isRecording && recordingMode === 'muxed' ? recordingElapsedSec : currentTimeSec;
  const displayTotalSec =
    isRecording && recordingMode === 'muxed' && recordingDurationSec
      ? recordingDurationSec
      : effectiveTotalSec || 60;

  useEffect(() => {
    smoothTimeRef.current = currentTimeSec;
    lastRafSyncRef.current = performance.now();
  }, [currentTimeSec]);

  const timelineTimeSec = useMemo(
    () =>
      getScaledTimelineTime(
        segments,
        displayTimeSec,
        isRecording && recordingMode === 'muxed' && recordingDurationSec
          ? recordingDurationSec
          : actualAudioDurationSec
      ),
    [
      segments,
      displayTimeSec,
      isRecording,
      recordingMode,
      recordingDurationSec,
      actualAudioDurationSec,
    ]
  );

  const frameState = useMemo(
    () => getVideoFrameState(segments, edition, timelineTimeSec, displayTotalSec),
    [segments, edition, timelineTimeSec, displayTotalSec]
  );

  // Follow active playing story in the visual editor selector
  useEffect(() => {
    if (frameState.activeSegment && frameState.activeSegment.storyIndex >= 0) {
      setSelectedSlideIdx(frameState.activeSegment.storyIndex);
    }
  }, [frameState.activeSegment]);

  const activeVisualStory =
    edition.stories[selectedSlideIdx] ?? edition.stories[0] ?? null;

  const drawFrame = useCallback(
    (
      renderTimeSec: number,
      overrideAudioDurationSec?: number | null,
      forceAnimated?: boolean
    ) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const isVertical = aspect === '9:16';
      const width = isVertical ? 720 : 1280;
      const height = isVertical ? 1280 : 720;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const audioDur =
        overrideAudioDurationSec !== undefined
          ? overrideAudioDurationSec
          : actualAudioDurationSec;
      const totalForDisplay =
        audioDur && audioDur > 0 ? audioDur : effectiveTotalSec || 60;

      const scaledTime = getScaledTimelineTime(segments, renderTimeSec, audioDur);
      const state = getVideoFrameState(segments, edition, scaledTime, totalForDisplay);

      const isDark = theme === 'studio-dark';
      const bg = isDark ? '#141413' : '#FBF9F5';
      const surface = isDark ? '#1E1D1B' : '#FFFFFF';
      const surfaceAlt = isDark ? '#272522' : '#F4F0E8';
      const border = isDark ? '#2E2C29' : '#E7E2D8';
      const ink = isDark ? '#F5F2EB' : '#1C1917';
      const muted = isDark ? '#A8A29E' : '#57534E';
      const accent = isDark ? '#60A5FA' : '#1E3A8A';
      const barTrack = isDark ? '#292724' : '#E7E2D8';
      const animated = Boolean(forceAnimated || isPlaying);

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const padX = isVertical ? 44 : 68;
      const padTop = isVertical ? 50 : 44;
      const contentWidth = width - padX * 2;

      // Top 7-chapter progress bar
      const gap = 8;
      let cursorX = padX;
      const totalBarWidth = contentWidth - gap * Math.max(0, state.chapters.length - 1);
      for (const ch of state.chapters) {
        const segW = (ch.widthPct / 100) * totalBarWidth;
        ctx.fillStyle = barTrack;
        ctx.fillRect(cursorX, padTop, segW, 4);
        if (ch.fillPct > 0) {
          ctx.fillStyle = accent;
          ctx.fillRect(cursorX, padTop, segW * (ch.fillPct / 100), 4);
        }
        cursorX += segW + gap;
      }

      // Header metadata row
      const metaY = padTop + 34;
      ctx.font = '500 17px "IBM Plex Mono", monospace';
      ctx.fillStyle = muted;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`SIGNAL FIVE  ·  EDITION #${edition.editionNumber}`, padX, metaY);

      const rightMeta = `${state.elapsedLabel} / ${state.totalLabel}`;
      const rightW = ctx.measureText(rightMeta).width;
      ctx.fillText(rightMeta, width - padX - rightW, metaY);

      ctx.fillStyle = border;
      ctx.fillRect(padX, metaY + 16, contentWidth, 1);

      const bodyTop = metaY + (isVertical ? 56 : 52);
      const waveY = height - (showCaptions ? (isVertical ? 236 : 176) : 92);

      if (state.activeStory) {
        const story = state.activeStory;
        const motif: VisualMotif =
          story.visualMotif ?? inferVisualMotif(story.category, story.headline);

        let customImg: HTMLImageElement | null = null;
        if (story.customImageUrl) {
          const cached = imageCacheRef.current.get(story.customImageUrl);
          if (cached) {
            customImg = cached;
          } else {
            const img = new Image();
            img.onload = () => {
              drawFrame(renderTimeSec, overrideAudioDurationSec, forceAnimated);
            };
            img.src = story.customImageUrl;
            imageCacheRef.current.set(story.customImageUrl, img);
          }
        }

        if (isVertical) {
          // 9:16 Vertical: Copy at top, Visual Panel in middle
          ctx.font = '500 18px "IBM Plex Mono", monospace';
          ctx.fillStyle = accent;
          ctx.fillText(`0${story.rank} / 05   ${story.category.toUpperCase()}`, padX, bodyTop);

          ctx.font = '500 36px "Fraunces", Georgia, serif';
          ctx.fillStyle = ink;
          const headlineLines = wrapCanvasLines(ctx, story.headline, contentWidth);
          let yCursor = bodyTop + 46;
          for (const line of headlineLines.slice(0, 3)) {
            ctx.fillText(line, padX, yCursor);
            yCursor += 44;
          }

          yCursor += 10;
          ctx.font = '400 21px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = muted;
          const summaryLines = wrapCanvasLines(ctx, story.summary, contentWidth);
          for (const line of summaryLines.slice(0, 3)) {
            ctx.fillText(line, padX, yCursor);
            yCursor += 30;
          }

          yCursor += 8;
          ctx.font = '500 15px "IBM Plex Mono", monospace';
          ctx.fillStyle = muted;
          ctx.fillText(`Source: ${story.sourceName}`, padX, yCursor);

          const visualTop = yCursor + 26;
          const visualH = Math.max(210, waveY - visualTop - 22);
          drawStoryVisualPanel(
            ctx,
            { x: padX, y: visualTop, w: contentWidth, h: visualH },
            motif,
            story,
            state.segmentProgress,
            renderTimeSec,
            animated,
            { surface, surfaceAlt, border, ink, muted, accent },
            customImg
          );
        } else {
          // 16:9 Wide: Left editorial copy, Right per-story visual panel
          const leftColW = Math.round(contentWidth * 0.56);
          const rightGap = 36;
          const visualX = padX + leftColW + rightGap;
          const visualW = contentWidth - leftColW - rightGap;
          const visualY = bodyTop - 16;
          const visualH = Math.max(240, waveY - visualY - 22);

          ctx.font = '500 18px "IBM Plex Mono", monospace';
          ctx.fillStyle = accent;
          ctx.fillText(`0${story.rank} / 05   ${story.category.toUpperCase()}`, padX, bodyTop);

          ctx.font = '500 38px "Fraunces", Georgia, serif';
          ctx.fillStyle = ink;
          const headlineLines = wrapCanvasLines(ctx, story.headline, leftColW);
          let yCursor = bodyTop + 48;
          for (const line of headlineLines.slice(0, 4)) {
            ctx.fillText(line, padX, yCursor);
            yCursor += 46;
          }

          yCursor += 12;
          ctx.font = '400 20px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = muted;
          const summaryLines = wrapCanvasLines(ctx, story.summary, leftColW);
          for (const line of summaryLines.slice(0, 4)) {
            ctx.fillText(line, padX, yCursor);
            yCursor += 29;
          }

          yCursor += 14;
          ctx.font = '500 15px "IBM Plex Mono", monospace';
          ctx.fillStyle = muted;
          ctx.fillText(`Source: ${story.sourceName}`, padX, yCursor);

          drawStoryVisualPanel(
            ctx,
            { x: visualX, y: visualY, w: visualW, h: visualH },
            motif,
            story,
            state.segmentProgress,
            renderTimeSec,
            animated,
            { surface, surfaceAlt, border, ink, muted, accent },
            customImg
          );
        }
      } else {
        // Intro or Outro slide
        const isOutro = state.activeSegment?.kind === 'outro';
        ctx.font = '500 19px "IBM Plex Mono", monospace';
        ctx.fillStyle = accent;
        ctx.fillText(
          isOutro ? 'BRIEFING COMPLETE' : `${edition.dateLabel.toUpperCase()}`,
          padX,
          bodyTop + 14
        );

        ctx.font = `500 ${isVertical ? 46 : 52}px "Fraunces", Georgia, serif`;
        ctx.fillStyle = ink;
        const titleText = isOutro
          ? 'Five Signals Delivered in 60 Seconds'
          : 'Five High-Signal AI Developments';
        const titleLines = wrapCanvasLines(ctx, titleText, contentWidth);
        let yCursor = bodyTop + 76;
        for (const line of titleLines) {
          ctx.fillText(line, padX, yCursor);
          yCursor += isVertical ? 56 : 62;
        }

        yCursor += 18;
        ctx.font = '400 23px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = muted;
        const subLines = wrapCanvasLines(
          ctx,
          `Focus: ${edition.focusTopic} · Filtered from ${edition.pipeline.scannedCount} scanned developments`,
          contentWidth
        );
        for (const line of subLines) {
          ctx.fillText(line, padX, yCursor);
          yCursor += 33;
        }
      }

      // Audio-reactive waveform strip above captions
      const barCount = isVertical ? 24 : 36;
      const barSpacing = contentWidth / barCount;
      const barW = Math.max(4, barSpacing * 0.45);
      for (let i = 0; i < barCount; i += 1) {
        const phase = renderTimeSec * (animated ? 6.5 : 0) + i * 0.55;
        const envelope = Math.sin((i / (barCount - 1)) * Math.PI);
        const amp = animated
          ? (0.28 + 0.72 * Math.abs(Math.sin(phase) * Math.cos(phase * 0.47))) * envelope
          : 0.16 * envelope + 0.08;
        const barH = Math.max(6, Math.round(amp * 40));
        ctx.fillStyle = i / barCount <= state.segmentProgress ? accent : border;
        ctx.fillRect(
          padX + i * barSpacing,
          waveY + (40 - barH) / 2,
          barW,
          barH
        );
      }

      // Synchronized kinetic captions box
      if (showCaptions && state.captionWords.length > 0) {
        const capBoxH = isVertical ? 136 : 92;
        const capBoxY = height - capBoxH - (isVertical ? 48 : 36);

        ctx.fillStyle = surface;
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(padX, capBoxY, contentWidth, capBoxH, 10);
        ctx.fill();
        ctx.stroke();

        const capFontSize = isVertical ? 25 : 24;
        ctx.font = `500 ${capFontSize}px "Plus Jakarta Sans", sans-serif`;

        const spaceW = ctx.measureText(' ').width;
        const lines: Array<typeof state.captionWords> = [];
        let curLine: typeof state.captionWords = [];
        let curWidth = 0;
        const maxCapWidth = contentWidth - 44;

        for (const item of state.captionWords) {
          const wWidth = ctx.measureText(item.word).width;
          const nextWidth = curLine.length > 0 ? curWidth + spaceW + wWidth : wWidth;
          if (nextWidth <= maxCapWidth) {
            curLine.push(item);
            curWidth = nextWidth;
          } else {
            lines.push(curLine);
            curLine = [item];
            curWidth = wWidth;
          }
        }
        if (curLine.length > 0) lines.push(curLine);

        const capLineH = capFontSize + 9;
        const totalCapTextH = lines.length * capLineH;
        let textY = capBoxY + (capBoxH - totalCapTextH) / 2 + capFontSize * 0.82;

        for (const lineItems of lines.slice(0, 2)) {
          const lineStr = lineItems.map((i) => i.word).join(' ');
          const totalLineW = ctx.measureText(lineStr).width;
          let xWord = padX + (contentWidth - totalLineW) / 2;

          for (const item of lineItems) {
            if (item.state === 'current') {
              ctx.fillStyle = accent;
              ctx.font = `700 ${capFontSize}px "Plus Jakarta Sans", sans-serif`;
            } else if (item.state === 'spoken') {
              ctx.fillStyle = ink;
              ctx.font = `500 ${capFontSize}px "Plus Jakarta Sans", sans-serif`;
            } else {
              ctx.fillStyle = muted;
              ctx.font = `400 ${capFontSize}px "Plus Jakarta Sans", sans-serif`;
            }
            ctx.fillText(item.word, xWord, textY);
            xWord += ctx.measureText(item.word).width + spaceW;
          }
          textY += capLineH;
        }
      }
    },
    [
      aspect,
      theme,
      showCaptions,
      isPlaying,
      segments,
      edition,
      effectiveTotalSec,
      actualAudioDurationSec,
    ]
  );

  // Redraw continuously during normal playback (unless muxed recorder loop owns canvas)
  useEffect(() => {
    if (isRecording && recordingMode === 'muxed') return;
    if (!isPlaying) {
      drawFrame(currentTimeSec);
      return;
    }

    let rafId = 0;
    const tick = () => {
      const elapsedSinceSync = (performance.now() - lastRafSyncRef.current) / 1000;
      const interpolated = Math.min(
        effectiveTotalSec || 60,
        smoothTimeRef.current + elapsedSinceSync
      );
      drawFrame(interpolated);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, isRecording, recordingMode, currentTimeSec, effectiveTotalSec, drawFrame]);

  // Redraw immediately when visual settings change while paused
  useEffect(() => {
    if (isRecording && recordingMode === 'muxed') return;
    drawFrame(currentTimeSec);
  }, [aspect, theme, showCaptions, edition, currentTimeSec, isRecording, recordingMode, drawFrame]);

  const stopRecordingCleanup = useCallback(() => {
    if (exportRafRef.current) {
      window.cancelAnimationFrame(exportRafRef.current);
      exportRafRef.current = 0;
    }
    if (exportSourceRef.current) {
      try {
        exportSourceRef.current.onended = null;
        exportSourceRef.current.stop();
      } catch {
        // Ignore if already stopped
      }
      exportSourceRef.current = null;
    }
    if (exportAudioCtxRef.current) {
      exportAudioCtxRef.current.close().catch(() => {});
      exportAudioCtxRef.current = null;
    }
    setRecordingMode(null);
    setRecordingDurationSec(null);
    setRecordingElapsedSec(0);
  }, []);

  const stopActiveCapture = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      stopRecordingCleanup();
      setIsRecording(false);
    }
  }, [stopRecordingCleanup]);

  const startVideoOnlyCapture = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      setRecordNotice('Video recording is not supported in this browser.');
      return;
    }

    try {
      setRecordNotice('Recording video-only .webm. Click Stop Capture when finished.');
      setAllowVideoOnlyOffer(false);
      if (recordedVideoUrl) {
        URL.revokeObjectURL(recordedVideoUrl);
        setRecordedVideoUrl(null);
      }

      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';

      const recorder = new MediaRecorder(stream, { mimeType });
      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedVideoUrl(url);
        setRecordedFileLabel('Save Video .webm');
        setIsRecording(false);
        stopRecordingCleanup();
        setRecordNotice('Video-only .webm capture ready to download.');
      };

      recorderRef.current = recorder;
      setRecordingMode('video-only');
      recorder.start(250);
      setIsRecording(true);
      if (!isPlaying) {
        onTogglePlay();
      }
    } catch {
      setRecordNotice('Unable to start WebM recording in this browser context.');
      setIsRecording(false);
    }
  }, [recordedVideoUrl, stopRecordingCleanup, isPlaying, onTogglePlay]);

  const handleToggleMuxedExport = async () => {
    if (isRecording) {
      stopActiveCapture();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      setRecordNotice('WebM recording is not supported in this browser.');
      return;
    }

    if (isPlaying) {
      onTogglePlay();
    }

    setRecordNotice('Preparing Studio TTS audio + 30fps canvas mux...');
    setAllowVideoOnlyOffer(false);

    let bufferToMux = studioAudioBuffer;
    if (!bufferToMux) {
      const generated = await onEnsureStudioAudio();
      bufferToMux = generated?.arrayBuffer ?? null;
    }

    if (!bufferToMux) {
      setRecordNotice(
        'Studio TTS audio requires a Gemini API key in Settings > Secrets to mux audio + video. You can still export a silent visual .webm track below.'
      );
      setAllowVideoOnlyOffer(true);
      return;
    }

    try {
      if (recordedVideoUrl) {
        URL.revokeObjectURL(recordedVideoUrl);
        setRecordedVideoUrl(null);
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      exportAudioCtxRef.current = audioCtx;
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const decoded = await audioCtx.decodeAudioData(bufferToMux.slice(0));
      const audioDest = audioCtx.createMediaStreamDestination();
      const source = audioCtx.createBufferSource();
      source.buffer = decoded;
      source.connect(audioDest);
      source.connect(audioCtx.destination);
      exportSourceRef.current = source;

      const canvasStream = canvas.captureStream(30);
      const combinedTracks = [
        ...canvasStream.getVideoTracks(),
        ...audioDest.stream.getAudioTracks(),
      ];
      const combinedStream = new MediaStream(combinedTracks);

      const mimeCandidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mimeType =
        mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

      const recorder = new MediaRecorder(combinedStream, { mimeType });
      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedVideoUrl(url);
        setRecordedFileLabel('Save Muxed .webm');
        setIsRecording(false);
        stopRecordingCleanup();
        setRecordNotice('Muxed audio + video .webm export complete.');
      };

      recorderRef.current = recorder;
      setRecordingMode('muxed');
      setRecordingDurationSec(decoded.duration);
      setRecordingElapsedSec(0);
      setIsRecording(true);
      setRecordNotice(
        `Recording muxed audio + video (${Math.round(decoded.duration)}s)...`
      );

      drawFrame(0, decoded.duration, true);
      recorder.start(250);
      const startPerf = performance.now();
      source.start(0);

      source.onended = () => {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      };

      const renderMuxLoop = () => {
        const elapsed = (performance.now() - startPerf) / 1000;
        const clamped = Math.min(decoded.duration, elapsed);
        setRecordingElapsedSec(clamped);
        drawFrame(clamped, decoded.duration, true);
        if (elapsed < decoded.duration && recorderRef.current?.state === 'recording') {
          exportRafRef.current = window.requestAnimationFrame(renderMuxLoop);
        }
      };
      exportRafRef.current = window.requestAnimationFrame(renderMuxLoop);
    } catch (err) {
      stopRecordingCleanup();
      setIsRecording(false);
      setRecordNotice(
        err instanceof Error
          ? `Muxed export failed: ${err.message}`
          : 'Unable to mux audio and video in this browser.'
      );
      setAllowVideoOnlyOffer(true);
    }
  };

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      stopRecordingCleanup();
    };
  }, [stopRecordingCleanup]);

  const handleScrubBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isRecording) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const norm = (e.clientX - rect.left) / rect.width;
    const { targetSec } = hitTestTimelinePosition(segments, norm, effectiveTotalSec || 60);
    onSeek(targetSec);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeVisualStory) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      onUpdateStoryVisual(activeVisualStory.id, { customImageUrl: dataUrl });
    } catch (err) {
      setRecordNotice(
        err instanceof Error ? err.message : 'Unable to load slide image.'
      );
    }
  };

  return (
    <section
      aria-label="Interactive 60-Second Video Briefing"
      data-testid="video-player-section"
      data-playing={isPlaying ? 'true' : 'false'}
      data-aspect={aspect}
      data-theme={theme}
      className="space-y-5"
    >
      {/* Video Stage Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-stone-200 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Video aspect ratio"
            className="inline-flex rounded-md bg-stone-100 p-0.5"
          >
            <button
              type="button"
              onClick={() => setAspect('16:9')}
              aria-pressed={aspect === '16:9'}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                aspect === '16:9'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              <span>16:9 Wide</span>
            </button>
            <button
              type="button"
              onClick={() => setAspect('9:16')}
              aria-pressed={aspect === '9:16'}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                aspect === '9:16'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>9:16 Vertical</span>
            </button>
          </div>

          <div
            role="group"
            aria-label="Video theme"
            className="inline-flex rounded-md bg-stone-100 p-0.5"
          >
            <button
              type="button"
              onClick={() => setTheme('editorial-light')}
              aria-pressed={theme === 'editorial-light'}
              className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                theme === 'editorial-light'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Paper
            </button>
            <button
              type="button"
              onClick={() => setTheme('studio-dark')}
              aria-pressed={theme === 'studio-dark'}
              className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                theme === 'studio-dark'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Studio Dark
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCaptions((prev) => !prev)}
            aria-pressed={showCaptions}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showCaptions
                ? 'border-[#1E3A8A] bg-[#1E3A8A]/10 text-[#1E3A8A]'
                : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Captions className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Captions</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSignalOverlay((prev) => !prev)}
            aria-pressed={showSignalOverlay}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showSignalOverlay
                ? 'border-[#1E3A8A] bg-[#1E3A8A]/10 text-[#1E3A8A]'
                : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Story Context</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMuxedExport}
            disabled={isSynthesizing}
            data-testid="export-muxed-webm"
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
              isRecording
                ? 'border-red-600 bg-red-600 text-white hover:bg-red-700'
                : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Stop Capture</span>
              </>
            ) : (
              <>
                <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export Muxed .webm</span>
              </>
            )}
          </button>

          {recordedVideoUrl && (
            <a
              href={recordedVideoUrl}
              download={`signal-five-video-${edition.editionNumber}.webm`}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-stone-900 px-3 text-xs font-medium text-white hover:bg-stone-800 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{recordedFileLabel}</span>
            </a>
          )}
        </div>
      </div>

      {recordNotice && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-md border border-stone-200 bg-white px-4 py-3 text-xs text-stone-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{recordNotice}</span>
          <div className="flex items-center gap-2 shrink-0">
            {allowVideoOnlyOffer && !isRecording && (
              <button
                type="button"
                onClick={startVideoOnlyCapture}
                className="rounded border border-stone-300 bg-[#FBF9F5] px-2.5 py-1 font-medium text-stone-900 hover:bg-stone-100 whitespace-nowrap"
              >
                Export Video-Only .webm
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setRecordNotice(null);
                setAllowVideoOnlyOffer(false);
              }}
              className="px-2 py-1 text-stone-500 hover:text-stone-900"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Video Viewport Frame */}
      <div className="rounded-lg border border-stone-200 bg-white p-4 sm:p-5 space-y-4">
        <div
          className={`relative mx-auto overflow-hidden rounded-md border border-stone-200 ${
            aspect === '9:16' ? 'max-w-[360px] aspect-[9/16]' : 'w-full aspect-video'
          }`}
        >
          <canvas
            ref={canvasRef}
            data-testid="video-canvas"
            className="block h-full w-full"
          />

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={isRecording}
            aria-label={isPlaying ? 'Pause interactive video' : 'Play interactive video'}
            className="group absolute inset-0 flex items-center justify-center bg-transparent focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#1E3A8A]"
          >
            {!isPlaying && !isSynthesizing && !isRecording && (
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#1E3A8A]/90 text-white shadow-md transition-transform group-hover:scale-105">
                <Play className="h-6 w-6 ml-0.5" aria-hidden="true" />
              </span>
            )}
          </button>

          {showSignalOverlay && (
            <div
              role="region"
              aria-label="Active story signal context"
              className="absolute inset-x-4 top-14 z-10 rounded-md border border-stone-200 bg-[#FBF9F5]/95 p-4 text-left shadow-lg backdrop-blur-xs sm:inset-x-6"
            >
              {frameState.activeStory ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                    <span className="font-mono font-medium text-[#1E3A8A]">
                      Story 0{frameState.activeStory.rank} ·{' '}
                      {frameState.activeStory.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSignalOverlay(false)}
                      className="font-medium text-stone-600 hover:text-stone-900"
                    >
                      Close
                    </button>
                  </div>
                  <p className="text-sm font-medium text-stone-900">
                    {frameState.activeStory.headline}
                  </p>
                  <p className="text-xs leading-relaxed text-stone-700">
                    <strong className="font-medium text-stone-900">
                      Why it made the cut:{' '}
                    </strong>
                    {frameState.activeStory.signalReason}
                  </p>
                  {frameState.activeStory.sourceUrl && (
                    <a
                      href={frameState.activeStory.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A8A] hover:underline"
                    >
                      <span>Open {frameState.activeStory.sourceName}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4 text-xs text-stone-700">
                  <span>
                    Edition #{edition.editionNumber} · Filtered{' '}
                    {edition.pipeline.scannedCount} items down to 5 high-signal
                    stories.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSignalOverlay(false)}
                    className="font-medium text-stone-900 underline shrink-0"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Interactive Chapter & Scrubber Bar */}
        <div className="space-y-2.5">
          <div
            onClick={handleScrubBarClick}
            className="h-2 w-full cursor-pointer rounded-full bg-stone-100 overflow-hidden"
            title="Click to seek video and audio"
          >
            <div
              className="h-full bg-[#1E3A8A] transition-[width] duration-150"
              style={{
                width: `${
                  displayTotalSec > 0
                    ? Math.min(100, (displayTimeSec / displayTotalSec) * 100)
                    : 0
                }%`,
              }}
            />
          </div>

          <div
            role="group"
            aria-label="Interactive video chapters"
            className="grid grid-cols-7 gap-1 sm:gap-1.5"
          >
            {frameState.chapters.map((ch) => (
              <button
                key={ch.id}
                type="button"
                disabled={isRecording}
                onClick={() => {
                  if (ch.storyIndex >= 0) {
                    setSelectedSlideIdx(ch.storyIndex);
                    onJumpToStory(ch.storyIndex);
                  } else {
                    onSeek(
                      effectiveTotalSec > 0
                        ? (ch.startSec /
                            (segments[segments.length - 1]?.endSec || 60)) *
                            effectiveTotalSec
                        : ch.startSec
                    );
                  }
                }}
                aria-label={`Jump video to ${ch.label}`}
                aria-current={ch.isActive ? 'true' : undefined}
                className={`relative overflow-hidden rounded border px-1 py-2 text-center font-mono text-[11px] sm:px-2 sm:text-xs tabular-nums transition-colors whitespace-nowrap disabled:opacity-60 ${
                  ch.isActive
                    ? 'border-[#1E3A8A] bg-[#1E3A8A]/10 font-medium text-[#1E3A8A]'
                    : 'border-stone-200 bg-[#FBF9F5] text-stone-600 hover:border-stone-300 hover:text-stone-900'
                }`}
              >
                <span className="relative z-10">{ch.shortLabel}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Per-Story Slide Visual Studio Bar */}
        {activeVisualStory && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-stone-200 bg-[#FBF9F5] px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <label
                htmlFor="slide-visual-story-select"
                className="font-medium text-stone-700"
              >
                Slide Visual:
              </label>
              <select
                id="slide-visual-story-select"
                value={selectedSlideIdx}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setSelectedSlideIdx(idx);
                  const seg = segments.find((s) => s.storyIndex === idx);
                  if (seg && !isPlaying && !isRecording) {
                    onSeek(
                      effectiveTotalSec > 0
                        ? ((seg.startSec + 0.5) /
                            (segments[segments.length - 1]?.endSec || 60)) *
                            effectiveTotalSec
                        : seg.startSec + 0.5
                    );
                  }
                }}
                className="max-w-full min-w-0 rounded border border-stone-200 bg-white px-2 py-1 text-xs font-medium text-stone-800"
              >
                {edition.stories.map((st, idx) => (
                  <option key={st.id} value={idx}>
                    Story 0{st.rank} — {st.category}
                  </option>
                ))}
              </select>

              <select
                aria-label="Slide visual motif"
                value={
                  activeVisualStory.visualMotif ??
                  inferVisualMotif(
                    activeVisualStory.category,
                    activeVisualStory.headline
                  )
                }
                onChange={(e) =>
                  onUpdateStoryVisual(activeVisualStory.id, {
                    visualMotif: e.target.value as VisualMotif,
                    customImageUrl: undefined,
                  })
                }
                className="max-w-full min-w-0 rounded border border-stone-200 bg-white px-2 py-1 text-xs font-medium text-stone-800"
              >
                {MOTIF_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50">
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {activeVisualStory.customImageUrl
                    ? 'Replace Image'
                    : 'Upload Image'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>
              {activeVisualStory.customImageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateStoryVisual(activeVisualStory.id, {
                      customImageUrl: undefined,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-600 hover:text-stone-900"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset Diagram</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Synchronized Video + Audio Transport Controls */}
        <div className="flex flex-col gap-3 border-t border-stone-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={isSynthesizing || isRecording}
              className="flex h-10 items-center justify-center gap-2 rounded-md bg-[#1E3A8A] px-3.5 sm:px-4 text-xs font-medium text-white transition-colors hover:bg-[#172D6E] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSynthesizing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Synthesizing Audio</span>
                </>
              ) : isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pause Video</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Play Video + Audio</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isRecording}
              onClick={() => onSkipStory(-1)}
              aria-label="Previous chapter"
              className="flex h-10 w-9 sm:w-10 items-center justify-center rounded-md border border-stone-200 text-stone-700 hover:bg-stone-50 shrink-0 disabled:opacity-50"
            >
              <SkipBack className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isRecording}
              onClick={() => onSkipStory(1)}
              aria-label="Next chapter"
              className="flex h-10 w-9 sm:w-10 items-center justify-center rounded-md border border-stone-200 text-stone-700 hover:bg-stone-50 shrink-0 disabled:opacity-50"
            >
              <SkipForward className="h-4 w-4" aria-hidden="true" />
            </button>

            <span
              data-testid="video-timecode"
              className="ml-1 font-mono text-xs font-medium tabular-nums text-stone-800 whitespace-nowrap shrink-0"
            >
              {frameState.elapsedLabel} / {frameState.totalLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
              <div
                role="group"
                aria-label="Video audio engine"
                className="inline-flex rounded-md bg-stone-100 p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onSwitchEngine('browser-speech')}
                  className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    engineMode === 'browser-speech'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Instant Voice
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchEngine('gemini-tts')}
                  className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    engineMode === 'gemini-tts'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Studio TTS
                </button>
              </div>
            </div>

            {engineMode === 'gemini-tts' && (
              <select
                aria-label="Studio TTS voice"
                value={voice}
                onChange={(e) => onChangeVoice(e.target.value as VoiceOption)}
                className="rounded-md border border-stone-200 bg-white px-2 py-1 text-xs font-medium text-stone-800"
              >
                {VOICES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center gap-1">
              {SPEEDS.map((s) => {
                const label =
                  s === 0.9 || s === 1.0 ? `${s.toFixed(1)}x` : `${s.toFixed(2)}x`;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onChangeSpeed(s)}
                    aria-pressed={speed === s}
                    className={`rounded px-2 py-1 font-mono text-xs tabular-nums whitespace-nowrap ${
                      speed === s
                        ? 'bg-stone-900 text-white'
                        : 'text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {studioAudioUrl && engineMode === 'gemini-tts' && (
              <a
                href={studioAudioUrl}
                download={`signal-five-edition-${edition.editionNumber}.wav`}
                className="inline-flex h-8 items-center gap-1 rounded border border-stone-200 px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>WAV</span>
              </a>
            )}
          </div>
        </div>

        {ttsError && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between"
          >
            <span>{ttsError}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onClearTtsError();
                  onSwitchEngine('browser-speech');
                }}
                className="rounded border border-amber-400 bg-white px-2.5 py-1 font-medium text-amber-950 hover:bg-amber-100 whitespace-nowrap"
              >
                Use Instant Voice
              </button>
              <button
                type="button"
                onClick={onClearTtsError}
                className="px-2 py-1 text-amber-800 hover:text-amber-950"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
