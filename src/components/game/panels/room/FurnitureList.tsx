import { useState, useEffect, useRef } from 'react';
import { Upload, Trash2, Plus } from 'lucide-react';
import { imageDb } from '../../../../storage/imageDb';
import type { Furniture } from './types';

interface FurnitureListProps {
  furniture: Furniture[];
  onAddFurniture: (name: string, imageKey: string) => void;
  onRemoveFurniture: (id: string) => void;
  onSelectFurniture: (id: string) => void;
  selectedId?: string | null;
  saveId: string;
}

export function FurnitureList({
  furniture,
  onAddFurniture,
  onRemoveFurniture,
  onSelectFurniture,
  selectedId,
  saveId,
}: FurnitureListProps) {
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newFurnitureName, setNewFurnitureName] = useState('');

  // 加载家具图片
  useEffect(() => {
    const loadImages = async () => {
      const urls: Record<string, string> = {};
      for (const f of furniture) {
        if (f.imageKey) {
          try {
            const record = await imageDb.getBlob(f.imageKey);
            if (record?.blob) {
              urls[f.id] = URL.createObjectURL(record.blob);
            }
          } catch {}
        }
      }
      setImageUrls(urls);
    };
    loadImages();
  }, [furniture]);

  // 上传新家具图片
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !saveId) return;
    const name = newFurnitureName.trim() || `家具${furniture.length + 1}`;
    const blobKey = `furniture-${saveId}-${Date.now()}`;
    try {
      await imageDb.saveBlob(blobKey, file, file.type, name);
      onAddFurniture(name, blobKey);
      setNewFurnitureName('');
    } catch (err) {
      console.error('上传家具失败:', err);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div style={{ marginTop: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <h4 style={{ margin: 0, fontSize: 'var(--font-size-md)' }}>🪑 家具</h4>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="家具名称"
            value={newFurnitureName}
            onChange={(e) => setNewFurnitureName(e.target.value)}
            style={{
              fontSize: 'var(--font-size-sm)',
              padding: '4px 8px',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              background: 'var(--bg-primary)',
              width: '100px',
            }}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              background: 'var(--accent)',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              padding: '4px 12px',
              fontSize: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <Plus size={14} /> 添加
          </button>
        </div>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleUpload}
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', maxHeight: '120px', overflowY: 'auto', padding: '4px 0' }}>
        {furniture.length === 0 ? (
          <span style={{ color: 'var(--text-muted)', fontSize: 'var(--font-size-sm)' }}>暂无家具，上传一个吧</span>
        ) : (
          furniture.map(f => {
            const isSelected = selectedId === f.id;
            const imgUrl = imageUrls[f.id];
            return (
              <div
                key={f.id}
                onClick={() => onSelectFurniture(f.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 8px 4px 4px',
                  background: isSelected ? 'var(--accent-glow)' : 'var(--bg-tertiary)',
                  borderRadius: '8px',
                  border: isSelected ? '2px solid var(--accent)' : '1px solid var(--border)',
                  cursor: 'pointer',
                  transition: 'all 0.12s',
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '4px',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'var(--bg-primary)',
                  }}
                >
                  {imgUrl ? (
                    <img src={imgUrl} alt={f.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  ) : (
                    <span style={{ fontSize: '16px' }}>🪑</span>
                  )}
                </div>
                <span style={{ fontSize: '12px', fontWeight: '500' }}>{f.name}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); onRemoveFurniture(f.id); }}
                  style={{
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    color: 'var(--danger)',
                    padding: '2px',
                    display: 'flex',
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}