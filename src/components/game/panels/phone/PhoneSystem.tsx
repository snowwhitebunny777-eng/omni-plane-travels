import { useState, useEffect } from 'react';
import { X, Battery, Wifi, Signal } from 'lucide-react';
import { LineApp } from './apps/LineApp';
import { MomentsApp } from './apps/MomentsApp';
import { ShopApp } from './apps/ShopApp';
import { FoodApp } from './apps/FoodApp';
import { NewsApp } from './apps/NewsApp';
import { MusicApp } from './apps/MusicApp';
import { SettingsApp } from './apps/SettingsApp';
import { useSaveStore } from '../../../../stores/saveStore';
import { useGame } from '../../../../context/GameContext';
import { imageDb } from '../../../../storage/imageDb';

interface PhoneSystemProps {
  onClose: () => void;
}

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

interface ShopItem {
  id: string;
  name: string;
  price: number;
  description: string;
  category: string;
  quality: '普通' | '精良' | '稀有' | '史诗' | '传说';
  emoji?: string;
}

interface FoodItem {
  id: string;
  name: string;
  price: number;
  description: string;
  restaurant: string;
  rating?: number;
  deliveryTime?: string;
  emoji?: string;
}

interface NewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  time: string;
  category: 'world' | 'local' | 'story' | 'character' | 'event';
  emoji?: string;
}

interface PhoneState {
  wallpaperKey?: string;
  contacts: Contact[];
  chatHistory: Record<string, Message[]>;
  moments: MomentPost[];
  shopItems: ShopItem[];
  foodItems: FoodItem[];
  news: NewsItem[];
}

