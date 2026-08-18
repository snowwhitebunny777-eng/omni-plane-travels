import React, { useState, useRef, useEffect } from 'react';
import DesktopPetModal from './DesktopPetModal';

const DEFAULT_PET =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"%3E%3Ccircle cx="50" cy="50" r="45" fill="%23FFB74D"/%3E%3Ccircle cx="35" cy="40" r="6" fill="%23fff"/%3E%3Ccircle cx="65" cy="40" r="6" fill="%23fff"/%3E%3Ccircle cx="35" cy="40" r="3" fill="%23333"/%3E%3Ccircle cx="65" cy="40" r="3" fill="%23333"/%3E%3Cpath d="M30 65 Q50 80 70 65" stroke="%23E65100" stroke-width="4" fill="none" stroke-linecap="round"/%3E%3C/svg%3E';

export const DesktopPet: React.FC = () => {
  const [image, setImage] = useState<string>(() => {
    try {
      return localStorage.getItem('desktopPetImage') || DEFAULT_PET;
    } catch {
      return DEFAULT_PET;
    }
  });

  const [pos, setPos] = useState(() => {
    try {
      const saved = localStorage.getItem('desktopPetPosition');
      return saved ? JSON.parse(saved) : { x: window.innerWidth - 140, y: window.innerHeight - 140 };
    } catch {
      return { x: window.innerWidth - 140, y: window.innerHeight - 140 };
    }
  });

  const [isDragging, setIsDragging] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [hover, setHover] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [pointerDownPos, setPointerDownPos] = useState<{ x: number; y: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // 保存位置
  useEffect(() => {
    try {
      localStorage.setItem('desktopPetPosition', JSON.stringify(pos));
    } catch {}
  }, [pos]);

  // ===== 点击桌宠打开弹窗（通过 pointer 事件区分点击与拖拽） =====
  const onPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input')) return;
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
    setPointerDownPos({ x: e.clientX, y: e.clientY });
    setIsDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (isDragging && pointerDownPos) {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      // 如果移动距离小于 5px，视为点击
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) {
        console.log('点击桌宠，打开弹窗');
        setShowModal(true);
      }
    }
    setIsDragging(false);
    setPointerDownPos(null);
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setPos({
      x: e.clientX - offset.x,
      y: e.clientY - offset.y,
    });
  };

  // ===== 换图（保留原有功能） =====
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const dataUrl = ev.target?.result as string;
        setImage(dataUrl);
        localStorage.setItem('desktopPetImage', dataUrl);
      } catch {}
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const resetImage = () => {
    setImage(DEFAULT_PET);
    localStorage.removeItem('desktopPetImage');
  };

  const onImageError = () => {
    setImage(DEFAULT_PET);
  };

  return (
    <>
      <div
        ref={containerRef}
        style={{
          position: 'fixed',
          left: pos.x,
          top: pos.y,
          zIndex: 99999,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          cursor: isDragging ? 'grabbing' : 'grab',
          touchAction: 'none',
          userSelect: 'none',
        }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerMove={onPointerMove}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        <img
          src={image}
          alt="桌宠"
          draggable={false}
          style={{
            width: 100,
            height: 100,
            objectFit: 'contain',
            pointerEvents: 'none', // 让事件穿透到父容器
            transition: 'transform 0.2s',
            transform: hover ? 'scale(1.08)' : 'scale(1)',
            filter: hover ? 'drop-shadow(0 0 8px rgba(255,200,100,0.3))' : 'none',
          }}
          onError={onImageError}
        />
        {/* 按钮区 - 透明，悬停显示 */}
        <div
          style={{
            display: 'flex',
            gap: 8,
            marginTop: 4,
            opacity: hover ? 1 : 0,
            transition: 'opacity 0.25s',
            pointerEvents: hover ? 'auto' : 'none',
          }}
        >
          <button
            onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
            style={{
              background: 'rgba(0,0,0,0.5)',
              border: 'none',
              color: '#fff',
              fontSize: 14,
              cursor: 'pointer',
              padding: '2px 10px',
              borderRadius: 12,
              backdropFilter: 'blur(4px)',
            }}
          >
            📷
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); resetImage(); }}
            style={{
              background: 'rgba(0,0,0,0.5)',
              border: 'none',
              color: '#fff',
              fontSize: 14,
              cursor: 'pointer',
              padding: '2px 10px',
              borderRadius: 12,
              backdropFilter: 'blur(4px)',
            }}
          >
            🔄
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />
      </div>

      {/* 弹窗 */}
      {showModal && <DesktopPetModal onClose={() => setShowModal(false)} />}
    </>
  );
};

export default DesktopPet;