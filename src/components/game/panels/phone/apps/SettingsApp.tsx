import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Upload, Save, Key, Globe, Cpu, Thermometer, Maximize } from 'lucide-react';
import { imageDb } from '../../../../../storage/imageDb';
import { useSaveStore } from '../../../../../stores/saveStore';

interface SettingsAppProps {
  wallpaperKey?: string;
  onWallpaperChange: (key: string) => void;
  onBack: () => void;
}

// ===== API 配置类型 =====
interface APIConfig {
  endpoint: string;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
  proxyUrl?: string;
}

// ===== 加载 API 配置 =====
const loadAPIConfig = (): APIConfig => {
  try {
    const stored = localStorage.getItem('apiSettings');
    if (stored) {
      const config = JSON.parse(stored);
      return {
        endpoint: config.endpoint || 'https://apihub.veletis.com/v1',
        apiKey: config.apiKey || '',
        model: config.model || 'gemini-3.5-flash',
        temperature: config.temperature ?? 1.2,
        maxTokens: config.maxTokens || 60000,
        proxyUrl: config.proxyUrl || '',
      };
    }
  } catch (e) { console.warn('读取 API 设置失败:', e); }
  
  return {
    endpoint: 'https://apihub.veletis.com/v1',
    apiKey: '',
    model: 'gemini-3.5-flash',
    temperature: 1.2,
    maxTokens: 60000,
    proxyUrl: '',
  };
};

// ===== 保存 API 配置 =====
const saveAPIConfig = (config: APIConfig) => {
  try {
    localStorage.setItem('apiSettings', JSON.stringify(config));
    // 触发全局事件，通知其他组件 API 配置已更新
    window.dispatchEvent(new Event('apiSettingsChanged'));
    return true;
  } catch (e) {
    console.error('保存 API 设置失败:', e);
    return false;
  }
};