export function PhoneSystem({ onClose }: PhoneSystemProps) {
  const { state } = useGame();
  const currentSaveId = useSaveStore(s => s.currentSaveId);

  const [time, setTime] = useState(new Date());
  const [currentView, setCurrentView] = useState<'home' | 'line' | 'moments' | 'shop' | 'food' | 'news' | 'music' | 'settings'>('home');

  // 手机状态
  const [phoneState, setPhoneState] = useState<PhoneState>({
    contacts: [],
    chatHistory: {},
    moments: [],
    shopItems: [],
    foodItems: [],
    news: [],
  });

  // Line 状态（独立引用）
  const [lineContacts, setLineContacts] = useState<Contact[]>([]);
  const [lineChatHistory, setLineChatHistory] = useState<Record<string, Message[]>>({});
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);

  // 壁纸 URL 状态
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(null);

  // ===== 时钟 =====
  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  // ===== 加载手机数据 =====
  useEffect(() => {
    if (!currentSaveId) return;
    try {
      const stored = localStorage.getItem(`phoneData_${currentSaveId}`);
      if (stored) {
        const data = JSON.parse(stored);
        setPhoneState(data);
        setLineContacts(data.contacts || []);
        setLineChatHistory(data.chatHistory || {});
        console.log('✅ 加载手机数据成功', data);
      }
    } catch (e) { console.warn('加载手机数据失败:', e); }
  }, [currentSaveId]);

  // ===== 加载壁纸图片 =====
  useEffect(() => {
    if (!phoneState.wallpaperKey) {
      setWallpaperUrl(null);
      return;
    }
    imageDb.getBlob(phoneState.wallpaperKey)
      .then(record => {
        if (record?.blob) {
          const url = URL.createObjectURL(record.blob);
          setWallpaperUrl(url);
        }
      })
      .catch(() => setWallpaperUrl(null));
  }, [phoneState.wallpaperKey]);

  // ===== 自动保存到 localStorage =====
  useEffect(() => {
    if (!currentSaveId) return;
    const data = {
      contacts: lineContacts,
      chatHistory: lineChatHistory,
      moments: phoneState.moments,
      shopItems: phoneState.shopItems,
      foodItems: phoneState.foodItems,
      news: phoneState.news,
      wallpaperKey: phoneState.wallpaperKey,
    };
    try {
      localStorage.setItem(`phoneData_${currentSaveId}`, JSON.stringify(data));
      console.log('💾 自动保存手机数据成功');
    } catch (e) {
      console.error('保存手机数据失败:', e);
    }
  }, [lineContacts, lineChatHistory, phoneState, currentSaveId]);

  // ===== 更新手机状态（触发壁纸变化事件） =====
  const updatePhoneState = (newState: Partial<PhoneState>) => {
    const updated = { ...phoneState, ...newState };
    setPhoneState(updated);
    // 🔥 如果壁纸变化，触发自定义事件
    if (newState.wallpaperKey !== undefined) {
      window.dispatchEvent(new CustomEvent('wallpaper-changed'));
    }
  };

  // ===== Line 相关 =====
  const handleLineUpdate = (history: Record<string, Message[]>) => {
    setLineChatHistory(history);
  };

  const handleLineContactsUpdate = (contacts: Contact[]) => {
    setLineContacts(contacts);
  };

  // ===== 渲染应用 =====
  const renderAppContent = () => {
    switch (currentView) {
      case 'line':
        return (
          <LineApp
            contacts={lineContacts}
            chatHistory={lineChatHistory}
            selectedContactId={selectedContactId}
            onSelectContact={setSelectedContactId}
            onBack={() => setCurrentView('home')}
            onUpdate={handleLineUpdate}
            onUpdateContacts={handleLineContactsUpdate}
            gameState={state}
          />
        );
      case 'moments':
        return (
          <MomentsApp
            moments={phoneState.moments}
            contacts={lineContacts}
            onUpdate={(newMoments) => updatePhoneState({ moments: newMoments })}
            gameState={state}
            onBack={() => setCurrentView('home')}
          />
        );
      case 'shop':
        return (
          <ShopApp
            items={phoneState.shopItems}
            onUpdate={(newItems) => updatePhoneState({ shopItems: newItems })}
            gameState={state}
            onBack={() => setCurrentView('home')}
          />
        );
      case 'food':
        return (
          <FoodApp
            items={phoneState.foodItems}
            onUpdate={(newItems) => updatePhoneState({ foodItems: newItems })}
            gameState={state}
            onBack={() => setCurrentView('home')}
          />
        );
      case 'news':
        return (
          <NewsApp
            news={phoneState.news}
            onUpdate={(newNews) => updatePhoneState({ news: newNews })}
            gameState={state}
            onBack={() => setCurrentView('home')}
          />
        );
      case 'music':
        return <MusicApp onBack={() => setCurrentView('home')} />;
      case 'settings':
        return (
          <SettingsApp
            wallpaperKey={phoneState.wallpaperKey}
            onWallpaperChange={(key) => {
              updatePhoneState({ wallpaperKey: key });
              // 触发壁纸更新事件
              window.dispatchEvent(new CustomEvent('wallpaper-changed'));
            }}
            onBack={() => setCurrentView('home')}
          />
        );
      default:
        return null;
    }
  };

  const timeStr = time.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  const dateStr = time.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

  const apps = [
    { id: 'line', label: 'Line', icon: '💬', color: '#06c755' },
    { id: 'moments', label: '朋友圈', icon: '📱', color: '#3b82f6' },
    { id: 'shop', label: '商城', icon: '🛒', color: '#ff6b35' },
    { id: 'food', label: '外卖', icon: '🍜', color: '#f97316' },
    { id: 'news', label: '新闻', icon: '📰', color: '#8b5cf6' },
    { id: 'music', label: '音乐', icon: '🎵', color: '#8b5cf6' },
    { id: 'settings', label: '设置', icon: '⚙️', color: '#6b7280' },
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          width: '380px',
          maxWidth: '100%',
          height: '760px',
          maxHeight: '95vh',
          background: '#f5f5f5',
          borderRadius: '36px',
          padding: '12px',
          boxShadow: '0 30px 80px rgba(0,0,0,0.5)',
          border: '2px solid #2d2d3d',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 刘海 */}
        <div style={{
          position: 'absolute',
          top: '8px',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '120px',
          height: '28px',
          background: '#2d2d3d',
          borderRadius: '0 0 16px 16px',
          zIndex: 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <div style={{ width: '8px', height: '8px', background: '#1a1a2e', borderRadius: '50%', marginRight: '20px' }} />
          <div style={{ width: '8px', height: '8px', background: '#1a1a2e', borderRadius: '50%' }} />
        </div>

        {/* 状态栏 */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '10px 16px 4px',
          fontSize: '12px',
          fontWeight: '600',
          color: '#000',
          zIndex: 10,
          marginTop: '4px',
        }}>
          <span>{timeStr}</span>
          <span style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            <Signal size={14} />
            <Wifi size={14} />
            <Battery size={14} />
          </span>
        </div>

        {/* 内容 */}
        <div style={{ flex: 1, overflow: 'hidden', borderRadius: '16px', position: 'relative' }}>
          {currentView === 'home' ? (
            <div style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              padding: '10px 16px 0',
              position: 'relative',
            }}>
              {/* 壁纸背景 */}
              {wallpaperUrl ? (
                <img
                  src={wallpaperUrl}
                  alt="壁纸"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    opacity: 0.8,
                  }}
                  onError={() => setWallpaperUrl(null)}
                />
              ) : (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(180deg, #1a1a2e, #2d2d3d)',
                  }}
                />
              )}

              {/* 内容（在壁纸之上） */}
              <div style={{ position: 'relative', zIndex: 1, flex: 1 }}>
                <div style={{ textAlign: 'center', padding: '16px 0 8px' }}>
                  <div style={{ fontSize: '48px', fontWeight: '200', color: '#fff', textShadow: '0 2px 20px rgba(0,0,0,0.5)' }}>
                    {timeStr}
                  </div>
                  <div style={{ fontSize: '14px', color: 'rgba(255,255,255,0.8)', marginTop: '2px', textShadow: '0 1px 10px rgba(0,0,0,0.5)' }}>
                    {dateStr}
                  </div>
                  <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.6)', marginTop: '4px', textShadow: '0 1px 10px rgba(0,0,0,0.5)' }}>
                    ☀️ {state?.世界?.时间系统?.当前天气 || '晴'}
                  </div>
                </div>

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: '8px',
                  marginTop: '12px',
                  flex: 1,
                  alignContent: 'start',
                }}>
                  {apps.map((app) => (
                    <div
                      key={app.id}
                      onClick={() => setCurrentView(app.id as any)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '4px',
                        cursor: 'pointer',
                        padding: '6px 0',
                        transition: 'transform 0.15s',
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.05)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
                    >
                      <div style={{
                        width: '52px',
                        height: '52px',
                        borderRadius: '14px',
                        background: `linear-gradient(135deg, ${app.color}, ${app.color}dd)`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '24px',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                      }}>
                        {app.icon}
                      </div>
                      <span style={{
                        fontSize: '10px',
                        color: 'rgba(255,255,255,0.9)',
                        fontWeight: '500',
                        textShadow: '0 1px 8px rgba(0,0,0,0.8)',
                      }}>
                        {app.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ height: '100%', background: '#fff', display: 'flex', flexDirection: 'column' }}>
              {renderAppContent()}
            </div>
          )}
        </div>

        {/* 底部指示器 */}
        <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0 2px' }}>
          <div style={{ width: '120px', height: '4px', background: 'rgba(0,0,0,0.15)', borderRadius: '4px' }} />
        </div>

        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '12px',
            right: '12px',
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            border: 'none',
            background: 'rgba(0,0,0,0.1)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 30,
          }}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}