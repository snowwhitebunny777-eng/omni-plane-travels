import { useState, useEffect, useRef } from 'react';
import { useAudioPlayer } from '../../../../context/AudioPlayerContext';
import { imageDb } from '../../../../storage/imageDb';
import { useSaveStore } from '../../../../stores/saveStore';
import { PhoneSystem } from './PhoneSystem';

// ===== 音符动画 =====
const FloatingNotes = () => {
  const notes = ['♪', '♫', '♬', '♩', '♭', '♮'];
  const [items, setItems] = useState<{ id: number; char: string; x: number; y: number; duration: number; delay: number; size: number }[]>([]);

  useEffect(() => {
    const interval = setInterval(() => {
      const newNote = {
        id: Date.now(),
        char: notes[Math.floor(Math.random() * notes.length)],
        x: 10 + Math.random() * 80,
        y: 10 + Math.random() * 80,
        duration: 1 + Math.random() * 1.5,
        delay: Math.random() * 0.5,
        size: 12 + Math.random() * 16,
      };
      setItems(prev => {
        const updated = [...prev, newNote];
        if (updated.length > 10) updated.shift();
        return updated;
      });
    }, 450);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 5 }}>
      {items.map(item => (
        <span
          key={item.id}
          style={{
            position: 'absolute',
            left: `${item.x}%`,
            top: `${item.y}%`,
            fontSize: `${item.size}px`,
            color: 'rgba(255,255,255,0.9)',
            animation: `floatNote ${item.duration}s ease-out ${item.delay}s forwards`,
            textShadow: '0 0 12px rgba(139,92,246,0.7)',
            fontWeight: 'bold',
          }}
        >
          {item.char}
        </span>
      ))}
      <style>{`
        @keyframes floatNote {
          0% { transform: translateY(0) scale(0.5) rotate(0deg); opacity: 1; }
          100% { transform: translateY(-40px) scale(1.3) rotate(25deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
};

// ===== 主浮标 =====
export function PhoneFloatingIcon() {
  const [showPhone, setShowPhone] = useState(false);
  const { isPlaying } = useAudioPlayer();
  const currentSaveId = useSaveStore(s => s.currentSaveId);
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(null);

  const [position, setPosition] = useState(() => {
    try {
      const saved = localStorage.getItem('phoneFloatPos');
      if (saved) {
        const parsed = JSON.parse(saved);
        return { x: parsed.x || window.innerWidth - 68, y: parsed.y || 80 };
      }
    } catch {}
    return { x: window.innerWidth - 68, y: 80 };
  });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [hasMoved, setHasMoved] = useState(false);
  const floatRef = useRef<HTMLDivElement>(null);

  // ===== 加载壁纸 =====
  const loadWallpaper = async () => {
    if (!currentSaveId) return;
    try {
      const stored = localStorage.getItem(`phoneData_${currentSaveId}`);
      if (stored) {
        const data = JSON.parse(stored);
        if (data.wallpaperKey) {
          const record = await imageDb.getBlob(data.wallpaperKey);
          if (record?.blob) {
            const url = URL.createObjectURL(record.blob);
            setWallpaperUrl(url);
            return;
          }
        }
      }
      setWallpaperUrl(null);
    } catch (e) {
      setWallpaperUrl(null);
    }
  };

  useEffect(() => {
    loadWallpaper();
  }, [currentSaveId]);

  useEffect(() => {
    const handler = () => loadWallpaper();
    window.addEventListener('wallpaper-changed', handler);
    return () => window.removeEventListener('wallpaper-changed', handler);
  }, [currentSaveId]);

  // ===== 拖拽 =====
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    const rect = floatRef.current?.getBoundingClientRect();
    if (!rect) return;
    setDragOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    setStartPos({ x: e.clientX, y: e.clientY });
    setIsDragging(true);
    setHasMoved(false);
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - startPos.x;
    const dy = e.clientY - startPos.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) setHasMoved(true);
    const newX = Math.min(Math.max(0, e.clientX - dragOffset.x), window.innerWidth - 60);
    const newY = Math.min(Math.max(0, e.clientY - dragOffset.y), window.innerHeight - 60);
    setPosition({ x: newX, y: newY });
  };

  const handleMouseUp = (e: MouseEvent) => {
    if (isDragging) {
      try { localStorage.setItem('phoneFloatPos', JSON.stringify(position)); } catch {}
      if (!hasMoved) setShowPhone(true);
    }
    setIsDragging(false);
    setHasMoved(false);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, position]);

  // ===== 当前时间 =====
  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 10000);
    return () => clearInterval(interval);
  }, []);

  const timeStr = currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <div
        ref={floatRef}
        onMouseDown={handleMouseDown}
        style={{
          position: 'fixed',
          left: position.x,
          top: position.y,
          zIndex: 9999,
          width: '52px',
          height: '106px',
          borderRadius: '16px',
          border: '3px solid rgba(220,220,230,0.85)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.4), 0 0 0 1px rgba(200,200,210,0.3), inset 0 0 0 1px rgba(255,255,255,0.1)',
          background: wallpaperUrl ? `url(${wallpaperUrl}) center/cover` : 'linear-gradient(145deg, #2d2d3d, #1a1a2e)',
          cursor: isDragging ? 'grabbing' : 'grab',
          userSelect: 'none',
          transition: isDragging ? 'none' : 'transform 0.2s ease',
          transform: isDragging ? 'scale(0.92)' : 'scale(1)',
          touchAction: 'none',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          padding: '3px',
          color: '#fff',
        }}
        title="拖动移动 · 点击打开手机"
      >
        {/* 刘海 + 镜头 */}
        <div style={{
          position: 'absolute',
          top: 0,
          left: '50%',
          transform: 'translateX(-50%)',
          width: '18px',
          height: '5px',
          background: '#1a1a2e',
          borderRadius: '0 0 6px 6px',
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '3px',
        }}>
          <div style={{
            width: '3px',
            height: '3px',
            background: '#3a3a5e',
            borderRadius: '50%',
            boxShadow: 'inset 0 0 2px rgba(0,0,0,0.8)',
          }} />
          <div style={{
            width: '2px',
            height: '2px',
            background: '#2a2a4e',
            borderRadius: '50%',
          }} />
        </div>

        {/* 顶部白色边框 */}
        <div style={{
          position: 'absolute',
          top: '-1px',
          left: '-1px',
          right: '-1px',
          height: '8px',
          background: 'transparent',
          borderTop: '3px solid rgba(220,220,230,0.85)',
          borderLeft: '3px solid rgba(220,220,230,0.85)',
          borderRight: '3px solid rgba(220,220,230,0.85)',
          borderRadius: '16px 16px 0 0',
          pointerEvents: 'none',
          zIndex: 3,
        }} />

        {/* 时间（左上） */}
        <div style={{
          position: 'absolute',
          top: '5px',
          left: '5px',
          fontSize: '6px',
          fontWeight: '600',
          color: 'rgba(255,255,255,0.9)',
          textShadow: '0 1px 4px rgba(0,0,0,0.5)',
          zIndex: 2,
        }}>
          {timeStr}
        </div>

        {/* 电量（右上） */}
        <div style={{
          position: 'absolute',
          top: '5px',
          right: '5px',
          fontSize: '6px',
          color: 'rgba(255,255,255,0.6)',
          textShadow: '0 1px 4px rgba(0,0,0,0.5)',
          zIndex: 2,
        }}>
          🔋
        </div>

        {/* 🎵 音符动画（播放时） */}
        {isPlaying && <FloatingNotes />}

        {/* 屏幕内容：不再显示任何 emoji，只保留壁纸 */}
        <div style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          height: '100%',
          // 完全透明，让壁纸显示
        }} />

        {/* 底部 Home 指示器 */}
        <div style={{
          position: 'absolute',
          bottom: '3px',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '14px',
          height: '2px',
          background: 'rgba(255,255,255,0.3)',
          borderRadius: '2px',
          zIndex: 2,
        }} />

        {/* 侧边按钮 */}
        <div style={{
          position: 'absolute',
          left: '-2px',
          top: '30%',
          width: '2px',
          height: '14px',
          background: 'rgba(200,200,210,0.5)',
          borderRadius: '2px 0 0 2px',
        }} />
        <div style={{
          position: 'absolute',
          left: '-2px',
          top: '50%',
          width: '2px',
          height: '14px',
          background: 'rgba(200,200,210,0.4)',
          borderRadius: '2px 0 0 2px',
        }} />
        <div style={{
          position: 'absolute',
          right: '-2px',
          top: '35%',
          width: '2px',
          height: '18px',
          background: 'rgba(200,200,210,0.5)',
          borderRadius: '0 2px 2px 0',
        }} />
      </div>

      {showPhone && <PhoneSystem onClose={() => setShowPhone(false)} />}
    </>
  );
}