export function SettingsApp({ wallpaperKey, onWallpaperChange, onBack }: SettingsAppProps) {
  const currentSaveId = useSaveStore(s => s.currentSaveId);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // API 配置状态
  const [config, setConfig] = useState<APIConfig>(loadAPIConfig);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const [wallpaperPreview, setWallpaperPreview] = useState<string | null>(null);

  // 加载壁纸预览
  useEffect(() => {
    if (!wallpaperKey) return;
    imageDb.getBlob(wallpaperKey).then(record => {
      if (record?.blob) {
        setWallpaperPreview(URL.createObjectURL(record.blob));
      }
    }).catch(() => {});
  }, [wallpaperKey]);

  // ===== 更新配置字段 =====
  const updateConfig = (field: keyof APIConfig, value: any) => {
    setConfig(prev => ({ ...prev, [field]: value }));
  };

  // ===== 保存 API 配置 =====
  const handleSaveAPI = () => {
    setSaveStatus('saving');
    const success = saveAPIConfig(config);
    if (success) {
      setSaveStatus('success');
      setTimeout(() => setSaveStatus('idle'), 2000);
    } else {
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 2000);
    }
  };

  // ===== 上传壁纸 =====
  const handleUploadWallpaper = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentSaveId) return;
    const blobKey = `phone-wallpaper-${currentSaveId}`;
    try {
      await imageDb.saveBlob(blobKey, file, file.type, '手机壁纸');
      onWallpaperChange(blobKey);
      const url = URL.createObjectURL(file);
      setWallpaperPreview(url);
    } catch (err) { console.error('上传壁纸失败:', err); }
    e.target.value = '';
  };

  return (
    <div style={{ height: '100%', background: '#f5f5f5', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* 顶部栏 */}
      <div style={{
        padding: '12px 16px',
        background: '#fff',
        borderBottom: '1px solid #eee',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        flexShrink: 0,
      }}>
        <ArrowLeft size={20} onClick={onBack} style={{ cursor: 'pointer' }} />
        <span style={{ fontWeight: '600', fontSize: '17px' }}>⚙️ 设置</span>
      </div>

      {/* 内容 */}
      <div style={{ flex: 1, overflow: 'auto', padding: '16px' }}>
        
        {/* ===== 壁纸设置 ===== */}
        <div style={{ marginBottom: '20px' }}>
          <h4 style={{ fontSize: '14px', color: '#666', marginBottom: '8px' }}>📱 手机壁纸</h4>
          <div
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: '2px dashed #ddd',
              borderRadius: '12px',
              padding: '20px',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '8px',
              color: '#999',
              background: wallpaperPreview ? 'transparent' : '#fafafa',
              minHeight: '120px',
              justifyContent: 'center',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {wallpaperPreview ? (
              <>
                <img src={wallpaperPreview} alt="壁纸预览" style={{ width: '100%', height: '100%', objectFit: 'contain', maxHeight: '150px' }} />
                <span style={{ fontSize: '12px', color: '#06c755', background: 'rgba(255,255,255,0.8)', padding: '2px 12px', borderRadius: '12px' }}>✅ 已设置</span>
              </>
            ) : (
              <>
                <Upload size={28} />
                <span>点击上传壁纸</span>
                <span style={{ fontSize: '11px', color: '#ccc' }}>支持 JPG / PNG</span>
              </>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleUploadWallpaper} style={{ display: 'none' }} />
        </div>

        {/* ===== API 设置 ===== */}
        <div style={{
          background: '#fff',
          borderRadius: '12px',
          padding: '16px',
          boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
        }}>
          <h4 style={{ fontSize: '14px', color: '#666', marginBottom: '12px' }}>🔑 AI 接口设置</h4>
          
          {/* API 端点 */}
          <div style={{ marginBottom: '10px' }}>
            <label style={{ fontSize: '12px', color: '#999', display: 'block', marginBottom: '4px' }}>
              <Globe size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
              API 端点
            </label>
            <input
              type="text"
              value={config.endpoint}
              onChange={(e) => updateConfig('endpoint', e.target.value)}
              placeholder="https://apihub.veletis.com/v1"
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid #ddd',
                fontSize: '13px',
                outline: 'none',
                background: '#fafafa',
              }}
            />
          </div>

          {/* API 密钥 */}
          <div style={{ marginBottom: '10px' }}>
            <label style={{ fontSize: '12px', color: '#999', display: 'block', marginBottom: '4px' }}>
              <Key size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
              API 密钥
            </label>
            <input
              type="password"
              value={config.apiKey}
              onChange={(e) => updateConfig('apiKey', e.target.value)}
              placeholder="输入你的 API 密钥..."
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid #ddd',
                fontSize: '13px',
                outline: 'none',
                background: '#fafafa',
              }}
            />
          </div>

          {/* 模型名称 */}
          <div style={{ marginBottom: '10px' }}>
            <label style={{ fontSize: '12px', color: '#999', display: 'block', marginBottom: '4px' }}>
              <Cpu size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
              模型名称
            </label>
            <input
              type="text"
              value={config.model}
              onChange={(e) => updateConfig('model', e.target.value)}
              placeholder="gemini-3.5-flash"
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid #ddd',
                fontSize: '13px',
                outline: 'none',
                background: '#fafafa',
              }}
            />
          </div>

          {/* 温度 */}
          <div style={{ marginBottom: '10px' }}>
            <label style={{ fontSize: '12px', color: '#999', display: 'block', marginBottom: '4px' }}>
              <Thermometer size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
              随机性 (Temperature): {config.temperature}
            </label>
            <input
              type="range"
              min="0"
              max="2"
              step="0.05"
              value={config.temperature}
              onChange={(e) => updateConfig('temperature', parseFloat(e.target.value))}
              style={{ width: '100%', accentColor: '#06c755' }}
            />
          </div>

          {/* 最大响应 */}
          <div style={{ marginBottom: '12px' }}>
            <label style={{ fontSize: '12px', color: '#999', display: 'block', marginBottom: '4px' }}>
              <Maximize size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
              最大响应 (max_tokens): {config.maxTokens}
            </label>
            <input
              type="range"
              min="1000"
              max="120000"
              step="1000"
              value={config.maxTokens}
              onChange={(e) => updateConfig('maxTokens', parseInt(e.target.value))}
              style={{ width: '100%', accentColor: '#06c755' }}
            />
          </div>

          {/* 保存按钮 */}
          <button
            onClick={handleSaveAPI}
            disabled={saveStatus === 'saving'}
            style={{
              width: '100%',
              padding: '10px',
              borderRadius: '10px',
              border: 'none',
              background: saveStatus === 'success' ? '#06c755' : saveStatus === 'error' ? '#ff4757' : '#06c755',
              color: '#fff',
              fontSize: '14px',
              fontWeight: '500',
              cursor: saveStatus === 'saving' ? 'default' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              transition: 'background 0.3s',
            }}
          >
            <Save size={16} />
            {saveStatus === 'saving' ? '保存中...' : saveStatus === 'success' ? '✅ 已保存' : saveStatus === 'error' ? '❌ 保存失败' : '保存 API 设置'}
          </button>

          {config.apiKey && (
            <div style={{ fontSize: '11px', color: '#06c755', marginTop: '8px', textAlign: 'center' }}>
              ✅ API 已配置，应用将使用此设置
            </div>
          )}
          {!config.apiKey && (
            <div style={{ fontSize: '11px', color: '#ff6b6b', marginTop: '8px', textAlign: 'center' }}>
              ⚠️ 请填写 API 密钥，否则 AI 功能无法使用
            </div>
          )}
        </div>

        {/* ===== 应用状态 ===== */}
        <div style={{
          marginTop: '12px',
          padding: '12px 16px',
          background: '#fff',
          borderRadius: '12px',
          boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
          fontSize: '12px',
          color: '#999',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
            <span>Line 聊天</span>
            <span style={{ color: config.apiKey ? '#06c755' : '#ff6b6b' }}>{config.apiKey ? '✅ 可用' : '⛔ 需配置'}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
            <span>朋友圈</span>
            <span style={{ color: config.apiKey ? '#06c755' : '#ff6b6b' }}>{config.apiKey ? '✅ 可用' : '⛔ 需配置'}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
            <span>商城 / 外卖 / 新闻</span>
            <span style={{ color: config.apiKey ? '#06c755' : '#ff6b6b' }}>{config.apiKey ? '✅ 可用' : '⛔ 需配置'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}