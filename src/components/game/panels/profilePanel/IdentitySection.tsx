import { useState, useEffect, useRef } from 'react';
import { User, DollarSign } from 'lucide-react';
import { Collapsible } from '../../../shared/Collapsible';
import { ExcelRow } from '../../../shared/ExcelRow';
import { getDefaultPortraitSource } from '../../../start/PortraitEditor';
import { useSaveStore } from '../../../../stores/saveStore';
import { imageDb } from '../../../../storage/imageDb';
import type { GameState } from './types';

interface Props {
  player: GameState['玩家'];
  hasBusinessModule?: boolean;
}

export function IdentitySection({ player, hasBusinessModule }: Props) {
  const [portraitUrl, setPortraitUrl] = useState<string>('');
  const [showZoom, setShowZoom] = useState(false);
  const currentSaveId = useSaveStore(s => s.currentSaveId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ===== 加载头像 =====
  useEffect(() => {
    let cancelled = false;
    const defaultSrc = getDefaultPortraitSource(player.性别 || '');
    setPortraitUrl(defaultSrc);

    if (currentSaveId) {
      const blobKey = `portrait-player-${currentSaveId}`;
      (async () => {
        try {
          const record = await imageDb.getBlob(blobKey);
          if (!cancelled && record?.blob) {
            const url = URL.createObjectURL(record.blob);
            setPortraitUrl(url);
          }
        } catch {
          // 没有自定义头像，保留默认
        }
      })();
    }

    return () => { cancelled = true; };
  }, [player.性别, currentSaveId]);

  // ===== 上传头像 =====
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentSaveId) return;
    const blobKey = `portrait-player-${currentSaveId}`;
    try {
      await imageDb.saveBlob(blobKey, file, file.type, player.姓名 || '玩家');
      const url = URL.createObjectURL(file);
      setPortraitUrl(url);
    } catch (err) {
      console.error('上传头像失败:', err);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <>
      {/* ===== 头像 ===== */}
      {portraitUrl && (
        <div style={{
          display: 'flex', justifyContent: 'center', padding: '0 0 12px', position: 'relative',
        }}>
          <div
            onClick={() => setShowZoom(true)}
            style={{
              width: '320px', height: '320px', borderRadius: '16px',
              overflow: 'hidden', border: '3px solid var(--accent)',
              boxShadow: '0 0 0 6px var(--bg-secondary), 0 8px 32px rgba(0,0,0,0.15)',
              cursor: 'pointer',
            }}
          >
            <img
              src={portraitUrl}
              alt={player.姓名 || '玩家'}
              style={{
                width: '100%', height: '100%',
                objectFit: 'cover', objectPosition: 'center',
              }}
            />
          </div>
        </div>
      )}

      {/* 上传按钮 */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleUpload}
      />
      <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 16px' }}>
        <button
          onClick={() => fileInputRef.current?.click()}
          style={{
            background: 'var(--accent)',
            color: '#fff',
            border: 'none',
            borderRadius: '24px',
            padding: '8px 24px',
            fontSize: '0.9rem',
            fontWeight: '500',
            cursor: 'pointer',
          }}
        >
          📷 更换头像
        </button>
      </div>

      {/* ===== 基本信息 ===== */}
      <Collapsible icon={<User size={15} />} title="基本信息">
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <ExcelRow label="姓名" value={player.姓名} />
          <ExcelRow label="性别" value={player.性别} />
          <ExcelRow label="种族" value={player.种族 || '未设置'} /> {/* ← 新增 */}
          <ExcelRow label="年龄" value={String(player.年龄)} />
          {player.性格 && <ExcelRow label="性格" value={player.性格} />}
          {player.外貌 && <ExcelRow label="外貌" value={player.外貌} />}
          <ExcelRow label="职业" value={player.身份信息?.职业 ?? ''} />
        </div>
      </Collapsible>

      {/* 货币资源 */}
      {!hasBusinessModule && (
        <Collapsible icon={<DollarSign size={15} />} title="货币资源">
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 'var(--font-size-md)' }}>
            <span style={{ color: 'var(--accent)' }}>{player.货币资源?.主货币?.名称 || '金币'}</span>
            <span style={{ fontWeight: '600' }}>{player.货币资源?.主货币?.数量 ?? 0}</span>
          </div>
        </Collapsible>
      )}

      {/* ===== 点击放大弹窗 ===== */}
      {showZoom && portraitUrl && (
        <div
          onClick={() => setShowZoom(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 1100,
            background: 'rgba(0,0,0,0.85)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <img
            src={portraitUrl}
            alt={player.姓名 || '玩家'}
            style={{
              maxWidth: '90vw',
              maxHeight: '90vh',
              objectFit: 'contain',
              borderRadius: '8px',
            }}
          />
        </div>
      )}
    </>
  );
}