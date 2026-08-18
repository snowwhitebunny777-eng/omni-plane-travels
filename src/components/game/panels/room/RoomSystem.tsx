import { useState, useEffect, useRef } from 'react';
import { X, Upload, Image as ImageIcon } from 'lucide-react';
import { RoomCanvas } from './RoomCanvas';
import { FurnitureList } from './FurnitureList';
import { imageDb } from '../../../../storage/imageDb';
import { useSaveStore } from '../../../../stores/saveStore';
import type { Furniture, RoomState } from './types';

interface RoomSystemProps {
  onClose: () => void;
}

// localStorage key
const STORAGE_KEY = (saveId: string) => `roomData_${saveId}`;

export function RoomSystem({ onClose }: RoomSystemProps) {
  const currentSaveId = useSaveStore(s => s.currentSaveId);
  const [roomState, setRoomState] = useState<RoomState>({ furniture: [] });
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(null);

  // ===== 加载房间数据（从 localStorage） =====
  useEffect(() => {
    if (!currentSaveId) return;
    try {
      const stored = localStorage.getItem(STORAGE_KEY(currentSaveId));
      if (stored) {
        const parsed = JSON.parse(stored);
        setRoomState(parsed);
      }
    } catch (e) {
      console.warn('加载房间数据失败:', e);
    }
  }, [currentSaveId]);

  // ===== 保存房间数据（到 localStorage） =====
  const saveRoom = (newState: RoomState) => {
    if (!currentSaveId) return;
    try {
      localStorage.setItem(STORAGE_KEY(currentSaveId), JSON.stringify(newState));
    } catch (e) {
      console.error('保存房间数据失败:', e);
    }
  };

  // ===== 更新家具位置 =====
  const handleFurnitureMove = (id: string, x: number, y: number) => {
    const newState = {
      ...roomState,
      furniture: roomState.furniture.map(f =>
        f.id === id ? { ...f, x, y } : f
      ),
    };
    setRoomState(newState);
    saveRoom(newState);
  };

  // ===== 🆕 更新家具大小 =====
  const handleFurnitureResize = (id: string, width: number, height: number) => {
    const newState = {
      ...roomState,
      furniture: roomState.furniture.map(f =>
        f.id === id ? { ...f, width, height } : f
      ),
    };
    setRoomState(newState);
    saveRoom(newState);
  };

  // ===== 添加家具 =====
  const handleAddFurniture = (name: string, imageKey: string) => {
    const newFurniture: Furniture = {
      id: `furn-${Date.now()}`,
      name,
      imageKey,
      x: 50,
      y: 50,
      width: 12,
      height: 12,
    };
    const newState = {
      ...roomState,
      furniture: [...roomState.furniture, newFurniture],
    };
    setRoomState(newState);
    saveRoom(newState);
  };

  // ===== 删除家具 =====
  const handleRemoveFurniture = (id: string) => {
    const newState = {
      ...roomState,
      furniture: roomState.furniture.filter(f => f.id !== id),
    };
    setRoomState(newState);
    saveRoom(newState);
    if (selectedFurnitureId === id) setSelectedFurnitureId(null);
  };

  // ===== 上传背景图 =====
  const handleUploadBackground = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentSaveId) return;
    const blobKey = `room-bg-${currentSaveId}`;
    try {
      await imageDb.saveBlob(blobKey, file, file.type, '房间背景');
      const newState = { ...roomState, backgroundImageKey: blobKey };
      setRoomState(newState);
      saveRoom(newState);
    } catch (err) {
      console.error('上传背景失败:', err);
    }
    e.target.value = '';
  };

  const triggerBgUpload = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = handleUploadBackground as any;
    input.click();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          background: 'var(--bg-secondary)',
          borderRadius: 'var(--radius-lg)',
          width: '90%',
          maxWidth: '900px',
          maxHeight: '90vh',
          padding: '24px',
          border: '1px solid var(--border)',
          boxShadow: '0 20px 60px rgba(0,0,0,0.4)',
          overflow: 'auto',
        }}
      >
        {/* 标题栏 */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 style={{ margin: 0, fontSize: 'var(--font-size-xl)' }}>🏠 我的房间</h2>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              onClick={triggerBgUpload}
              style={{
                background: 'var(--bg-tertiary)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                padding: '4px 12px',
                fontSize: '12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <ImageIcon size={14} /> 更换背景
            </button>
            <button
              onClick={onClose}
              style={{
                background: 'var(--bg-tertiary)',
                border: 'none',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ===== 房间画布 — 新增 onFurnitureResize ===== */}
        <RoomCanvas
          backgroundImageKey={roomState.backgroundImageKey}
          furniture={roomState.furniture}
          onFurnitureMove={handleFurnitureMove}
          onFurnitureResize={handleFurnitureResize}  // ← 🆕 传入大小调整函数
          onFurnitureSelect={setSelectedFurnitureId}
          selectedId={selectedFurnitureId}
        />

        {/* 家具列表 */}
        <FurnitureList
          furniture={roomState.furniture}
          onAddFurniture={handleAddFurniture}
          onRemoveFurniture={handleRemoveFurniture}
          onSelectFurniture={setSelectedFurnitureId}
          selectedId={selectedFurnitureId}
          saveId={currentSaveId || ''}
        />

        {/* 操作提示 */}
        <div style={{ marginTop: '8px', fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center' }}>
          💡 点击家具选中 → 拖拽移动位置，底部滑块调整大小
        </div>
      </div>
    </div>
  );
}