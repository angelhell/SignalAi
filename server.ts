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

const VISUAL_MOTIFS = new Set([
  'throughput-bars',
  'sandbox-graph',
  'audio-spectrum',
  'horizon-curve',
  'schema-grid',
]);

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
    candidates: {
      type: 'array',
      description:
        '10 shortlisted high-signal AI candidates ordered from strongest (1) to reserve (10).',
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
          visualMotif: {
            type: 'string',
            description:
              'One of: throughput-bars, sandbox-graph, audio-spectrum, horizon-curve, schema-grid',
          },
        },
        required: [
          'rank',
          'category',
          'headline',
          'summary',
          'scriptLine',
          'signalReason',
          'sourceName',
          'visualMotif',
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
  required: ['introLine', 'outroLine', 'candidates', 'pipeline'],
};

const BALANCE_SCHEMA = {
  type: 'object',
  properties: {
    introLine: { type: 'string' },
    scriptLines: {
      type: 'array',
      items: { type: 'string' },
    },
    outroLine: { type: 'string' },
  },
  required: ['introLine', 'scriptLines', 'outroLine'],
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
          'Please provide at least 40 characters of AI news notes to shortlist and filter.',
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
          input: `Research the 14 most important AI engineering, model, tooling, research, and policy developments from the past 24-48 hours as of ${todayStr}. Focus area: "${focusTopic}". List 12-15 concrete candidate items with source names and URLs, plus 3-4 lower-signal hype/funding/duplicate items to exclude.`,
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

      const synthesisPrompt = `You are the senior editor of Signal Five, a daily AI news creator studio.
Shortlist 10 candidate developments ordered 1 to 10 (the top 5 will form the default 60-second video briefing, and items 6-10 will sit in the creator's swap bench).

Strict editorial rules:
1. Return 10 distinct candidate stories (or as many distinct items as exist in the notes, minimum 5).
2. For items 1-5, start "scriptLine" with "First,", "Second,", "Third,", "Fourth,", "Fifth," and keep each 23 to 26 words so introLine + 5 scriptLines + outroLine hits ~155 words (60 seconds).
3. For items 6-10, write "scriptLine" in the same 23-26 word spoken format starting with "Next,".
4. "introLine" and "outroLine" must each be 8 to 12 words.
5. "summary" is 1-2 crisp editorial sentences for visual reading.
6. "signalReason" explains concisely why the story passed the signal filter.
7. Set "visualMotif" to the best fit from: throughput-bars, sandbox-graph, audio-spectrum, horizon-curve, schema-grid.
8. In "pipeline.filteredOut", list 3 to 4 noise/low-signal items excluded before the shortlist.
9. Focus area: ${focusTopic}

Candidate developments:
${researchContext}

${
  citedSources.length > 0
    ? `Verified source URLs from search:\n${citedSources
        .slice(0, 14)
        .map((s) => `- ${s.title || 'Source'}: ${s.url}`)
        .join('\n')}`
    : ''
}`;

      const structured = await clients.ai.interactions.create({
        model: 'gemini-helium',
        input: synthesisPrompt,
        system_instruction:
          'Output strictly valid JSON matching the requested schema. Keep spoken script lines tightly calibrated for 60-second video narration.',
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

      const rawCandidates = Array.isArray(parsed.candidates)
        ? parsed.candidates.slice(0, 10)
        : [];

      interface MappedCandidate {
        id: string;
        category: string;
        headline: string;
        summary: string;
        scriptLine: string;
        signalReason: string;
        sourceName: string;
        sourceUrl?: string;
        visualMotif: string;
        selected: boolean;
        rankOrder: number;
      }

      const shortlist: MappedCandidate[] = rawCandidates.map(
        (item: Record<string, unknown>, idx: number): MappedCandidate => {
          const rawMotif = String(item.visualMotif || '');
          const visualMotif = VISUAL_MOTIFS.has(rawMotif)
            ? rawMotif
            : 'throughput-bars';
          return {
            id: `cand-${editionNumber}-${idx + 1}-${Date.now()}`,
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
            visualMotif,
            selected: idx < 5,
            rankOrder: idx + 1,
          };
        }
      );

      if (shortlist.length < 5) {
        res.status(502).json({
          error:
            'Curation pipeline returned fewer than 5 stories. Please retry or add more source notes.',
        });
        return;
      }

      const stories = shortlist.slice(0, 5).map((item: MappedCandidate, idx: number) => ({
        id: item.id,
        rank: (idx + 1) as 1 | 2 | 3 | 4 | 5,
        category: item.category,
        headline: item.headline,
        summary: item.summary,
        scriptLine: item.scriptLine,
        signalReason: item.signalReason,
        sourceName: item.sourceName,
        sourceUrl: item.sourceUrl,
        visualMotif: item.visualMotif,
      }));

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
        shortlist,
        pipeline: {
          scannedCount: Number(parsed.pipeline?.scannedCount) || 40,
          shortlistedCount: shortlist.length,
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

  app.post('/api/balance-script', async (req, res) => {
    const clients = ensureClients();
    if (!clients) {
      res.status(503).json({
        error:
          'Gemini API key is not configured for AI rewriting. Use Instant Auto-Balance 60s instead.',
      });
      return;
    }

    const body = req.body ?? {};
    const introLine = typeof body.introLine === 'string' ? body.introLine.trim() : '';
    const outroLine = typeof body.outroLine === 'string' ? body.outroLine.trim() : '';
    const scriptLines = Array.isArray(body.scriptLines)
      ? body.scriptLines.map((s: unknown) => String(s || '').trim())
      : [];
    const targetWords =
      typeof body.targetWords === 'number' && Number.isFinite(body.targetWords)
        ? Math.max(100, Math.min(220, Math.round(body.targetWords)))
        : 155;

    if (scriptLines.length !== 5) {
      res.status(400).json({ error: 'Exactly 5 story script lines are required.' });
      return;
    }

    try {
      const prompt = `Rewrite this 5-story spoken AI news script so the combined total word count across introLine + 5 scriptLines + outroLine is as close to ${targetWords} words as possible (within +/- 4 words) for an exact 60-second delivery.
Preserve every core fact, keep "First,", "Second,", "Third,", "Fourth,", "Fifth," openings on the 5 stories, and keep each story balanced (~24-26 words each, intro/outro ~10-12 words each).

Current script:
Intro: ${introLine}
1: ${scriptLines[0]}
2: ${scriptLines[1]}
3: ${scriptLines[2]}
4: ${scriptLines[3]}
5: ${scriptLines[4]}
Outro: ${outroLine}`;

      const interaction = await clients.ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'Return strictly valid JSON with introLine, scriptLines (array of 5 strings), and outroLine calibrated to the exact target word budget.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: BALANCE_SCHEMA,
        },
        store: false,
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      if (!Array.isArray(parsed.scriptLines) || parsed.scriptLines.length !== 5) {
        res.status(502).json({ error: 'Rewriter did not return 5 script lines.' });
        return;
      }

      res.json({
        introLine: String(parsed.introLine || introLine),
        scriptLines: parsed.scriptLines.map((s: unknown) => String(s || '')),
        outroLine: String(parsed.outroLine || outroLine),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Script rewrite failed';
      console.error('Balance script error:', err);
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
