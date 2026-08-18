import { useState, useEffect, useRef } from 'react';
import { Upload, X } from 'lucide-react';
import { imageDb } from '../../../../storage/imageDb';
import { useSaveStore } from '../../../../stores/saveStore';

interface ItemImageUploaderProps {
  itemName: string;
  /** 图片尺寸，默认 60x60 */
  size?: number;
}

export function ItemImageUploader({ itemName, size = 60 }: ItemImageUploaderProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentSaveId = useSaveStore(s => s.currentSaveId);

  // 加载图片
  useEffect(() => {
    if (!currentSaveId || !itemName) return;
    const blobKey = `item-img-${currentSaveId}-${itemName}`;
    imageDb.getBlob(blobKey).then(record => {
      if (record?.blob) {
        setImageUrl(URL.createObjectURL(record.blob));
      }
    }).catch(() => {});
  }, [currentSaveId, itemName]);

  // 上传图片
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentSaveId) return;
    const blobKey = `item-img-${currentSaveId}-${itemName}`;
    try {
      await imageDb.saveBlob(blobKey, file, file.type, itemName);
      setImageUrl(URL.createObjectURL(file));
    } catch (err) {
      console.error('上传失败:', err);
    }
    e.target.value = '';
  };

  const handleRemove = async () => {
    if (!currentSaveId || !itemName) return;
    const blobKey = `item-img-${currentSaveId}-${itemName}`;
    try {
      await imageDb.deleteBlob(blobKey);
      setImageUrl(null);
    } catch (err) {
      console.error('删除失败:', err);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
      <div
        style={{
          width: size, height: size,
          borderRadius: '6px',
          border: '1px solid var(--border)',
          overflow: 'hidden',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'var(--bg-tertiary)',
          position: 'relative',
        }}
      >
        {imageUrl ? (
          <>
            <img src={imageUrl} alt={itemName} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            <button
              onClick={handleRemove}
              style={{
                position: 'absolute', top: '2px', right: '2px',
                background: 'rgba(0,0,0,0.6)',
                border: 'none', borderRadius: '50%',
                width: '18px', height: '18px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: '#fff', padding: 0,
              }}
            >
              <X size={12} />
            </button>
          </>
        ) : (
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              background: 'none', border: 'none',
              cursor: 'pointer', color: 'var(--text-muted)',
              display: 'flex', flexDirection: 'column', alignItems: 'center',
            }}
          >
            <Upload size={16} />
            <span style={{ fontSize: '8px' }}>上传</span>
          </button>
        )}
      </div>
      <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleUpload} />
    </div>
  );
}