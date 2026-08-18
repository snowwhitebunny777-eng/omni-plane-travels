import { useState, useEffect } from 'react';
import { ArrowLeft, RefreshCw, Globe, Clock, Tag, ExternalLink } from 'lucide-react';

// ===== 类型 =====
interface NewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  time: string;
  category: 'world' | 'local' | 'story' | 'character' | 'event';
  emoji?: string;
}

interface NewsAppProps {
  news: NewsItem[];
  onUpdate: (news: NewsItem[]) => void;
  gameState?: any;
  onBack: () => void;
}

// ===== 分类配置 =====
const CATEGORY_CONFIG: Record<string, { label: string; color: string; icon: string }> = {
  'world': { label: '世界', color: '#3b82f6', icon: '🌍' },
  'local': { label: '本地', color: '#22c55e', icon: '🏙️' },
  'story': { label: '剧情', color: '#a855f7', icon: '📖' },
  'character': { label: '人物', color: '#ec4899', icon: '👤' },
  'event': { label: '事件', color: '#f59e0b', icon: '⚡' },
};

// ===== 获取 API 配置 =====
const getAPIConfig = () => {
  try {
    const stored = localStorage.getItem('apiSettings');
    if (stored) {
      const config = JSON.parse(stored);
      return {
        endpoint: config.endpoint || 'https://apihub.veletis.com/v1',
        apiKey: config.apiKey || '',
        model: config.model || 'gemini-3.5-flash',
        temperature: config.temperature ?? 1.2,
        maxTokens: config.maxTokens || 60000,
      };
    }
  } catch (e) { console.warn('读取 API 设置失败:', e); }
  return {
    endpoint: 'https://apihub.veletis.com/v1',
    apiKey: '',
    model: 'gemini-3.5-flash',
    temperature: 1.2,
    maxTokens: 60000,
  };
};

// ===== 备用新闻 =====
const fallbackNews: NewsItem[] = [
  { 
    id: '1', 
    title: '王国议会通过新法案', 
    summary: '关于贸易自由化的新法律正式生效，预计将带来经济繁荣', 
    source: '王国日报', 
    time: '2小时前', 
    category: 'world',
    emoji: '📜'
  },
  { 
    id: '2', 
    title: '边境发现神秘遗迹', 
    summary: '考古队在边境森林发现了一处未知文明遗迹，引发广泛关注', 
    source: '探险家报', 
    time: '5小时前', 
    category: 'event',
    emoji: '🏛️'
  },
  { 
    id: '3', 
    title: '冒险者公会发布新委托', 
    summary: '征召勇者探索迷雾森林，报酬丰厚', 
    source: '冒险者周刊', 
    time: '1天前', 
    category: 'story',
    emoji: '⚔️'
  },
  { 
    id: '4', 
    title: '著名学者发表新研究', 
    summary: '关于古代魔法理论的新突破，或将改变魔法教育体系', 
    source: '学术之声', 
    time: '2天前', 
    category: 'world',
    emoji: '🔬'
  },
  { 
    id: '5', 
    title: '城市举办盛大节日庆典', 
    summary: '一年一度的丰收节即将举行，全城都在准备庆祝活动', 
    source: '城市快讯', 
    time: '3天前', 
    category: 'local',
    emoji: '🎉'
  },
  { 
    id: '6', 
    title: '神秘商人现身市场', 
    summary: '一位声称来自远方国度的商人带来了奇异商品', 
    source: '商人日志', 
    time: '4天前', 
    category: 'character',
    emoji: '🧙'
  },
];

