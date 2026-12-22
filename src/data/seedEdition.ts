import type { BriefingEdition } from '../types/briefing';

export const SEED_EDITIONS: BriefingEdition[] = [
  {
    id: 'edition-2026-12-22',
    dateLabel: 'December 22, 2026',
    isoDate: '2026-12-22',
    editionNumber: 148,
    focusTopic: 'All High-Signal AI',
    introLine:
      'Today in AI, five developments worth sixty seconds of your attention.',
    outroLine:
      'That is your Signal Five briefing for December twenty-second. Stay sharp.',
    stories: [
      {
        id: 'story-148-1',
        rank: 1,
        category: 'Open Weights',
        headline: 'Speculative decoding cuts 70B local inference latency by 2.4x',
        summary:
          'A new open-source draft-model verification kernel ships today, allowing single-workstation 70B models to exceed 90 tokens per second without accuracy drift.',
        scriptLine:
          'First, open-weight inference gets a major speedup. A new speculative decoding kernel doubles throughput on 70-billion-parameter models, pushing local workstations past ninety tokens per second with zero accuracy loss.',
        signalReason:
          'Directly reduces local deployment costs and unlocks real-time voice agents on consumer hardware.',
        sourceName: 'Systems Research Digest',
        sourceUrl: 'https://arxiv.org',
        visualMotif: 'throughput-bars',
      },
      {
        id: 'story-148-2',
        rank: 2,
        category: 'Tooling & Agents',
        headline: 'MCP server sandboxing becomes standard across major IDE clients',
        summary:
          'Three leading developer editors adopted capability-scoped permissions for Model Context Protocol servers, blocking unrestricted filesystem and shell access by default.',
        scriptLine:
          'Second, coding agents are getting tighter guardrails. Three major editors now enforce sandboxed permissions for Model Context Protocol servers, blocking broad shell and file access unless explicitly granted.',
        signalReason:
          'Addresses the single biggest enterprise security blocker for autonomous repository workflows.',
        sourceName: 'DevTools Weekly',
        sourceUrl: 'https://modelcontextprotocol.io',
        visualMotif: 'sandbox-graph',
      },
      {
        id: 'story-148-3',
        rank: 3,
        category: 'Multimodal Audio',
        headline: 'Sub-250ms streaming speech synthesis lands with inline style cues',
        summary:
          'New low-latency neural voice endpoints support inline pacing and breath annotations, closing the naturalness gap for live editorial and customer briefings.',
        scriptLine:
          'Third, streaming voice synthesis crosses the sub-250-millisecond threshold. Updated audio endpoints accept inline pacing cues, making automated daily briefings sound noticeably closer to studio narration.',
        signalReason:
          'Removes awkward turn-taking pauses in real-time voice apps and automated audio pipelines.',
        sourceName: 'Speech Engineering Notes',
        sourceUrl: 'https://ai.google.dev',
        visualMotif: 'audio-spectrum',
      },
      {
        id: 'story-148-4',
        rank: 4,
        category: 'Evaluation',
        headline: 'Long-horizon agent benchmark exposes silent state-drift failures',
        summary:
          'A 1,200-task multi-step evaluation suite reveals that frontier models pass single-turn checks at 91% yet lose state integrity after twelve tool calls.',
        scriptLine:
          'Fourth, a new long-horizon benchmark highlights a hidden gap. Frontier models score ninety-one percent on single tasks, yet frequently lose state consistency past twelve consecutive tool calls.',
        signalReason:
          'Shifts builder focus from static prompt tuning to deterministic state verification.',
        sourceName: 'Eval Consortium',
        sourceUrl: 'https://huggingface.co',
        visualMotif: 'horizon-curve',
      },
      {
        id: 'story-148-5',
        rank: 5,
        category: 'Policy & Governance',
        headline: 'EU compute-reporting threshold adds automated audit schemas',
        summary:
          'Regulators published machine-readable JSON schemas for frontier training-run disclosures, replacing narrative PDF filings ahead of the Q1 compliance deadline.',
        scriptLine:
          'Fifth, European AI reporting goes machine-readable. Regulators released standardized JSON disclosure schemas for large training runs, replacing manual compliance PDFs ahead of next quarter.',
        signalReason:
          'Gives AI infrastructure teams concrete API-level requirements instead of ambiguous legal prose.',
        sourceName: 'European AI Office Brief',
        sourceUrl: 'https://digital-strategy.ec.europa.eu',
        visualMotif: 'schema-grid',
      },
    ],
    shortlist: [
      {
        id: 'story-148-1',
        category: 'Open Weights',
        headline: 'Speculative decoding cuts 70B local inference latency by 2.4x',
        summary:
          'A new open-source draft-model verification kernel ships today, allowing single-workstation 70B models to exceed 90 tokens per second without accuracy drift.',
        scriptLine:
          'First, open-weight inference gets a major speedup. A new speculative decoding kernel doubles throughput on 70-billion-parameter models, pushing local workstations past ninety tokens per second with zero accuracy loss.',
        signalReason:
          'Directly reduces local deployment costs and unlocks real-time voice agents on consumer hardware.',
        sourceName: 'Systems Research Digest',
        sourceUrl: 'https://arxiv.org',
        visualMotif: 'throughput-bars',
        selected: true,
        rankOrder: 1,
      },
      {
        id: 'story-148-2',
        category: 'Tooling & Agents',
        headline: 'MCP server sandboxing becomes standard across major IDE clients',
        summary:
          'Three leading developer editors adopted capability-scoped permissions for Model Context Protocol servers, blocking unrestricted filesystem and shell access by default.',
        scriptLine:
          'Second, coding agents are getting tighter guardrails. Three major editors now enforce sandboxed permissions for Model Context Protocol servers, blocking broad shell and file access unless explicitly granted.',
        signalReason:
          'Addresses the single biggest enterprise security blocker for autonomous repository workflows.',
        sourceName: 'DevTools Weekly',
        sourceUrl: 'https://modelcontextprotocol.io',
        visualMotif: 'sandbox-graph',
        selected: true,
        rankOrder: 2,
      },
      {
        id: 'story-148-3',
        category: 'Multimodal Audio',
        headline: 'Sub-250ms streaming speech synthesis lands with inline style cues',
        summary:
          'New low-latency neural voice endpoints support inline pacing and breath annotations, closing the naturalness gap for live editorial and customer briefings.',
        scriptLine:
          'Third, streaming voice synthesis crosses the sub-250-millisecond threshold. Updated audio endpoints accept inline pacing cues, making automated daily briefings sound noticeably closer to studio narration.',
        signalReason:
          'Removes awkward turn-taking pauses in real-time voice apps and automated audio pipelines.',
        sourceName: 'Speech Engineering Notes',
        sourceUrl: 'https://ai.google.dev',
        visualMotif: 'audio-spectrum',
        selected: true,
        rankOrder: 3,
      },
      {
        id: 'story-148-4',
        category: 'Evaluation',
        headline: 'Long-horizon agent benchmark exposes silent state-drift failures',
        summary:
          'A 1,200-task multi-step evaluation suite reveals that frontier models pass single-turn checks at 91% yet lose state integrity after twelve tool calls.',
        scriptLine:
          'Fourth, a new long-horizon benchmark highlights a hidden gap. Frontier models score ninety-one percent on single tasks, yet frequently lose state consistency past twelve consecutive tool calls.',
        signalReason:
          'Shifts builder focus from static prompt tuning to deterministic state verification.',
        sourceName: 'Eval Consortium',
        sourceUrl: 'https://huggingface.co',
        visualMotif: 'horizon-curve',
        selected: true,
        rankOrder: 4,
      },
      {
        id: 'story-148-5',
        category: 'Policy & Governance',
        headline: 'EU compute-reporting threshold adds automated audit schemas',
        summary:
          'Regulators published machine-readable JSON schemas for frontier training-run disclosures, replacing narrative PDF filings ahead of the Q1 compliance deadline.',
        scriptLine:
          'Fifth, European AI reporting goes machine-readable. Regulators released standardized JSON disclosure schemas for large training runs, replacing manual compliance PDFs ahead of next quarter.',
        signalReason:
          'Gives AI infrastructure teams concrete API-level requirements instead of ambiguous legal prose.',
        sourceName: 'European AI Office Brief',
        sourceUrl: 'https://digital-strategy.ec.europa.eu',
        visualMotif: 'schema-grid',
        selected: true,
        rankOrder: 5,
      },
      {
        id: 'cand-148-6',
        category: 'Compilers & Kernels',
        headline: 'WebGPU attention kernel hits 68% peak throughput in browser tabs',
        summary:
          'A zero-dependency WebGPU FlashAttention kernel runs 4B parameter vision-language models directly inside standard browser tabs without native extensions.',
        scriptLine:
          'Next, browser-native AI gets a kernel boost. A new WebGPU attention implementation runs four-billion-parameter multimodal models locally inside standard browser tabs at sixty-eight percent peak utilization.',
        signalReason:
          'Unlocks zero-install local inference for client-side creative and document workflows.',
        sourceName: 'WebGPU Working Notes',
        sourceUrl: 'https://gpuweb.github.io',
        visualMotif: 'throughput-bars',
        selected: false,
        rankOrder: 6,
      },
      {
        id: 'cand-148-7',
        category: 'Safety & Provenance',
        headline: 'C2PA audio watermarking survives 32kbps social re-encoding',
        summary:
          'Updated cryptographic provenance headers preserve tamper-evident audio signatures even after aggressive social platform transcoding and clipping.',
        scriptLine:
          'Next, audio provenance gets more resilient. Updated C2PA watermarks now survive heavy social media compression, allowing platforms to verify synthetic speech attribution after re-uploads.',
        signalReason:
          'Solves real-world stripping of media credentials on short-form video platforms.',
        sourceName: 'Content Provenance Coalition',
        sourceUrl: 'https://c2pa.org',
        visualMotif: 'audio-spectrum',
        selected: false,
        rankOrder: 7,
      },
      {
        id: 'cand-148-8',
        category: 'Data & Training',
        headline: 'Synthetic math curriculum doubles post-training sample efficiency',
        summary:
          'Targeted failure-trace synthesis allows 14B reasoning models to match larger baselines using half as many reinforcement learning rollouts.',
        scriptLine:
          'Next, targeted synthetic math traces cut training waste in half. By regenerating only failed reasoning steps, teams doubled post-training efficiency on fourteen-billion-parameter models.',
        signalReason:
          'Lowers reinforcement-learning compute budgets for specialized domain models.',
        sourceName: 'Open Reasoning Lab',
        sourceUrl: 'https://arxiv.org',
        visualMotif: 'horizon-curve',
        selected: false,
        rankOrder: 8,
      },
      {
        id: 'cand-148-9',
        category: 'Enterprise Ops',
        headline: 'Prompt cache pinning cuts multi-agent API bills by 41% in tests',
        summary:
          'Explicit prefix-cache reservation APIs prevent cold-eviction penalties during bursty parallel agent fan-out workflows.',
        scriptLine:
          'Next, explicit prompt-cache pinning trims multi-agent costs. New prefix reservation controls prevent cache eviction during parallel bursts, cutting production token spend by forty-one percent.',
        signalReason:
          'Directly improves unit economics for high-volume parallel agent pipelines.',
        sourceName: 'Infra Economics Brief',
        visualMotif: 'schema-grid',
        selected: false,
        rankOrder: 9,
      },
      {
        id: 'cand-148-10',
        category: 'Code Synthesis',
        headline: 'AST-constrained decoding eliminates syntax errors in SQL agents',
        summary:
          'Grammar-guided token masking guarantees valid dialect syntax on every generated query across Postgres, DuckDB, and BigQuery dialects.',
        scriptLine:
          'Next, SQL agents stop hallucinating broken syntax. Grammar-constrained decoding now guarantees valid database queries across Postgres, DuckDB, and BigQuery with negligible latency overhead.',
        signalReason:
          'Eliminates an entire class of retry loops in analytics copilots.',
        sourceName: 'Query Engine Journal',
        visualMotif: 'sandbox-graph',
        selected: false,
        rankOrder: 10,
      },
    ],
    pipeline: {
      scannedCount: 44,
      shortlistedCount: 10,
      selectedCount: 5,
      targetSeconds: 60,
      filteredOut: [
        {
          headline: 'Startup announces $18M seed extension for AI slide decks',
          category: 'Funding',
          reason: 'Routine financing announcement without technical or workflow shift.',
        },
        {
          headline: 'Minor 0.3% score bump on saturated MMLU subset',
          category: 'Benchmarks',
          reason: 'Statistically insignificant delta on an already-saturated evaluation.',
        },
        {
          headline: 'Re-packaged wrapper app hits Product Hunt daily top 5',
          category: 'Product Launch',
          reason: 'Consumer wrapper launch with no underlying capability advancement.',
        },
        {
          headline: 'Unverified social thread claiming unreleased model leak',
          category: 'Rumor',
          reason: 'Lacks primary documentation, weights, or reproducible verification.',
        },
      ],
    },
  },
  {
    id: 'edition-2026-12-21',
    dateLabel: 'December 21, 2026',
    isoDate: '2026-12-21',
    editionNumber: 147,
    focusTopic: 'Infrastructure & Research',
    introLine:
      'Today in AI infrastructure, five high-signal updates in sixty seconds.',
    outroLine:
      'That wraps edition one forty-seven. Back tomorrow with five more signals.',
    stories: [
      {
        id: 'story-147-1',
        rank: 1,
        category: 'Silicon & Clusters',
        headline: 'FP4 quantization holds reasoning parity on 32B math models',
        summary:
          'New mixed-precision calibration keeps GSM-Symbolic and AIME accuracy within 0.4% at four-bit weights, halving memory bandwidth requirements.',
        scriptLine:
          'First, four-bit math reasoning reaches parity. New calibration preserves accuracy within half a percent on thirty-two-billion-parameter models while cutting memory bandwidth in half.',
        signalReason:
          'Doubles effective batch concurrency on existing inference clusters without hardware swaps.',
        sourceName: 'MLSys Archive',
        visualMotif: 'horizon-curve',
      },
      {
        id: 'story-147-2',
        rank: 2,
        category: 'Retrieval',
        headline: 'Hybrid late-interaction index trims vector RAM footprint by 60%',
        summary:
          'Compressed token-level embeddings match dense cross-encoder reranking quality while fitting 100 million chunks into a single 64GB node.',
        scriptLine:
          'Second, vector search sheds sixty percent of its memory overhead. Compressed late-interaction indexes now match heavy rerankers on a single sixty-four-gigabyte server.',
        signalReason:
          'Makes high-precision enterprise RAG affordable without sprawling GPU reranking fleets.',
        sourceName: 'IR Engineering',
        visualMotif: 'throughput-bars',
      },
      {
        id: 'story-147-3',
        rank: 3,
        category: 'Robotics',
        headline: 'VLA policy transfers zero-shot across three warehouse gripper arms',
        summary:
          'Open benchmark release shows a single vision-language-action checkpoint adapting to unseen wrist geometries with under five minutes of calibration.',
        scriptLine:
          'Third, vision-language-action models generalize across hardware. A new robotics checkpoint transfers across three distinct warehouse arms after just five minutes of calibration.',
        signalReason:
          'Reduces costly per-robot re-training cycles in industrial pick-and-place deployments.',
        sourceName: 'Embodied AI Review',
        visualMotif: 'sandbox-graph',
      },
      {
        id: 'story-147-4',
        rank: 4,
        category: 'Developer Tools',
        headline: 'Deterministic prompt replay enters open-source CI runners',
        summary:
          'Teams can now record seeded LLM tool traces in pull requests and fail builds when structured JSON outputs deviate from contract schemas.',
        scriptLine:
          'Fourth, deterministic AI testing arrives in standard CI pipelines. Engineers can now snapshot seeded tool calls and block merges whenever structured outputs break schema.',
        signalReason:
          'Brings software-grade regression gates to probabilistic agent features.',
        sourceName: 'Build Systems Blog',
        visualMotif: 'schema-grid',
      },
      {
        id: 'story-147-5',
        rank: 5,
        category: 'Energy & Grid',
        headline: 'Workload-shifting schedulers cut training carbon intensity 28%',
        summary:
          'Cross-region checkpoint migration tools automatically pause non-urgent pretraining during peak grid pricing and resume on surplus renewables.',
        scriptLine:
          'Fifth, compute schedulers get grid-aware. Automated checkpoint migration shifts heavy pretraining toward surplus renewable windows, trimming both energy costs and carbon intensity by twenty-eight percent.',
        signalReason:
          'Demonstrates measurable opex savings for multi-region training clusters.',
        sourceName: 'Compute & Power Report',
        visualMotif: 'audio-spectrum',
      },
    ],
    pipeline: {
      scannedCount: 39,
      shortlistedCount: 10,
      selectedCount: 5,
      targetSeconds: 60,
      filteredOut: [
        {
          headline: 'Vendor whitepaper repeating generic cloud migration talking points',
          category: 'Marketing',
          reason: 'Promotional overview lacking new benchmarks or reproducible numbers.',
        },
        {
          headline: 'Duplicate coverage of yesterday’s IDE sandboxing rollout',
          category: 'Duplicate',
          reason: 'Already covered in primary engineering release notes.',
        },
      ],
    },
  },
];
