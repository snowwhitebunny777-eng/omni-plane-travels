import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Send, Smile, Upload } from 'lucide-react';
import { imageDb } from '../../../../../storage/imageDb';
import { useSaveStore } from '../../../../../stores/saveStore';

// ===== 类型 =====
interface Contact {
  id: string;
  name: string;
  avatarKey?: string;
  lastMessage?: string;
  lastMessageTime?: string;
  online?: boolean;
  mood?: string;
  rawData?: any;
}

interface Message {
  id: string;
  senderId: string;
  text: string;
  time: string;
  isMine: boolean;
  stickerKey?: string;
}

interface LineAppProps {
  contacts: Contact[];
  chatHistory: Record<string, Message[]>;
  selectedContactId: string | null;
  onSelectContact: (id: string) => void;
  onBack: () => void;
  onUpdate: (history: Record<string, Message[]>) => void;
  onUpdateContacts?: (contacts: Contact[]) => void;
  gameState?: any;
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

// ===== 🔥 AI 调用 =====
const callAI = async (
  message: string,
  contactName: string,
  gameState?: any,
  contactRawData?: any
): Promise<string> => {
  const config = getAPIConfig();
  if (!config.apiKey) {
    return `${contactName} 说：请先在手机设置中配置 API 密钥。`;
  }

  const systemPrompt = `
你正在扮演游戏中的 NPC「${contactName}」。
玩家正在和你对话。

游戏世界状态：
${JSON.stringify(gameState?.世界 || {}, null, 2)}

玩家信息：
${JSON.stringify(gameState?.玩家 || {}, null, 2)}

NPC 信息：
${JSON.stringify(contactRawData || {}, null, 2)}

纪事系统（最近剧情）：
${JSON.stringify(gameState?.玩家?.纪事系统?.纪事 || {}, null, 2)}

请以「${contactName}」的身份，用符合角色性格的方式回复玩家。
回复要简洁自然，像是真实对话。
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
          { role: 'user', content: message },
        ],
        temperature: config.temperature,
        max_tokens: config.maxTokens,
        stream: false,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('API 错误:', errorText);
      return `${contactName} 说：抱歉，我暂时无法回答（API 错误）。`;
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || `${contactName} 说：嗯嗯，我在听。`;
  } catch (error) {
    console.error('AI 调用失败:', error);
    return `${contactName} 说：网络好像有点问题，稍后再试试吧。`;
  }
};

// ===== 主组件 =====
export function LineApp({
  contacts,
  chatHistory,
  selectedContactId,
  onSelectContact,
  onBack,
  onUpdate,
  onUpdateContacts,
  gameState,
}: LineAppProps) {
  const currentSaveId = useSaveStore(s => s.currentSaveId);
  const loadSave = useSaveStore(s => s.loadSave);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [contactAvatars, setContactAvatars] = useState<Record<string, string>>({});
  const [stickerUrls, setStickerUrls] = useState<Record<string, string>>({});
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [userStickers, setUserStickers] = useState<string[]>([]);
  const [mood, setMood] = useState('');
  const [showMoodInput, setShowMoodInput] = useState(false);
  const [tempMood, setTempMood] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const stickerInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const selectedContact = contacts.find(c => c.id === selectedContactId);
  const messages = selectedContactId ? (chatHistory[selectedContactId] || []) : [];

  useEffect(() => {
    const loadAvatars = async () => {
      const urls: Record<string, string> = {};
      for (const c of contacts) {
        if (c.avatarKey) {
          try {
            const record = await imageDb.getBlob(c.avatarKey);
            if (record?.blob) urls[c.id] = URL.createObjectURL(record.blob);
          } catch {}
        }
      }
      setContactAvatars(urls);
    };
    loadAvatars();
  }, [contacts]);

  useEffect(() => {
    if (!currentSaveId) return;
    try {
      const stored = localStorage.getItem(`lineStickers_${currentSaveId}`);
      if (stored) {
        const stickerKeys = JSON.parse(stored);
        setUserStickers(stickerKeys);
        const loadStickers = async () => {
          const urls: Record<string, string> = {};
          for (const key of stickerKeys) {
            try {
              const record = await imageDb.getBlob(key);
              if (record?.blob) urls[key] = URL.createObjectURL(record.blob);
            } catch {}
          }
          setStickerUrls(urls);
        };
        loadStickers();
      }
    } catch (e) { console.warn('加载贴图失败:', e); }
  }, [currentSaveId]);

  useEffect(() => {
    if (selectedContact?.mood) setMood(selectedContact.mood);
    else setMood('');
  }, [selectedContact]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const saveChatHistory = (history: Record<string, Message[]>) => onUpdate(history);

  const sendMessage = async () => {
    if (!inputText.trim() || !selectedContactId || !selectedContact) return;
    const msg: Message = {
      id: `msg-${Date.now()}`,
      senderId: 'me',
      text: inputText.trim(),
      time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      isMine: true,
    };
    const updatedHistory = {
      ...chatHistory,
      [selectedContactId]: [...(chatHistory[selectedContactId] || []), msg],
    };
    saveChatHistory(updatedHistory);
    setInputText('');
    setIsTyping(true);

    if (onUpdateContacts) {
      const updatedContacts = contacts.map(c =>
        c.id === selectedContactId ? { ...c, lastMessage: msg.text, lastMessageTime: msg.time } : c
      );
      onUpdateContacts(updatedContacts);
    }

    try {
      const reply = await callAI(msg.text, selectedContact.name, gameState, selectedContact.rawData);
      const replyMsg: Message = {
        id: `msg-${Date.now() + 1}`,
        senderId: selectedContactId,
        text: reply,
        time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        isMine: false,
      };
      const finalHistory = {
        ...updatedHistory,
        [selectedContactId]: [...updatedHistory[selectedContactId], replyMsg],
      };
      saveChatHistory(finalHistory);
      if (onUpdateContacts) {
        const updatedContacts = contacts.map(c =>
          c.id === selectedContactId ? { ...c, lastMessage: reply, lastMessageTime: replyMsg.time } : c
        );
        onUpdateContacts(updatedContacts);
      }
    } catch (e) { console.error('AI回复失败:', e); }
    setIsTyping(false);
  };

  const sendSticker = async (stickerKey: string) => {
    if (!selectedContactId || !selectedContact) return;
    const msg: Message = {
      id: `msg-${Date.now()}`,
      senderId: 'me',
      text: '[贴图]',
      time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      isMine: true,
      stickerKey,
    };
    const updatedHistory = {
      ...chatHistory,
      [selectedContactId]: [...(chatHistory[selectedContactId] || []), msg],
    };
    saveChatHistory(updatedHistory);
    setShowStickerPicker(false);
    setIsTyping(true);
    try {
      const reply = await callAI('贴图', selectedContact.name, gameState, selectedContact.rawData);
      const replyMsg: Message = {
        id: `msg-${Date.now() + 1}`,
        senderId: selectedContactId,
        text: reply,
        time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        isMine: false,
      };
      const finalHistory = {
        ...updatedHistory,
        [selectedContactId]: [...updatedHistory[selectedContactId], replyMsg],
      };
      saveChatHistory(finalHistory);
    } catch (e) { console.error('AI回复失败:', e); }
    setIsTyping(false);
  };

  const handleUploadSticker = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentSaveId) return;
    const blobKey = `sticker-${currentSaveId}-${Date.now()}`;
    try {
      await imageDb.saveBlob(blobKey, file, file.type, '贴图');
      const newStickers = [...userStickers, blobKey];
      setUserStickers(newStickers);
      localStorage.setItem(`lineStickers_${currentSaveId}`, JSON.stringify(newStickers));
      const url = URL.createObjectURL(file);
      setStickerUrls(prev => ({ ...prev, [blobKey]: url }));
    } catch (err) { console.error('上传贴图失败:', err); }
    e.target.value = '';
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>, contactId: string) => {
    const file = e.target.files?.[0];
    if (!file || !currentSaveId) return;
    const blobKey = `line-avatar-${currentSaveId}-${contactId}`;
    try {
      await imageDb.saveBlob(blobKey, file, file.type, '头像');
      const url = URL.createObjectURL(file);
      setContactAvatars(prev => ({ ...prev, [contactId]: url }));
      if (onUpdateContacts) {
        const updatedContacts = contacts.map(c =>
          c.id === contactId ? { ...c, avatarKey: blobKey } : c
        );
        onUpdateContacts(updatedContacts);
      }
    } catch (err) { console.error('上传头像失败:', err); }
    e.target.value = '';
  };

  const handleUpdateMood = () => {
    if (!tempMood.trim() || !selectedContactId) return;
    const newMood = tempMood.trim();
    setMood(newMood);
    setShowMoodInput(false);
    setTempMood('');
    if (onUpdateContacts) {
      const updatedContacts = contacts.map(c =>
        c.id === selectedContactId ? { ...c, mood: newMood } : c
      );
      onUpdateContacts(updatedContacts);
    }
  };

  // ===== 🔥 刷新联系人：从 save.gameState.人物档案 读取 =====
  const handleRefreshContacts = async () => {
    console.log('📱 Line 刷新联系人...');

    let newContacts: Contact[] = [];

    if (currentSaveId) {
      try {
        const save = await loadSave(currentSaveId);
        console.log('📦 加载存档成功');

        // 🔥 关键修复：NPC 在 save.gameState.人物档案
        const gameStateFromSave = save?.gameState;
        if (gameStateFromSave) {
          const npcData = gameStateFromSave.人物档案;
          if (npcData) {
            let npcList = Array.isArray(npcData) ? npcData : Object.values(npcData);
            console.log(`📊 从 gameState.人物档案 找到 ${npcList.length} 个角色`);

            // 过滤掉玩家自己
            const playerName = gameStateFromSave.玩家?.姓名 || '';
            const filtered = npcList.filter((npc: any) => {
              if (npc.姓名 === playerName) return false;
              if (npc._关注 === true) return false;
              // 如果有其他标识，可以继续添加
              return true;
            });

            if (filtered.length > 0) {
              console.log(`✅ 过滤后剩余 ${filtered.length} 个 NPC`);
              newContacts = filtered.map((npc: any) => ({
                id: npc.姓名 || npc.name || `npc-${Date.now()}`,
                name: npc.姓名 || npc.name || '未知NPC',
                online: true,
                lastMessage: `你好！我是 ${npc.姓名 || npc.name || 'NPC'}`,
                lastMessageTime: '刚刚',
                mood: npc.性格 || npc.个人信息?.表性格 || '',
                rawData: npc,
              }));
            } else {
              console.warn('⚠️ 过滤后没有剩余 NPC（可能所有角色都是玩家自己）');
            }
          } else {
            console.warn('⚠️ gameState 中没有 人物档案 字段');
          }
        } else {
          console.warn('⚠️ 存档中没有 gameState 字段');
        }
      } catch (e) {
        console.error('加载存档失败:', e);
      }
    }

    if (newContacts.length === 0) {
      console.warn('⚠️ 没有找到 NPC 数据，使用测试联系人');
      newContacts = [
        {
          id: 'debug-1',
          name: '🔍 没有NPC数据',
          online: true,
          lastMessage: `存档ID: ${currentSaveId || '无'}`,
          lastMessageTime: '刚刚',
          mood: '调试中',
          rawData: null,
        },
        {
          id: 'test-2',
          name: '📱 系统助手',
          online: true,
          lastMessage: '点击开始测试聊天',
          lastMessageTime: '刚刚',
          mood: '在线',
          rawData: null,
        },
      ];
    }

    onUpdateContacts?.(newContacts);
    onUpdate({});
  };

  // ===== 联系人列表视图 =====
  if (!selectedContactId) {
    return (
      <div style={{ height: '100%', background: '#fff', display: 'flex', flexDirection: 'column' }}>
        <div style={{
          padding: '12px 16px',
          background: '#06c755',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <ArrowLeft size={20} onClick={onBack} style={{ cursor: 'pointer' }} />
            <span style={{ fontWeight: '600', fontSize: '17px' }}>Line</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '12px', opacity: 0.8 }}>{contacts.length} 个联系人</span>
            <button
              onClick={handleRefreshContacts}
              style={{
                border: 'none',
                background: 'rgba(255,255,255,0.2)',
                borderRadius: '50%',
                width: '28px',
                height: '28px',
                cursor: 'pointer',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '14px',
              }}
              title="刷新联系人"
            >
              🔄
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '4px 0' }}>
          {contacts.map(c => (
            <div
              key={c.id}
              onClick={() => onSelectContact(c.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '10px 16px',
                cursor: 'pointer',
                borderBottom: '1px solid #f0f0f0',
                transition: 'background 0.1s',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#f5f5f5'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
            >
              <div style={{ position: 'relative' }}>
                <div style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  background: '#ddd',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                  flexShrink: 0,
                }}>
                  {contactAvatars[c.id] ? (
                    <img src={contactAvatars[c.id]} alt={c.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    c.name[0]
                  )}
                </div>
                {c.online && (
                  <div style={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    background: '#06c755',
                    border: '2px solid #fff',
                  }} />
                )}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: '500', fontSize: '15px' }}>{c.name}</div>
                <div style={{
                  fontSize: '12px',
                  color: '#999',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {c.mood ? `💭 ${c.mood}` : (c.lastMessage || '点击开始聊天')}
                </div>
              </div>
              {c.lastMessageTime && (
                <div style={{ fontSize: '10px', color: '#ccc' }}>{c.lastMessageTime}</div>
              )}
            </div>
          ))}
          {contacts.length === 0 && (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#999' }}>
              <div style={{ fontSize: '48px', marginBottom: '12px' }}>💬</div>
              <div>暂无联系人</div>
              <div style={{ fontSize: '12px', marginTop: '4px' }}>点击右上角 🔄 刷新</div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ===== 聊天视图 =====
  return (
    <div style={{ height: '100%', background: '#ededed', display: 'flex', flexDirection: 'column' }}>
      <div style={{
        padding: '6px 12px',
        background: '#fff',
        borderBottom: '1px solid #ddd',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        flexShrink: 0,
      }}>
        <ArrowLeft size={20} onClick={() => onSelectContact('')} style={{ cursor: 'pointer' }} />

        <div
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            background: '#ddd',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '14px',
            flexShrink: 0,
            cursor: 'pointer',
            position: 'relative',
          }}
          onClick={() => avatarInputRef.current?.click()}
          title="点击更换头像"
        >
          {contactAvatars[selectedContactId] ? (
            <img src={contactAvatars[selectedContactId]} alt={selectedContact.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            selectedContact.name[0]
          )}
          <input ref={avatarInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => handleUploadAvatar(e, selectedContactId)} />
          <div style={{
            position: 'absolute',
            bottom: 0,
            right: 0,
            background: 'rgba(0,0,0,0.5)',
            borderRadius: '50%',
            width: '14px',
            height: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '8px',
            color: '#fff',
          }}>📷</div>
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: '600', fontSize: '15px' }}>
            {selectedContact.name}
            {selectedContact.online && <span style={{ fontSize: '10px', color: '#06c755', marginLeft: '6px' }}>● 在线</span>}
          </div>
          {mood ? (
            <div style={{ fontSize: '10px', color: '#999', marginTop: '1px' }}>
              💭 {mood}
              <span onClick={() => { setShowMoodInput(true); setTempMood(mood); }} style={{ marginLeft: '4px', color: '#06c755', cursor: 'pointer', fontSize: '9px' }}>✏️</span>
            </div>
          ) : (
            <div onClick={() => { setShowMoodInput(true); }} style={{ fontSize: '9px', color: '#ccc', cursor: 'pointer', marginTop: '1px' }}>+ 添加心情</div>
          )}
        </div>

        <span style={{ fontSize: '10px', color: '#999' }}>{selectedContact.online ? '在线' : '离线'}</span>
      </div>

      {showMoodInput && (
        <div style={{
          position: 'absolute',
          top: '60px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 50,
          background: '#fff',
          borderRadius: '12px',
          padding: '16px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
          width: '80%',
          maxWidth: '280px',
        }}>
          <div style={{ fontSize: '14px', fontWeight: '500', marginBottom: '8px' }}>设置心情</div>
          <input
            type="text"
            value={tempMood}
            onChange={(e) => setTempMood(e.target.value)}
            placeholder="输入心情状态..."
            style={{ width: '100%', padding: '6px 12px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '14px', outline: 'none' }}
            onKeyDown={(e) => { if (e.key === 'Enter') handleUpdateMood(); }}
          />
          <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
            <button onClick={handleUpdateMood} style={{ flex: 1, padding: '6px', borderRadius: '8px', border: 'none', background: '#06c755', color: '#fff', cursor: 'pointer' }}>保存</button>
            <button onClick={() => { setShowMoodInput(false); setTempMood(''); }} style={{ flex: 1, padding: '6px', borderRadius: '8px', border: 'none', background: '#f0f0f0', cursor: 'pointer' }}>取消</button>
          </div>
        </div>
      )}

      <div style={{ flex: 1, overflow: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {messages.map((msg) => (
          <div key={msg.id} style={{ alignSelf: msg.isMine ? 'flex-end' : 'flex-start', maxWidth: '75%', display: 'flex', flexDirection: 'column', alignItems: msg.isMine ? 'flex-end' : 'flex-start' }}>
            {msg.stickerKey ? (
              <div style={{ padding: '4px', background: msg.isMine ? '#06c755' : '#fff', borderRadius: '12px', maxWidth: '120px' }}>
                {stickerUrls[msg.stickerKey] ? (
                  <img src={stickerUrls[msg.stickerKey]} alt="贴图" style={{ width: '100%', maxWidth: '120px', borderRadius: '8px' }} />
                ) : (
                  <div style={{ fontSize: '40px', padding: '8px' }}>😊</div>
                )}
              </div>
            ) : (
              <div style={{ padding: '8px 12px', borderRadius: '12px', background: msg.isMine ? '#06c755' : '#fff', color: msg.isMine ? '#fff' : '#000', fontSize: '14px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', wordBreak: 'break-word' }}>
                {msg.text}
              </div>
            )}
            <div style={{ fontSize: '9px', color: '#999', marginTop: '2px', padding: '0 4px' }}>{msg.time}</div>
          </div>
        ))}
        {isTyping && <div style={{ alignSelf: 'flex-start', padding: '8px 12px', background: '#fff', borderRadius: '12px', fontSize: '13px', color: '#999' }}>对方正在输入...</div>}
        <div ref={messagesEndRef} />
      </div>

      <div style={{ padding: '8px 12px', background: '#fff', borderTop: '1px solid #ddd', display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
        <button onClick={() => setShowStickerPicker(!showStickerPicker)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '20px', padding: '4px' }}>😊</button>
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') sendMessage(); }}
          placeholder="输入消息..."
          style={{ flex: 1, padding: '8px 14px', borderRadius: '20px', border: '1px solid #ddd', fontSize: '14px', outline: 'none', background: '#f5f5f5' }}
        />
        <button
          onClick={sendMessage}
          disabled={!inputText.trim()}
          style={{
            border: 'none',
            background: inputText.trim() ? '#06c755' : '#ccc',
            borderRadius: '50%',
            width: '36px',
            height: '36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: inputText.trim() ? 'pointer' : 'default',
            color: '#fff',
          }}
        >
          <Send size={16} />
        </button>
      </div>

      {showStickerPicker && (
        <div style={{ padding: '12px', background: '#fff', borderTop: '1px solid #eee', maxHeight: '200px', overflow: 'auto', flexShrink: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: '500' }}>贴图</span>
            <button onClick={() => stickerInputRef.current?.click()} style={{ border: 'none', background: '#f0f0f0', borderRadius: '12px', padding: '2px 10px', fontSize: '11px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Upload size={12} /> 上传贴图
            </button>
          </div>
          <input ref={stickerInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleUploadSticker} />
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {['😊', '😂', '😍', '😭', '😡', '🥺', '🤔', '💕', '✨', '🔥', '🎉', '💪'].map((emoji, i) => (
              <div
                key={`emoji-${i}`}
                onClick={() => sendSticker(`emoji-${i}`)}
                style={{ fontSize: '32px', cursor: 'pointer', padding: '4px', borderRadius: '8px', transition: 'transform 0.1s', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f5f5' }}
                onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.1)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
              >
                {emoji}
              </div>
            ))}
            {userStickers.map((key) => (
              <div key={key} onClick={() => sendSticker(key)} style={{ width: '40px', height: '40px', borderRadius: '8px', overflow: 'hidden', cursor: 'pointer', border: '1px solid #eee', background: '#f5f5f5' }}>
                {stickerUrls[key] ? <img src={stickerUrls[key]} alt="贴图" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>🖼️</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}