// ===== AI 生成新闻 =====
const generateNews = async (gameState?: any): Promise<NewsItem[]> => {
  const config = getAPIConfig();
  if (!config.apiKey) {
    return fallbackNews;
  }

  const systemPrompt = `
你正在为游戏中的新闻平台生成新闻。请根据当前游戏世界、剧情和玩家状态生成 6-8 条新闻。

游戏世界状态：
${JSON.stringify(gameState?.世界 || {}, null, 2)}

玩家信息：
${JSON.stringify(gameState?.玩家 || {}, null, 2)}

纪事系统（最近剧情）：
${JSON.stringify(gameState?.玩家?.纪事系统?.纪事 || {}, null, 2)}

NPC 信息（部分）：
${JSON.stringify(Object.values(gameState?.人物档案 || {}).slice(0, 5), null, 2)}

请生成新闻列表，格式为 JSON 数组：
[
  {
    "title": "新闻标题（吸引眼球）",
    "summary": "新闻摘要（50字以内）",
    "source": "来源名称",
    "category": "分类（world/local/story/character/event）",
    "emoji": "表情符号"
  }
]

分类说明：
- world: 世界大事（政治、经济、国际）
- local: 本地新闻（城市、社区）
- story: 剧情相关（主线、支线事件）
- character: 人物新闻（NPC 相关）
- event: 事件新闻（临时事件、活动）

要求：
1. 新闻要符合当前游戏世界背景和剧情发展
2. 标题要有吸引力
3. 来源要有特色
4. 覆盖不同分类
5. 输出纯 JSON 数组，不要有其他文字
`;

  try {
    const response = await fetch(`${config.endpoint}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: '请生成新闻列表' },
        ],
        temperature: config.temperature,
        max_tokens: config.maxTokens,
        stream: false,
      }),
    });

    if (!response.ok) {
      console.error('API 错误:', await response.text());
      return fallbackNews;
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    console.log('📰 AI 生成的新闻:', content);

    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.warn('无法解析 AI 返回的新闻，使用备用数据');
      return fallbackNews;
    }

    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return fallbackNews;
    }

    return parsed.map((item: any, i: number) => ({
      id: `news-${Date.now()}-${i}`,
      title: item.title || '未知新闻',
      summary: item.summary || '暂无详情',
      source: item.source || '未知来源',
      time: '刚刚',
      category: item.category || 'world',
      emoji: item.emoji || '📰',
    }));
  } catch (error) {
    console.error('AI 生成新闻失败:', error);
    return fallbackNews;
  }
};

// ===== 主组件 =====
export function NewsApp({ news, onUpdate, gameState, onBack }: NewsAppProps) {
  const [newsItems, setNewsItems] = useState<NewsItem[]>(news);
  const [isLoading, setIsLoading] = useState(false);
  const [filter, setFilter] = useState<string>('all');
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // 同步外部数据
  useEffect(() => {
    setNewsItems(news);
  }, [news]);

  // ===== 刷新新闻 =====
  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      const newItems = await generateNews(gameState);
      setNewsItems(newItems);
      onUpdate(newItems);
      showMessage('新闻已更新！', 'success');
    } catch (e) {
      console.error('刷新新闻失败:', e);
      showMessage('刷新失败，请重试', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const showMessage = (text: string, type: 'success' | 'error') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 2500);
  };

  // ===== 过滤新闻 =====
  const filteredItems = filter === 'all'
    ? newsItems
    : newsItems.filter(item => item.category === filter);

  // ===== 获取分类统计 =====
  const getCategoryCount = (category: string) => {
    if (category === 'all') return newsItems.length;
    return newsItems.filter(item => item.category === category).length;
  };

  // ===== 获取分类标签 =====
  const getCategoryLabel = (category: string) => {
    return CATEGORY_CONFIG[category]?.label || category;
  };

  const getCategoryColor = (category: string) => {
    return CATEGORY_CONFIG[category]?.color || '#666';
  };

  const getCategoryIcon = (category: string) => {
    return CATEGORY_CONFIG[category]?.icon || '📰';
  };

  const categories = [
    { id: 'all', label: '全部' },
    { id: 'world', label: '🌍 世界' },
    { id: 'local', label: '🏙️ 本地' },
    { id: 'story', label: '📖 剧情' },
    { id: 'character', label: '👤 人物' },
    { id: 'event', label: '⚡ 事件' },
  ];

  return (
    <div style={{
      height: '100%',
      background: '#f5f5f5',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
    }}>
      {/* 顶部栏 */}
      <div style={{
        padding: '12px 16px',
        background: '#fff',
        borderBottom: '1px solid #eee',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <ArrowLeft size={20} onClick={onBack} style={{ cursor: 'pointer' }} />
          <span style={{ fontWeight: '600', fontSize: '17px' }}>📰 新闻</span>
          <span style={{ fontSize: '11px', color: '#999' }}>
            {newsItems.length} 条
          </span>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isLoading}
          style={{
            border: 'none',
            background: 'none',
            cursor: 'pointer',
            color: '#8b5cf6',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '13px',
          }}
        >
          <RefreshCw size={16} className={isLoading ? 'spin' : ''} />
          {isLoading ? '生成中...' : '刷新'}
        </button>
      </div>

      {/* 分类筛选 */}
      <div style={{
        padding: '8px 12px',
        background: '#fff',
        borderBottom: '1px solid #f0f0f0',
        display: 'flex',
        gap: '4px',
        overflow: 'auto',
        flexShrink: 0,
        flexWrap: 'nowrap',
      }}>
        {categories.map(cat => {
          const isActive = filter === cat.id;
          const count = getCategoryCount(cat.id);
          return (
            <button
              key={cat.id}
              onClick={() => setFilter(cat.id)}
              style={{
                border: 'none',
                background: isActive ? '#8b5cf6' : 'transparent',
                color: isActive ? '#fff' : '#666',
                borderRadius: '16px',
                padding: '4px 12px',
                fontSize: '12px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                fontWeight: isActive ? '500' : '400',
              }}
            >
              {cat.label}
              {count > 0 && (
                <span style={{
                  marginLeft: '4px',
                  fontSize: '10px',
                  opacity: 0.7,
                }}>
                  ({count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 新闻列表 */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: '12px 16px',
      }}>
        {filteredItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#999' }}>
            <div style={{ fontSize: '40px', marginBottom: '12px' }}>📰</div>
            <div>暂无新闻</div>
            <div style={{ fontSize: '12px', marginTop: '4px' }}>点击「刷新」生成新闻</div>
          </div>
        ) : (
          filteredItems.map((item, index) => {
            const categoryColor = getCategoryColor(item.category);
            const categoryIcon = getCategoryIcon(item.category);
            const categoryLabel = getCategoryLabel(item.category);
            const isFirst = index === 0;
            return (
              <div
                key={item.id}
                style={{
                  background: '#fff',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  marginBottom: isFirst ? '0' : '10px',
                  boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                  borderLeft: `3px solid ${categoryColor}`,
                  transition: 'transform 0.15s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateX(4px)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateX(0)'; }}
              >
                {/* 分类标签 */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginBottom: '6px',
                }}>
                  <span style={{ fontSize: '14px' }}>{categoryIcon}</span>
                  <span style={{
                    fontSize: '10px',
                    color: categoryColor,
                    fontWeight: '600',
                    background: `${categoryColor}15`,
                    padding: '1px 8px',
                    borderRadius: '10px',
                  }}>
                    {categoryLabel}
                  </span>
                  <span style={{
                    fontSize: '10px',
                    color: '#ccc',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px',
                  }}>
                    <Clock size={10} />
                    {item.time || '刚刚'}
                  </span>
                </div>

                {/* 标题 */}
                <div style={{
                  fontWeight: '600',
                  fontSize: '15px',
                  marginBottom: '4px',
                  lineHeight: 1.4,
                  color: '#1a1a2e',
                }}>
                  {item.emoji && <span style={{ marginRight: '6px' }}>{item.emoji}</span>}
                  {item.title}
                </div>

                {/* 摘要 */}
                <div style={{
                  fontSize: '13px',
                  color: '#666',
                  lineHeight: 1.5,
                  marginBottom: '6px',
                }}>
                  {item.summary}
                </div>

                {/* 来源 */}
                <div style={{
                  fontSize: '11px',
                  color: '#999',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}>
                  <Globe size={11} />
                  <span>{item.source}</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 提示消息 */}
      {message && (
        <div style={{
          position: 'absolute',
          bottom: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          background: message.type === 'success' ? 'rgba(46, 204, 113, 0.95)' : 'rgba(255, 107, 107, 0.95)',
          color: '#fff',
          padding: '8px 20px',
          borderRadius: '20px',
          fontSize: '13px',
          fontWeight: '500',
          boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
          zIndex: 60,
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
        }}>
          {message.text}
        </div>
      )}

      <style>{`
        .spin {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}