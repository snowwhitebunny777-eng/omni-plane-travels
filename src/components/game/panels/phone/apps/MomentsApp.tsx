import { useState, useEffect } from 'react';
import { ArrowLeft, RefreshCw, Heart, MessageCircle, User } from 'lucide-react';
import { imageDb } from '../../../../../storage/imageDb';
import { useSaveStore } from '../../../../../stores/saveStore';

// ===== 类型 =====
interface MomentPost {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatarKey?: string;
  content: string;
  time: string;
  likes: number;
  liked: boolean;
  comments: Array<{ id: string; user: string; text: string }>;
}

interface Contact {
  id: string;
  name: string;
  avatarKey?: string;
  mood?: string;
  rawData?: any;
}

interface MomentsAppProps {
  moments: MomentPost[];
  contacts: Contact[];
  onUpdate: (moments: MomentPost[]) => void;
  gameState?: any;
  onBack: () => void;
}

// ===== 🔥 获取游戏 API 配置 =====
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

// ===== 🔥 AI 生成朋友圈动态 =====
const generateMoments = async (
  contacts: Contact[],
  gameState?: any
): Promise<MomentPost[]> => {
  const config = getAPIConfig();
  if (!config.apiKey) {
    return [
      {
        id: `moment-${Date.now()}`,
        authorId: 'system',
        authorName: '系统提示',
        content: '⚠️ 请先在设置中配置 API 密钥，然后点击刷新生成朋友圈动态',
        time: new Date().toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
        likes: 0,
        liked: false,
        comments: [],
      },
    ];
  }

  // 如果没有联系人，使用默认
  if (contacts.length === 0) {
    return [
      {
        id: `moment-${Date.now()}`,
        authorId: 'system',
        authorName: '📱 系统',
        content: '暂时没有好友发布动态，去游戏中结识更多角色吧！',
        time: new Date().toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
        likes: 0,
        liked: false,
        comments: [],
      },
    ];
  }

  // 取前 8 个联系人作为动态作者
  const authors = contacts.slice(0, 8);

  const systemPrompt = `
你正在为游戏生成朋友圈动态。请根据当前游戏剧情和世界状态，为以下角色生成朋友圈动态。

游戏世界状态：
${JSON.stringify(gameState?.世界 || {}, null, 2)}

玩家信息：
${JSON.stringify(gameState?.玩家 || {}, null, 2)}

纪事系统（最近剧情）：
${JSON.stringify(gameState?.玩家?.纪事系统?.纪事 || {}, null, 2)}

角色列表（这些角色是玩家的游戏好友，他们的性格和背景信息如下）：
${JSON.stringify(authors.map(a => ({ name: a.name, mood: a.mood, rawData: a.rawData })), null, 2)}

请为每个角色生成一条朋友圈动态（格式为 JSON 数组）：
[
  {
    "authorName": "角色名",
    "content": "动态内容（要符合角色性格，基于当前游戏剧情）",
    "likes": 随机数字 0-15,
    "comments": [
      { "user": "其他角色名", "text": "评论内容" }
    ]
  }
]

要求：
1. 每条动态要符合角色的性格和当前游戏剧情
2. 内容要像是真实的朋友圈，有趣、有生活感
3. 评论要自然，符合角色间的关系
4. 输出纯 JSON 数组，不要有其他文字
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
          { role: 'user', content: '请生成朋友圈动态' },
        ],
        temperature: config.temperature,
        max_tokens: config.maxTokens,
        stream: false,
      }),
    });

    if (!response.ok) {
      console.error('API 错误:', await response.text());
      return fallbackMoments(contacts);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    console.log('📱 AI 生成的朋友圈原始内容:', content);

    // 尝试提取 JSON
    let jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      // 尝试找对象数组
      jsonMatch = content.match(/\{[\s\S]*\}/g);
      if (jsonMatch) {
        // 尝试组合成数组
        try {
          const items = jsonMatch.map((m: string) => JSON.parse(m));
          if (items.length > 0 && items[0].authorName) {
            return items.map((item: any, i: number) => ({
              id: `moment-${Date.now()}-${i}`,
              authorId: authors.find(a => a.name === item.authorName)?.id || `author-${i}`,
              authorName: item.authorName || authors[i % authors.length]?.name || '未知',
              content: item.content || '今天天气不错！',
              time: new Date().toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
              likes: item.likes || Math.floor(Math.random() * 10),
              liked: false,
              comments: (item.comments || []).map((c: any, ci: number) => ({
                id: `comment-${Date.now()}-${i}-${ci}`,
                user: c.user || '朋友',
                text: c.text || '👍',
              })),
            }));
          }
        } catch (e) {
          console.warn('解析 JSON 失败，使用备用数据');
        }
      }
      return fallbackMoments(contacts);
    }

    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed)) {
      return fallbackMoments(contacts);
    }

    return parsed.map((item: any, i: number) => ({
      id: `moment-${Date.now()}-${i}`,
      authorId: authors.find(a => a.name === item.authorName)?.id || `author-${i}`,
      authorName: item.authorName || authors[i % authors.length]?.name || '未知',
      content: item.content || '今天天气不错！',
      time: new Date().toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      likes: item.likes || Math.floor(Math.random() * 10),
      liked: false,
      comments: (item.comments || []).map((c: any, ci: number) => ({
        id: `comment-${Date.now()}-${i}-${ci}`,
        user: c.user || '朋友',
        text: c.text || '👍',
      })),
    }));
  } catch (error) {
    console.error('AI 生成朋友圈失败:', error);
    return fallbackMoments(contacts);
  }
};

// ===== 备用朋友圈（当 API 不可用时） =====
const fallbackMoments = (contacts: Contact[]): MomentPost[] => {
  const fallbackContents = [
    '今天天气真好，出去走走～ 🌞',
    '最近在研究新菜谱，感觉要成功了！🍳',
    '收到了一份特别的礼物 🎁',
    '心情不错，加油！💪',
    '新发现了一个好地方！📍',
    '今天的夕阳好美 🌅',
    '努力工作中...',
    '遇见一个有趣的人 🤔',
  ];

  const authorList = contacts.length > 0 ? contacts.slice(0, 4) : [{ id: 'default', name: '系统' }];
  
  return authorList.map((contact, i) => ({
    id: `moment-${Date.now()}-${i}`,
    authorId: contact.id || `author-${i}`,
    authorName: contact.name || '未知',
    content: fallbackContents[i % fallbackContents.length],
    time: new Date().toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    likes: Math.floor(Math.random() * 8),
    liked: false,
    comments: [
      { id: `c-${i}-0`, user: '朋友', text: '👍' },
    ],
  }));
};

// ===== 主组件 =====
export function MomentsApp({ moments, contacts, onUpdate, gameState, onBack }: MomentsAppProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [contactAvatars, setContactAvatars] = useState<Record<string, string>>({});
  const currentSaveId = useSaveStore(s => s.currentSaveId);
  const [localMoments, setLocalMoments] = useState<MomentPost[]>(moments);

  // 同步外部数据
  useEffect(() => {
    setLocalMoments(moments);
  }, [moments]);

  // ===== 加载联系人头像 =====
  useEffect(() => {
    const loadAvatars = async () => {
      const urls: Record<string, string> = {};
      for (const c of contacts) {
        if (c.avatarKey) {
          try {
            const record = await imageDb.getBlob(c.avatarKey);
            if (record?.blob) {
              urls[c.id] = URL.createObjectURL(record.blob);
            }
          } catch {}
        }
      }
      setContactAvatars(urls);
    };
    loadAvatars();
  }, [contacts]);

  // ===== 刷新朋友圈 =====
  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      const newMoments = await generateMoments(contacts, gameState);
      setLocalMoments(newMoments);
      onUpdate(newMoments);
    } catch (e) {
      console.error('刷新朋友圈失败:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // ===== 点赞 =====
  const handleLike = (momentId: string) => {
    const updated = localMoments.map(m => {
      if (m.id === momentId) {
        const liked = !m.liked;
        return {
          ...m,
          liked,
          likes: liked ? m.likes + 1 : m.likes - 1,
        };
      }
      return m;
    });
    setLocalMoments(updated);
    onUpdate(updated);
  };

  // ===== 添加评论 =====
  const handleComment = (momentId: string, text: string) => {
    if (!text.trim()) return;
    const updated = localMoments.map(m => {
      if (m.id === momentId) {
        return {
          ...m,
          comments: [
            ...m.comments,
            {
              id: `comment-${Date.now()}`,
              user: '我',
              text: text.trim(),
            },
          ],
        };
      }
      return m;
    });
    setLocalMoments(updated);
    onUpdate(updated);
  };

  return (
    <div style={{
      height: '100%',
      background: '#f5f5f5',
      display: 'flex',
      flexDirection: 'column',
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
          <span style={{ fontWeight: '600', fontSize: '17px' }}>📱 朋友圈</span>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isLoading}
          style={{
            border: 'none',
            background: 'none',
            cursor: 'pointer',
            color: '#3b82f6',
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

      {/* 动态列表 */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: '12px 16px',
      }}>
        {localMoments.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#999' }}>
            <div style={{ fontSize: '40px', marginBottom: '12px' }}>📱</div>
            <div>暂无朋友圈动态</div>
            <div style={{ fontSize: '12px', marginTop: '4px' }}>点击「刷新」生成</div>
          </div>
        ) : (
          localMoments.map((m, index) => {
            const avatarUrl = contactAvatars[m.authorId];
            const isFirst = index === 0;
            return (
              <div
                key={m.id}
                style={{
                  background: '#fff',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  marginBottom: isFirst ? '0' : '12px',
                  boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                }}
              >
                {/* 作者信息 */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '50%',
                    background: '#ddd',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '16px',
                    flexShrink: 0,
                  }}>
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={m.authorName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <User size={20} color="#999" />
                    )}
                  </div>
                  <div>
                    <div style={{ fontWeight: '600', fontSize: '14px' }}>{m.authorName}</div>
                    <div style={{ fontSize: '10px', color: '#999' }}>{m.time}</div>
                  </div>
                </div>

                {/* 内容 */}
                <div style={{ fontSize: '14px', marginBottom: '10px', lineHeight: 1.5 }}>
                  {m.content}
                </div>

                {/* 点赞和评论 */}
                <div style={{ display: 'flex', gap: '16px', fontSize: '12px', color: '#999', borderTop: '1px solid #f0f0f0', paddingTop: '8px' }}>
                  <button
                    onClick={() => handleLike(m.id)}
                    style={{
                      border: 'none',
                      background: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      color: m.liked ? '#ff4757' : '#999',
                      fontSize: '12px',
                    }}
                  >
                    <Heart size={14} fill={m.liked ? '#ff4757' : 'none'} />
                    {m.likes > 0 && <span>{m.likes}</span>}
                  </button>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <MessageCircle size={14} />
                    {m.comments.length > 0 && <span>{m.comments.length}</span>}
                  </span>
                </div>

                {/* 评论列表 */}
                {m.comments.length > 0 && (
                  <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #f0f0f0' }}>
                    {m.comments.map((c) => (
                      <div key={c.id} style={{ fontSize: '12px', color: '#666', padding: '2px 0' }}>
                        <span style={{ fontWeight: '500' }}>{c.user}</span>：{c.text}
                      </div>
                    ))}
                  </div>
                )}

                {/* 评论输入框 */}
                <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
                  <input
                    type="text"
                    placeholder="写评论..."
                    style={{
                      flex: 1,
                      padding: '4px 10px',
                      borderRadius: '16px',
                      border: '1px solid #eee',
                      fontSize: '12px',
                      outline: 'none',
                      background: '#f5f5f5',
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const input = e.currentTarget;
                        handleComment(m.id, input.value);
                        input.value = '';
                      }
                    }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 旋转动画 */}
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