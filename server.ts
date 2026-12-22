import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_VOICES = new Set(['Kore', 'Charon', 'Fenrir', 'Zephyr', 'Puck']);

function getGeminiClients() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return {
    ai: new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    }),
    audioAi: new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    }),
  };
}

let cachedClients: ReturnType<typeof getGeminiClients> | null = null;
function ensureClients() {
  if (!cachedClients) {
    cachedClients = getGeminiClients();
  }
  return cachedClients;
}

const CURATION_SCHEMA = {
  type: 'object',
  properties: {
    introLine: {
      type: 'string',
      description: 'Crisp 8 to 12 word spoken opening for a 60-second AI briefing.',
    },
    outroLine: {
      type: 'string',
      description: 'Crisp 8 to 12 word spoken closing line.',
    },
    stories: {
      type: 'array',
      description: 'Exactly 5 ranked high-signal AI stories.',
      items: {
        type: 'object',
        properties: {
          rank: { type: 'integer' },
          category: { type: 'string' },
          headline: { type: 'string' },
          summary: { type: 'string' },
          scriptLine: {
            type: 'string',
            description: 'Spoken 22 to 27 word script segment for 60-second delivery.',
          },
          signalReason: { type: 'string' },
          sourceName: { type: 'string' },
          sourceUrl: { type: 'string' },
        },
        required: [
          'rank',
          'category',
          'headline',
          'summary',
          'scriptLine',
          'signalReason',
          'sourceName',
        ],
      },
    },
    pipeline: {
      type: 'object',
      properties: {
        scannedCount: { type: 'integer' },
        shortlistedCount: { type: 'integer' },
        filteredOut: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              category: { type: 'string' },
              reason: { type: 'string' },
            },
            required: ['headline', 'category', 'reason'],
          },
        },
      },
      required: ['scannedCount', 'shortlistedCount', 'filteredOut'],
    },
  },
  required: ['introLine', 'outroLine', 'stories', 'pipeline'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({ ok: true, geminiConfigured: hasKey });
  });

  app.post('/api/curate', async (req, res) => {
    const clients = ensureClients();
    if (!clients) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Check your Settings > Secrets panel to enable live daily curation.',
      });
      return;
    }

    const body = req.body ?? {};
    const mode = body.mode === 'notes' ? 'notes' : 'live';
    const focusTopic =
      typeof body.focusTopic === 'string' && body.focusTopic.trim()
        ? body.focusTopic.trim().slice(0, 80)
        : 'All High-Signal AI';
    const rawNotes = typeof body.rawNotes === 'string' ? body.rawNotes.trim() : '';
    const editionNumber =
      typeof body.editionNumber === 'number' && Number.isFinite(body.editionNumber)
        ? body.editionNumber
        : 149;

    if (mode === 'notes' && rawNotes.length < 40) {
      res.status(400).json({
        error:
          'Please provide at least 40 characters of AI news notes to filter into 5 stories.',
      });
      return;
    }

    try {
      let researchContext = rawNotes;
      const citedSources: Array<{ url: string; title?: string }> = [];

      if (mode === 'live') {
        const todayStr = new Date().toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        });

        const researchInteraction = await clients.ai.interactions.create({
          model: 'gemini-helium',
          input: `Research the most important AI engineering, model, tooling, research, and policy developments from the past 24-48 hours as of ${todayStr}. Focus area: "${focusTopic}". List 10-14 concrete candidate items with source names and URLs, plus 3-4 lower-signal hype/funding/duplicate items to exclude.`,
          tools: [{ type: 'google_search' }],
          store: false,
        });

        researchContext = researchInteraction.output_text?.trim() || '';

        for (const step of researchInteraction.steps ?? []) {
          if (step.type === 'model_output') {
            for (const block of step.content ?? []) {
              if (block.type === 'text') {
                for (const ann of block.annotations ?? []) {
                  if (ann.type === 'url_citation' && ann.url) {
                    citedSources.push({ url: ann.url, title: ann.title });
                  }
                }
              }
            }
          }
        }
      }

      const synthesisPrompt = `You are the senior editor of Signal Five, a daily AI news curation pipeline.
Filter the following candidate developments down to the TOP 5 highest-signal stories and format them for a concise 60-second spoken briefing (~150 total words across introLine + 5 scriptLines + outroLine).

Strict editorial rules:
1. Select exactly 5 distinct, high-signal stories (ranked 1 to 5).
2. Each story's "scriptLine" MUST be 22 to 27 words, written for natural spoken delivery (start with "First,", "Second,", "Third,", "Fourth,", "Fifth,"). Avoid acronyms that sound clunky when spoken aloud.
3. "introLine" and "outroLine" must each be 8 to 12 words.
4. "summary" is 1-2 crisp editorial sentences for visual reading.
5. "signalReason" explains concisely why the story passed the signal filter.
6. In "pipeline.filteredOut", list 3 to 4 noise/low-signal candidates and the editorial reason they were excluded.
7. Focus area: ${focusTopic}

Candidate developments:
${researchContext}

${
  citedSources.length > 0
    ? `Verified source URLs from search:\n${citedSources
        .slice(0, 12)
        .map((s) => `- ${s.title || 'Source'}: ${s.url}`)
        .join('\n')}`
    : ''
}`;

      const structured = await clients.ai.interactions.create({
        model: 'gemini-helium',
        input: synthesisPrompt,
        system_instruction:
          'Output strictly valid JSON matching the requested schema. Keep spoken script total length tightly calibrated to ~150 words for 60-second audio delivery.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: CURATION_SCHEMA,
        },
        store: false,
      });

      const parsed = JSON.parse(structured.output_text?.trim() || '{}');
      const now = new Date();
      const isoDate = now.toISOString().slice(0, 10);
      const dateLabel = now.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });

      const stories = Array.isArray(parsed.stories)
        ? parsed.stories.slice(0, 5).map((item: Record<string, unknown>, idx: number) => ({
            id: `story-${editionNumber}-${idx + 1}-${Date.now()}`,
            rank: (idx + 1) as 1 | 2 | 3 | 4 | 5,
            category: String(item.category || 'AI Systems'),
            headline: String(item.headline || `Signal ${idx + 1}`),
            summary: String(item.summary || ''),
            scriptLine: String(item.scriptLine || ''),
            signalReason: String(item.signalReason || ''),
            sourceName: String(item.sourceName || 'Primary Source'),
            sourceUrl:
              typeof item.sourceUrl === 'string' && item.sourceUrl.startsWith('http')
                ? item.sourceUrl
                : citedSources[idx]?.url,
          }))
        : [];

      if (stories.length !== 5) {
        res.status(502).json({
          error: 'Curation pipeline did not return 5 complete stories. Please retry.',
        });
        return;
      }

      const edition = {
        id: `edition-${isoDate}-${Date.now()}`,
        dateLabel,
        isoDate,
        editionNumber,
        focusTopic,
        introLine: String(
          parsed.introLine ||
            'Today in AI, five developments worth sixty seconds of your attention.'
        ),
        outroLine: String(
          parsed.outroLine || 'That is your Signal Five briefing. Stay sharp.'
        ),
        stories,
        pipeline: {
          scannedCount: Number(parsed.pipeline?.scannedCount) || 38,
          shortlistedCount: Number(parsed.pipeline?.shortlistedCount) || 10,
          selectedCount: 5,
          targetSeconds: 60,
          filteredOut: Array.isArray(parsed.pipeline?.filteredOut)
            ? parsed.pipeline.filteredOut.slice(0, 5).map((f: Record<string, unknown>) => ({
                headline: String(f.headline || ''),
                category: String(f.category || 'Noise'),
                reason: String(f.reason || 'Excluded by signal filter.'),
              }))
            : [],
        },
        isLiveGenerated: true,
      };

      res.json({ edition });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Curation request failed';
      console.error('Curation error:', err);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/tts', async (req, res) => {
    const clients = ensureClients();
    if (!clients) {
      res.status(503).json({
        error:
          'Gemini API key is not configured for neural TTS. Switch to Browser Voice or configure your key in Settings > Secrets.',
      });
      return;
    }

    const body = req.body ?? {};
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const requestedVoice = typeof body.voice === 'string' ? body.voice : 'Kore';
    const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Kore';

    if (!text) {
      res.status(400).json({ error: 'Narration text is required for TTS synthesis.' });
      return;
    }
    if (text.length > 3500) {
      res.status(400).json({ error: 'Narration text exceeds 3,500 character limit.' });
      return;
    }

    try {
      const interaction = await clients.audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style:
                  'Crisp, composed, authoritative daily briefing anchor with clear pacing',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'TTS model returned empty audio output.' });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        voice,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Audio synthesis failed';
      console.error('TTS error:', err);
      res.status(500).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Signal Five server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
