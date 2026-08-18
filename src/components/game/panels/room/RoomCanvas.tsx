import { useState, useRef, useEffect } from 'react';
import { imageDb } from '../../../../storage/imageDb';
import type { Furniture } from './types';

interface RoomCanvasProps {
  backgroundImageKey?: string;
  furniture: Furniture[];
  onFurnitureMove: (id: string, x: number, y: number) => void;
  onFurnitureResize: (id: string, width: number, height: number) => void;
  onFurnitureSelect?: (id: string) => void;
  selectedId?: string | null;
}

export function RoomCanvas({
  backgroundImageKey,
  furniture,
  onFurnitureMove,
  onFurnitureResize,
  onFurnitureSelect,
  selectedId,
}: RoomCanvasProps) {
  const [bgUrl, setBgUrl] = useState<string | null>(null);
  const [furnitureImageUrls, setFurnitureImageUrls] = useState<Record<string, string>>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // 加载背景图
  useEffect(() => {
    if (!backgroundImageKey) {
      setBgUrl(null);
      return;
    }
    imageDb.getBlob(backgroundImageKey)
      .then(record => {
        if (record?.blob) {
          setBgUrl(URL.createObjectURL(record.blob));
        }
      })
      .catch(() => {});
  }, [backgroundImageKey]);

  // 加载家具图片
  useEffect(() => {
    const loadFurnitureImages = async () => {
      const urls: Record<string, string> = {};
      for (const f of furniture) {
        if (!f.imageKey) continue;
        try {
          if (f.imageKey.startsWith('blob:')) {
            urls[f.id] = f.imageKey;
            continue;
          }
          const record = await imageDb.getBlob(f.imageKey);
          if (record?.blob) {
            urls[f.id] = URL.createObjectURL(record.blob);
          }
        } catch (e) {
          console.warn(`加载家具图片失败: ${f.name}`, e);
        }
      }
      setFurnitureImageUrls(urls);
    };
    loadFurnitureImages();
  }, [furniture]);

  // 拖拽逻辑
  const handleMouseDown = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const furn = furniture.find(f => f.id === id);
    if (furn) {
      setDragOffset({ x: x - furn.x, y: y - furn.y });
      setDragging(id);
      onFurnitureSelect?.(id);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    let x = ((e.clientX - rect.left) / rect.width) * 100 - dragOffset.x;
    let y = ((e.clientY - rect.top) / rect.height) * 100 - dragOffset.y;
    x = Math.max(0, Math.min(100 - 5, x));
    y = Math.max(0, Math.min(100 - 5, y));
    onFurnitureMove(dragging, x, y);
  };

  const handleMouseUp = () => {
    setDragging(null);
  };

  // 选中家具
  const selectedFurniture = selectedId ? furniture.find(f => f.id === selectedId) : null;
  const currentSize = selectedFurniture?.width ?? 12;

  const handleSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newSize = parseFloat(e.target.value);
    if (selectedId) {
      onFurnitureResize(selectedId, newSize, newSize);
    }
  };

  // 👇 阻止滑块事件冒泡到画布
  const handleSliderMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '16/10',
        borderRadius: '12px',
        overflow: 'hidden',
        background: 'var(--bg-tertiary)',
        border: '2px solid var(--border)',
        cursor: dragging ? 'grabbing' : 'default',
      }}
    >
      {/* 背景图 */}
      {bgUrl ? (
        <img
          src={bgUrl}
          alt="房间"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      ) : (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-muted)',
            fontSize: 'var(--font-size-sm)',
          }}
        >
          暂无房间背景图
        </div>
      )}

      {/* 家具 */}
      {furniture.map(f => {
        const isSelected = selectedId === f.id;
        const imageUrl = furnitureImageUrls[f.id];
        const hasImage = !!imageUrl;
        const size = f.width || 12;

        return (
          <div
            key={f.id}
            onMouseDown={(e) => handleMouseDown(e, f.id)}
            style={{
              position: 'absolute',
              left: `${f.x}%`,
              top: `${f.y}%`,
              width: `${size}%`,
              height: `${size}%`,
              transform: `translate(-50%, -50%) rotate(${f.rotation || 0}deg)`,
              cursor: 'grab',
              zIndex: dragging === f.id ? 100 : (f.zIndex || 1),
              border: isSelected ? '2px solid var(--accent)' : 'none',
              borderRadius: '4px',
              boxShadow: isSelected ? '0 0 0 4px var(--accent-glow)' : 'none',
              transition: dragging === f.id ? 'none' : 'all 0.1s',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'transparent',
            }}
          >
            {hasImage ? (
              <img
                src={imageUrl}
                alt={f.name}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  pointerEvents: 'none',
                  userSelect: 'none',
                }}
              />
            ) : (
              <span style={{ fontSize: '24px', opacity: 0.3 }}>🪑</span>
            )}

            <div
              style={{
                position: 'absolute',
                bottom: '-18px',
                left: '50%',
                transform: 'translateX(-50%)',
                fontSize: '8px',
                color: 'var(--text-muted)',
                whiteSpace: 'nowrap',
                background: 'rgba(0,0,0,0.6)',
                padding: '1px 6px',
                borderRadius: '4px',
                pointerEvents: 'none',
                opacity: isSelected ? 1 : 0.5,
              }}
            >
              {f.name}
            </div>
          </div>
        );
      })}

      {/* ===== 大小滑块 ===== */}
      {selectedId && selectedFurniture && (
        <div
          onMouseDown={handleSliderMouseDown}  // 👈 阻止冒泡
          style={{
            position: 'absolute',
            bottom: '12px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(0,0,0,0.75)',
            padding: '8px 16px',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            zIndex: 200,
            pointerEvents: 'auto',
          }}
        >
          <span style={{ fontSize: '12px', color: '#fff' }}>大小:</span>
          <input
            type="range"
            min="5"
            max="40"
            step="0.5"
            value={currentSize}
            onChange={handleSizeChange}
            onMouseDown={(e) => e.stopPropagation()}  // 👈 额外保险
            style={{ width: '120px', accentColor: 'var(--accent)' }}
          />
          <span style={{ fontSize: '12px', color: '#fff', minWidth: '30px' }}>
            {Math.round(currentSize)}%
          </span>
        </div>
      )}

      {/* 拖拽提示 */}
      {dragging && (
        <div
          style={{
            position: 'absolute',
            bottom: '60px',
            left: '50%',
            transform: 'translateX(-50%)',
            fontSize: '11px',
            color: 'var(--text-muted)',
            background: 'rgba(0,0,0,0.7)',
            padding: '4px 12px',
            borderRadius: '8px',
            pointerEvents: 'none',
          }}
        >
          拖动移动位置
        </div>
      )}
    </div>
  );
}