import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createDefaultMemorySystemConfig } from './memoryConfig';
import { buildMemoryBatchText, executeMemoryPrepareForMain } from './memoryPipeline';
import { useMemoryStore } from './memoryStore';
import type { MemoryPipelineContext } from './useMemorySystem';

beforeEach(() => {
  useMemoryStore.setState({ config: createDefaultMemorySystemConfig() });
  useMemoryStore.getState().resetMemoryRuntime();
  useMemoryStore.getState().initMemoryRuntime('test-save');
});

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

describe('long-running narrative memory regression', () => {
  test('writes the completed assistant narrative into the memory batch', () => {
    const batch = buildMemoryBatchText('打开月影门', '门后出现了失踪多年的守门人。');
    expect(batch).toContain('【玩家输入】\n打开月影门');
    expect(batch).toContain('【AI正文】\n门后出现了失踪多年的守门人。');
    expect(batch).not.toContain('等待AI回复');
  });

  test('retains more than ten rounds and recalls a matching old summary before main generation', async () => {
    const store = useMemoryStore.getState();
    for (let floor = 1; floor <= 12; floor++) {
      store.appendSummarySaveRecord({
        savedAt: floor,
        status: 'success',
        sourceStartIndex: floor,
        sourceEndIndex: floor,
        applyResult: { otherCharacterCount: 0, playerCount: 1, itemCount: 0 },
        summaryData: {
          otherCharacterMemories: [],
          playerMemories: [{
            title: floor === 1 ? '月影钥匙的约定' : `第${floor}轮记录`,
            summary: floor === 1 ? '守门人约定只能在满月时使用月影钥匙。' : `普通剧情${floor}`,
            keywords: floor === 1 ? ['月影钥匙', '守门人', '满月'] : [`剧情${floor}`],
          }],
          itemMemories: [],
        },
      });
    }

    expect(useMemoryStore.getState().memoryRuntime?.summarySaveHistory).toHaveLength(12);

    const ctx: MemoryPipelineContext = {
      floor: 13,
      batchText: '',
      inputText: '我现在可以使用月影钥匙了吗？',
      recentContext: '',
      playerName: '测试旅者',
      apiConfig: { baseUrl: 'http://localhost', apiKey: '', model: 'test' },
    };
    await executeMemoryPrepareForMain(useMemoryStore.getState(), ctx);

    expect(ctx._compiledContext).toContain('月影钥匙的约定');
    expect(ctx._compiledContext).toContain('只能在满月时使用月影钥匙');
  });

  test('uses configured embeddings for same-turn semantic recall', async () => {
    const config = createDefaultMemorySystemConfig();
    config.vectorEnabled = true;
    config.semanticRetrieveEnabled = true;
    config.vectorApiUrl = 'http://embedding.test/v1';
    config.vectorApiModel = 'local-embedding';
    config.vectorScoreThreshold = 0.5;
    useMemoryStore.setState({
      config,
      vectorMemory: [
        {
          id: 'moon-key', fact: '守门人要求只能在满月时使用月影钥匙。', keywords: ['月影钥匙'], entities: ['守门人'],
          primaryType: 'rule', secondaryTypes: [], characters: ['守门人'], locations: [], factions: [], items: ['月影钥匙'],
          abilities: [], events: [], rules: ['满月时使用'], timeMarkers: ['满月'], importance: 5, timeScope: 'long', state: 'active',
        },
        {
          id: 'market', fact: '集市每天清晨开放。', keywords: ['集市'], entities: ['集市'],
          primaryType: 'location', secondaryTypes: [], characters: [], locations: ['集市'], factions: [], items: [],
          abilities: [], events: [], rules: [], timeMarkers: ['清晨'], importance: 2, timeScope: 'mid', state: 'active',
        },
      ],
    });
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || '{}')) as { input: string | string[] };
      const inputs = Array.isArray(body.input) ? body.input : [body.input];
      return new Response(JSON.stringify({
        data: inputs.map((text, index) => ({
          index,
          embedding: String(text).includes('月影') || !Array.isArray(body.input) ? [1, 0] : [0, 1],
        })),
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;

    const ctx: MemoryPipelineContext = {
      floor: 30,
      batchText: '',
      inputText: '我想打开那扇只有特定月相才能开启的门。',
      recentContext: '',
      playerName: '测试旅者',
      apiConfig: { baseUrl: 'http://localhost', apiKey: '', model: 'test' },
    };
    await executeMemoryPrepareForMain(useMemoryStore.getState(), ctx);

    expect(ctx._selectedVectorFacts?.map(item => item.id)).toContain('moon-key');
    expect(ctx._compiledContext).toContain('只能在满月时使用月影钥匙');
    expect(useMemoryStore.getState().vectorMemory[0].embedding).toEqual([1, 0]);
  });
});
