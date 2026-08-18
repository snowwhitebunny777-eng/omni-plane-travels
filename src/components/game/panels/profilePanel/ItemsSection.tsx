import { useState, useEffect, useRef } from 'react';
import { Backpack, Upload, X, Home } from 'lucide-react';
import { Collapsible } from '../../../shared/Collapsible';
import { getQualityColor } from '../../../shared/qualityUtils';
import { getItemIcon } from '../../../shared/itemIcons';
import { imageDb } from '../../../../storage/imageDb';
import { useSaveStore } from '../../../../stores/saveStore';
import type { InventoryItem } from './types';

interface Props {
  items: Record<string, InventoryItem>;
}

// localStorage key
const ROOM_STORAGE_KEY = (saveId: string) => `roomData_${saveId}`;

export function ItemsSection({ items }: Props) {
  const [selectedItem, setSelectedItem] = useState<{ name: string; data: InventoryItem } | null>(null);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTarget, setUploadTarget] = useState<string | null>(null);
  const currentSaveId = useSaveStore(s => s.currentSaveId);
  const [zoomImage, setZoomImage] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // ===== 加载物品图片 =====
  useEffect(() => {
    if (!currentSaveId) return;
    const loadImages = async () => {
      const urls: Record<string, string> = {};
      for (const [name] of Object.entries(items)) {
        const blobKey = `item-${currentSaveId}-${name}`;
        try {
          const record = await imageDb.getBlob(blobKey);
          if (record?.blob) {
            urls[name] = URL.createObjectURL(record.blob);
          }
        } catch {
          // 没有图片
        }
      }
      setImageUrls(urls);
    };
    loadImages();
  }, [items, currentSaveId]);

  // ===== 上传物品图片 =====
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, itemName: string) => {
    const file = e.target.files?.[0];
    if (!file || !currentSaveId) return;
    const blobKey = `item-${currentSaveId}-${itemName}`;
    try {
      await imageDb.saveBlob(blobKey, file, file.type, itemName);
      const url = URL.createObjectURL(file);
      setImageUrls(prev => ({ ...prev, [itemName]: url }));
    } catch (err) {
      console.error('上传失败:', err);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const triggerUpload = (itemName: string) => {
    setUploadTarget(itemName);
    fileInputRef.current?.click();
  };

  // ===== 把物品放到房间 =====
  const handlePlaceInRoom = (itemName: string) => {
    if (!currentSaveId) {
      setMessage({ text: '没有存档ID，无法放置', type: 'error' });
      setTimeout(() => setMessage(null), 3000);
      return;
    }

    const imageKey = `item-${currentSaveId}-${itemName}`;

    // 加载当前房间数据
    let roomData: { furniture: any[]; backgroundImageKey?: string } = { furniture: [] };
    try {
      const stored = localStorage.getItem(ROOM_STORAGE_KEY(currentSaveId));
      if (stored) {
        roomData = JSON.parse(stored);
      }
    } catch (e) {
      console.warn('加载房间数据失败:', e);
    }

    // 检查是否已经存在同名家具
    const existing = roomData.furniture.find(f => f.name === itemName);
    if (existing) {
      setMessage({ text: `「${itemName}」已经在房间中了`, type: 'error' });
      setTimeout(() => setMessage(null), 3000);
      return;
    }

    // 随机位置（避免重叠）
    const randomX = 20 + Math.random() * 60;
    const randomY = 20 + Math.random() * 60;

    const newFurniture = {
      id: `furn-${Date.now()}`,
      name: itemName,
      imageKey: imageKey,
      x: randomX,
      y: randomY,
      width: 12,
      height: 12,
    };

    roomData.furniture.push(newFurniture);

    try {
      localStorage.setItem(ROOM_STORAGE_KEY(currentSaveId), JSON.stringify(roomData));
      setMessage({ text: `✅ 「${itemName}」已放入房间！`, type: 'success' });
      setTimeout(() => setMessage(null), 3000);
    } catch (e) {
      console.error('保存房间数据失败:', e);
      setMessage({ text: '保存失败，请重试', type: 'error' });
      setTimeout(() => setMessage(null), 3000);
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          if (uploadTarget) {
            handleUpload(e, uploadTarget);
          }
        }}
      />

      <Collapsible icon={<Backpack size={15} />} title="物品栏">
        <div className="inventory-grid grid-fixed-6">
          {Array.from({ length: 48 }).map((_, i) => {
            const entry = Object.entries(items)[i];
            if (entry) {
              const [name, item] = entry;
              if (item == null) return null;
              const qColor = getQualityColor(item?.品质 ?? '普通');
              const IconComp = getItemIcon(item);
              const imageUrl = imageUrls[name];
              const hasImage = !!imageUrl;

              return (
                <div
                  key={name}
                  onClick={() => setSelectedItem({ name, data: item })}
                  style={{
                    aspectRatio: '1',
                    padding: '6px 4px',
                    border: `1px solid ${qColor}40`,
                    borderRadius: 'var(--radius-sm)',
                    background: `linear-gradient(135deg, ${qColor}08, ${qColor}03)`,
                    cursor: 'pointer',
                    transition: 'all 0.12s',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    minWidth: 0,
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = qColor; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = `${qColor}40`; }}
                >
                  {item.数量 > 1 && (
                    <span style={{
                      position: 'absolute', top: '2px', right: '3px',
                      fontSize: '9px', fontWeight: '700', color: qColor,
                      lineHeight: 1,
                    }}>×{item.数量}</span>
                  )}

                  {/* 上传按钮（左上） */}
                  <button
                    onClick={(e) => { e.stopPropagation(); triggerUpload(name); }}
                    style={{
                      position: 'absolute', top: '2px', left: '3px',
                      background: 'rgba(0,0,0,0.5)',
                      border: 'none', borderRadius: '3px',
                      width: '16px', height: '16px',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      cursor: 'pointer', padding: 0,
                      color: '#fff',
                    }}
                    title="上传图片"
                  >
                    <Upload size={10} />
                  </button>

                  {/* 🏠 放入房间按钮（右下） */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePlaceInRoom(name);
                    }}
                    style={{
                      position: 'absolute', bottom: '2px', right: '3px',
                      background: 'rgba(0,0,0,0.5)',
                      border: 'none', borderRadius: '3px',
                      width: '16px', height: '16px',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      cursor: 'pointer', padding: 0,
                      color: '#fff',
                      fontSize: '10px',
                    }}
                    title="放入房间"
                  >
                    <Home size={10} />
                  </button>

                  {hasImage ? (
                    <img
                      src={imageUrl}
                      alt={name}
                      onClick={(e) => { e.stopPropagation(); setZoomImage(imageUrl); }}
                      style={{
                        width: '28px', height: '28px',
                        objectFit: 'contain',
                        borderRadius: '4px',
                        cursor: 'pointer',
                      }}
                    />
                  ) : (
                    <IconComp size={16} color={qColor} />
                  )}

                  <div style={{
                    fontSize: '9px', fontWeight: '500', marginTop: '2px',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    width: '100%', textAlign: 'center',
                  }}>{name}</div>
                </div>
              );
            }
            return (
              <div
                key={`empty-${i}`}
                style={{
                  aspectRatio: '1',
                  border: '1px dashed var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-primary)',
                }}
              />
            );
          })}
        </div>
      </Collapsible>

      {/* 提示消息 */}
      {message && (
        <div style={{
          position: 'fixed',
          bottom: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1300,
          padding: '10px 24px',
          borderRadius: '12px',
          background: message.type === 'success' ? 'var(--success)' : 'var(--danger)',
          color: '#fff',
          fontSize: 'var(--font-size-md)',
          fontWeight: '500',
          boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
        }}>
          {message.text}
        </div>
      )}

      {/* 物品详情弹窗 */}
      {selectedItem && (
        <div
          onClick={() => setSelectedItem(null)}
          style={{
            position: 'fixed', inset: 0, zIndex: 1000,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-lg)',
              maxWidth: '400px', width: '100%',
              padding: '24px',
              boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: 'var(--font-size-lg)', color: getQualityColor(selectedItem.data?.品质 ?? '普通') }}>
                {selectedItem.name}
              </h3>
              <button onClick={() => setSelectedItem(null)} style={{ border: 'none', background: 'var(--bg-tertiary)', borderRadius: '50%', width: '28px', height: '28px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div
                style={{
                  width: '120px', height: '120px',
                  borderRadius: '8px', border: '2px solid var(--border)',
                  overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: 'var(--bg-tertiary)',
                  cursor: 'pointer',
                }}
                onClick={() => {
                  if (imageUrls[selectedItem.name]) {
                    setZoomImage(imageUrls[selectedItem.name]);
                  }
                }}
              >
                {imageUrls[selectedItem.name] ? (
                  <img src={imageUrls[selectedItem.name]} alt={selectedItem.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                ) : (
                  <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>无图片</span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={() => triggerUpload(selectedItem.name)} style={{ background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: '20px', padding: '6px 16px', fontSize: '0.8rem', cursor: 'pointer' }}>
                  <Upload size={14} style={{ display: 'inline', marginRight: '6px' }} /> 上传图片
                </button>
                <button
                  onClick={() => {
                    handlePlaceInRoom(selectedItem.name);
                    setSelectedItem(null);
                  }}
                  style={{
                    background: 'var(--success)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '20px',
                    padding: '6px 16px',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  <Home size={14} style={{ display: 'inline', marginRight: '6px' }} /> 放入房间
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: 'var(--font-size-sm)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-muted)' }}>数量</span><span>{selectedItem.data?.数量 ?? 1}</span></div>
              {selectedItem.data?.类型 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-muted)' }}>类型</span><span>{selectedItem.data.类型}</span></div>}
              {selectedItem.data?.品质 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-muted)' }}>品质</span><span style={{ color: getQualityColor(selectedItem.data.品质) }}>{selectedItem.data.品质}</span></div>}
              {selectedItem.data?.备注 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-muted)' }}>备注</span><span>{selectedItem.data.备注}</span></div>}
            </div>
          </div>
        </div>
      )}

      {zoomImage && (
        <div
          onClick={() => setZoomImage(null)}
          style={{
            position: 'fixed', inset: 0, zIndex: 1100,
            background: 'rgba(0,0,0,0.85)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <img src={zoomImage} alt="物品图片" style={{ maxWidth: '90vw', maxHeight: '90vh', objectFit: 'contain', borderRadius: '8px' }} />
        </div>
      )}
    </>
  );
}