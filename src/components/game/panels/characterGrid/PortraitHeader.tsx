import { useState, useEffect, useRef, useCallback } from 'react';
import { Star, X, ImageIcon, Upload, Save } from 'lucide-react';
import { useDialog } from '../../../shared/Dialog';
import { useCharacterPortrait, buildPortraitPrompt, translatePromptWithLLM } from '../../../../hooks/useCharacterPortrait';
import { imageDb } from '../../../../storage/imageDb';
import { saveNpcTemplate } from '../../../../storage/templateStore';
import { usePortraitStore } from '../../../../stores/portraitStore';
import type { NPCData } from '../../../../schema/variables';
import { categoryStyle, npcDataToCustomNpc } from './types';

export function PortraitHeader({ npc, npcId, onClose, onPortraitChange }: {
  npc: NPCData; npcId: string; onClose: () => void;
  onPortraitChange?: (npcId: string, url: string) => void;
}) {
  const [portraitUrl, setPortraitUrl] = useState<string | null>(null);
  const [portraitStatus, setPortraitStatus] = useState('');
  const [showPortraitZoom, setShowPortraitZoom] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { DialogUI, prompt: dlgPrompt, alert: dlgAlert, loading: dlgLoading, close: dlgClose } = useDialog();
  const { generatePortrait } = useCharacterPortrait();
  const setPortrait = usePortraitStore(s => s.setPortrait);

  const ext = npc as any;
  const cat = categoryStyle(npc.人物分类);

  useEffect(() => {
    const blobKey = ext.portraitBlobKey || `portrait-${npcId}`;
    let cancelled = false;
    (async () => {
      try {
        const record = await imageDb.getBlob(blobKey);
        if (!cancelled && record?.blob) {
          setPortraitUrl(URL.createObjectURL(record.blob));
        }
      } catch { /* no portrait saved yet */ }
    })();
    return () => { cancelled = true; };
  }, [ext.portraitBlobKey, npcId]);

  const handleGeneratePortrait = async () => {
    dlgLoading('提示词翻译中，请稍候…', { title: '生成角色画像' });
    let translatedPrompt: string;
    try {
      translatedPrompt = await translatePromptWithLLM(npc);
    } catch (e) {
      console.warn('[PortraitHeader] LLM 翻译失败，降级为本地翻译:', e);
      translatedPrompt = buildPortraitPrompt(npc);
    }
    dlgClose();
    const editedPrompt = await dlgPrompt('编辑画像提示词（英文 booru 标签）：', {
      defaultValue: translatedPrompt, title: '生成角色画像',
    });
    if (!editedPrompt?.trim()) return;
    const result = await generatePortrait(npc, setPortraitStatus, editedPrompt.trim());
    if (result) {
      const stableKey = `portrait-${npcId}`;
      try {
        const blobData = await imageDb.getBlob(result.blobKey);
        if (blobData?.blob) {
          await imageDb.saveBlob(stableKey, blobData.blob, blobData.mimeType, npc.姓名 || npcId);
        }
      } catch (e) { console.warn('[PortraitHeader] 复制头像到稳定 key 失败:', e); }
      setPortraitUrl(result.url);
      ext.portraitBlobKey = stableKey;
      setPortrait(npcId, result.url);
      onPortraitChange?.(npcId, result.url);
    }
  };

  const handleUploadPortrait = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobKey = `portrait-${npcId}`;
    try {
      await imageDb.saveBlob(blobKey, file, file.type, npc.姓名 || npcId);
      const url = URL.createObjectURL(file);
      setPortraitUrl(url);
      ext.portraitBlobKey = blobKey;
      setPortrait(npcId, url);
      onPortraitChange?.(npcId, url);
    } catch (err) { console.error('上传头像失败:', err); }
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [npcId, ext]);

  const handleSaveTemplate = async () => {
    const name = await dlgPrompt('请输入NPC模板名称：', { defaultValue: npc.姓名 || 'NPC模板', title: '保存NPC模板' });
    if (!name?.trim()) return;
    saveNpcTemplate(name.trim(), npcDataToCustomNpc(npc));
    await dlgAlert(`NPC模板「${name.trim()}」已保存 ✓`);
  };

  // ---- 用这个函数生成备用首字母（当没有图片时） ----
  const getInitial = () => {
    if (!npc.姓名) return '?';
    return npc.姓名.trim()[0] || '?';
  };

  return (
    <>
      <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
        {/* ===== 自定义大头像区域 ===== */}
        <div style={{ position: 'relative', width: '250px', height: '250px', flexShrink: 0 }}>
          <div
            onClick={() => portraitUrl && setShowPortraitZoom(true)}
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '16px',
              overflow: 'hidden',
              border: '2px solid var(--accent)',
              boxShadow: '0 0 0 4px var(--bg-secondary), 0 8px 32px rgba(0,0,0,0.15)',
              background: 'var(--bg-tertiary)',
              cursor: portraitUrl ? 'pointer' : 'default',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '4rem',
              color: 'var(--text-muted)',
              fontWeight: '600',
            }}
          >
            {portraitUrl ? (
              <img
                src={portraitUrl}
                alt={npc.姓名 || '头像'}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: 'center',
                }}
              />
            ) : (
              getInitial()
            )}
          </div>
          {/* 生成按钮（右下） */}
          <button
            onClick={handleGeneratePortrait}
            title={portraitUrl ? '重新生成画像' : '生成画像'}
            style={{
              position: 'absolute',
              bottom: '8px',
              right: '8px',
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              background: 'var(--accent)',
              border: '2px solid var(--bg-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <ImageIcon size={16} color="#fff" />
          </button>
          {/* 上传按钮（右上） */}
          <button
            onClick={() => fileInputRef.current?.click()}
            title="上传自定义头像"
            style={{
              position: 'absolute',
              top: '8px',
              right: '8px',
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              background: 'var(--bg-tertiary)',
              border: '2px solid var(--bg-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <Upload size={16} color="var(--text-secondary)" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadPortrait}
            style={{ display: 'none' }}
          />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: '600', fontSize: 'var(--font-size-lg)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {npc.重要NPC && <Star size={14} fill="var(--warning)" color="var(--warning)" />}
            <span>{npc.姓名 || npcId}</span>
            <span style={{ fontSize: 'var(--font-size-xs)', padding: '2px 8px', borderRadius: '10px', background: cat.bg, color: cat.color, fontWeight: '500' }}>{cat.label}</span>
          </div>
          <div style={{ display: 'flex', gap: '6px', marginTop: '3px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 'var(--font-size-xs)', padding: '1px 7px', borderRadius: '10px', background: 'var(--bg-tertiary)', color: 'var(--text-muted)' }}>{npc.种族 || '未知种族'}</span>
            <span style={{ fontSize: 'var(--font-size-xs)', padding: '1px 7px', borderRadius: '10px', background: 'var(--bg-tertiary)', color: 'var(--text-muted)' }}>{npc.性别}</span>
            <span style={{ fontSize: 'var(--font-size-xs)', padding: '1px 7px', borderRadius: '10px', background: 'var(--bg-tertiary)', color: 'var(--text-muted)' }}>{npc.年龄}岁</span>
          </div>
          {portraitStatus && (
            <div style={{ fontSize: 'var(--font-size-xs)', color: portraitStatus.includes('成功') ? 'var(--success)' : portraitStatus.includes('失败') || portraitStatus.includes('错误') ? 'var(--danger)' : 'var(--accent)', marginTop: '2px' }}>
              {portraitStatus}
            </div>
          )}
        </div>
        <button onClick={handleSaveTemplate} title="保存为NPC模板" style={{
          border: 'none', background: 'var(--bg-tertiary)', width: '28px', height: '28px',
          borderRadius: 'var(--radius-sm)', cursor: 'pointer', color: 'var(--accent)',
          flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Save size={14} />
        </button>
        <button onClick={onClose} style={{
          border: 'none', background: 'var(--bg-tertiary)', width: '28px', height: '28px',
          borderRadius: 'var(--radius-sm)', cursor: 'pointer', color: 'var(--text-muted)',
          flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}><X size={14} /></button>
      </div>

      {showPortraitZoom && portraitUrl && (
        <div onClick={() => setShowPortraitZoom(false)} style={{
          position: 'fixed', inset: 0, zIndex: 1100,
          background: 'rgba(0,0,0,0.8)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        }}>
          <img src={portraitUrl} alt={npc.姓名 || '头像'} style={{
            maxWidth: '90vw', maxHeight: '90vh',
            borderRadius: 'var(--radius-md)', objectFit: 'contain',
          }} />
        </div>
      )}
      {DialogUI}
    </>
  );
}