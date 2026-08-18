import { useState, useRef, useEffect } from 'react';
import { 
  ArrowLeft, 
  Play, 
  Pause, 
  SkipForward, 
  SkipBack, 
  Upload, 
  Music, 
  X, 
  Volume2, 
  VolumeX,
  ListMusic,
  Repeat,
  Shuffle,
} from 'lucide-react';
import { imageDb } from '../../../../../storage/imageDb';
import { useSaveStore } from '../../../../../stores/saveStore';
import { useAudioPlayer } from '../../../../../context/AudioPlayerContext';

interface MusicAppProps {
  onBack: () => void;
}

export function MusicApp({ onBack }: MusicAppProps) {
  const currentSaveId = useSaveStore(s => s.currentSaveId);
  const audio = useAudioPlayer();
  const { error, isLoading, repeatMode, shuffle, toggleRepeat, toggleShuffle } = audio;
  
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingSongId, setEditingSongId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editingArtistId, setEditingArtistId] = useState<string | null>(null);
  const [editArtist, setEditArtist] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ===== 加载歌单 =====
  useEffect(() => {
    if (currentSaveId) {
      audio.loadPlaylist(currentSaveId);
    }
  }, [currentSaveId]);

  // ===== 上传歌曲 =====
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentSaveId) return;
    if (!file.type.startsWith('audio/')) {
      alert('请上传音频文件');
      return;
    }
    setUploading(true);
    try {
      const blobKey = `audio_${currentSaveId}_${Date.now()}`;
      await imageDb.saveBlob(blobKey, file, file.type, file.name);
      const newSong = {
        id: blobKey,
        name: file.name.replace(/\.[^.]+$/, ''),
        artist: '未知歌手',
        duration: 0,
        blobKey: blobKey,
      };
      await audio.addSong(currentSaveId, newSong);
      audio.playSong(newSong, [...audio.playlist, newSong]);
    } catch (err) {
      console.error('上传失败:', err);
      alert('上传失败，请重试');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // ===== 删除歌曲 =====
  const deleteSong = async (id: string) => {
    if (!confirm('确定要删除这首歌曲吗？')) return;
    if (currentSaveId) {
      await audio.deleteSong(currentSaveId, id);
    }
  };

  // ===== 修改歌名 =====
  const renameSong = async () => {
    if (!editName.trim() || !editingSongId || !currentSaveId) return;
    await audio.renameSong(currentSaveId, editingSongId, editName.trim());
    setEditingSongId(null);
  };

  // ===== 修改歌手 =====
  const updateArtist = async () => {
    if (!editArtist.trim() || !editingArtistId || !currentSaveId) return;
    await audio.updateArtist(currentSaveId, editingArtistId, editArtist.trim());
    setEditingArtistId(null);
  };

  // ===== 格式化时间 =====
  const formatTime = (t: number) => {
    if (isNaN(t) || !isFinite(t)) return '0:00';
    const mins = Math.floor(t / 60);
    const secs = Math.floor(t % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // ===== 循环模式图标 =====
  const getRepeatIcon = () => {
    if (repeatMode === 'one') return '1';
    if (repeatMode === 'all') return 'A';
    return 'off';
  };

  // ===== 播放列表渲染 =====
  const renderPlaylist = () => (
    <div style={{
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      maxHeight: '50%',
      background: '#fff',
      borderRadius: '16px 16px 0 0',
      boxShadow: '0 -8px 32px rgba(0,0,0,0.15)',
      zIndex: 20,
      padding: '16px 20px',
      overflow: 'auto',
      animation: 'slideUp 0.25s ease',
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '12px',
      }}>
        <span style={{ fontWeight: '600', fontSize: '16px' }}>
          <ListMusic size={18} style={{ display: 'inline', marginRight: '8px' }} />
          播放列表 ({audio.playlist.length})
        </span>
        <button onClick={() => setShowPlaylist(false)} style={{ border: 'none', background: 'none', cursor: 'pointer' }}>
          <X size={18} />
        </button>
      </div>
      {audio.playlist.map((song) => (
        <div
          key={song.id}
          onClick={() => {
            audio.playSong(song, audio.playlist);
            setShowPlaylist(false);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '8px 0',
            borderBottom: '1px solid #f0f0f0',
            cursor: 'pointer',
            background: audio.currentSong?.id === song.id ? 'rgba(139, 92, 246, 0.1)' : 'transparent',
            borderRadius: '8px',
            paddingLeft: '8px',
          }}
        >
          <Music size={16} color={audio.currentSong?.id === song.id ? '#8b5cf6' : '#999'} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: audio.currentSong?.id === song.id ? '600' : '400', fontSize: '14px' }}>
              {song.name}
            </div>
            <div style={{ fontSize: '11px', color: '#999' }}>{song.artist || '未知歌手'}</div>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setEditingSongId(song.id);
              setEditName(song.name);
            }}
            style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#999', fontSize: '12px' }}
            title="修改歌名"
          >
            ✏️
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setEditingArtistId(song.id);
              setEditArtist(song.artist || '');
            }}
            style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#999', fontSize: '12px' }}
            title="修改歌手"
          >
            🎤
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              deleteSong(song.id);
            }}
            style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#ff6b6b', fontSize: '12px' }}
          >
            🗑️
          </button>
        </div>
      ))}
      {audio.playlist.length === 0 && (
        <div style={{ textAlign: 'center', padding: '20px 0', color: '#999' }}>
          还没有歌曲，点击上传 🎵
        </div>
      )}
    </div>
  );

  // ===== 编辑歌名弹窗 =====
  const renderEditModal = () => {
    if (!editingSongId && !editingArtistId) return null;
    return (
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        zIndex: 30,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}>
        <div style={{
          background: '#fff',
          borderRadius: '16px',
          padding: '24px',
          width: '100%',
          maxWidth: '320px',
        }}>
          <h3 style={{ margin: '0 0 12px 0', fontSize: '18px' }}>
            {editingSongId ? '修改歌名' : '修改歌手'}
          </h3>
          <input
            type="text"
            value={editingSongId ? editName : editArtist}
            onChange={(e) => {
              if (editingSongId) setEditName(e.target.value);
              else setEditArtist(e.target.value);
            }}
            placeholder={editingSongId ? '输入新歌名...' : '输入歌手名...'}
            style={{
              width: '100%',
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid #ddd',
              fontSize: '14px',
              outline: 'none',
            }}
          />
          <div style={{ display: 'flex', gap: '8px', marginTop: '16px', justifyContent: 'flex-end' }}>
            <button
              onClick={() => {
                setEditingSongId(null);
                setEditingArtistId(null);
              }}
              style={{ padding: '6px 16px', borderRadius: '8px', border: '1px solid #ddd', background: 'transparent', cursor: 'pointer' }}
            >
              取消
            </button>
            <button
              onClick={editingSongId ? renameSong : updateArtist}
              style={{ padding: '6px 16px', borderRadius: '8px', border: 'none', background: '#8b5cf6', color: '#fff', cursor: 'pointer' }}
            >
              保存
            </button>
          </div>
        </div>
      </div>
    );
  };

  const currentSong = audio.currentSong;

  return (
    <div style={{
      height: '100%',
      background: 'linear-gradient(135deg, #1a1a2e, #2d2d3d)',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
    }}>
      {/* 顶部栏 */}
      <div style={{
        padding: '12px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexShrink: 0,
        color: '#fff',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <ArrowLeft size={20} onClick={onBack} style={{ cursor: 'pointer' }} />
          <span style={{ fontWeight: '600', fontSize: '17px' }}>🎵 音乐</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            style={{
              border: 'none',
              background: 'rgba(255,255,255,0.1)',
              borderRadius: '8px',
              padding: '4px 12px',
              color: '#fff',
              cursor: 'pointer',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <Upload size={14} />
            {uploading ? '上传中...' : '上传'}
          </button>
          <input ref={fileInputRef} type="file" accept="audio/*" style={{ display: 'none' }} onChange={handleUpload} />
          <button
            onClick={() => setShowPlaylist(!showPlaylist)}
            style={{
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              color: '#fff',
            }}
          >
            <ListMusic size={20} />
          </button>
        </div>
      </div>

      {/* 播放器主体 */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px', color: '#fff' }}>
        {/* 错误信息 */}
        {error && (
          <div style={{ 
            color: '#ff6b6b', 
            marginBottom: '16px', 
            fontSize: '14px', 
            textAlign: 'center',
            background: 'rgba(255,0,0,0.1)',
            padding: '8px 16px',
            borderRadius: '8px',
            maxWidth: '80%',
          }}>
            ⚠️ {error}
          </div>
        )}
        {isLoading && (
          <div style={{ color: 'rgba(255,255,255,0.6)', marginBottom: '12px', fontSize: '14px' }}>
            ⏳ 加载中...
          </div>
        )}

        {/* 封面 */}
        <div style={{
          width: '180px',
          height: '180px',
          borderRadius: '20px',
          background: 'linear-gradient(135deg, #8b5cf6, #06c755)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '60px',
          boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
          marginBottom: '24px',
        }}>
          <Music size={80} />
        </div>

        {/* 歌名 & 歌手 */}
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{ fontSize: '20px', fontWeight: '600' }}>
            {currentSong ? currentSong.name : '未选择歌曲'}
          </div>
          <div 
            style={{ 
              fontSize: '14px', 
              color: 'rgba(255,255,255,0.6)', 
              marginTop: '4px',
              cursor: currentSong ? 'pointer' : 'default',
              display: 'inline-block',
              borderBottom: '1px dashed rgba(255,255,255,0.2)',
            }}
            onClick={() => {
              if (currentSong) {
                setEditingArtistId(currentSong.id);
                setEditArtist(currentSong.artist || '');
              }
            }}
            title="点击修改歌手"
          >
            {currentSong ? (currentSong.artist || '未知歌手') : '—'}
          </div>
        </div>

        {/* 进度条 */}
        <div style={{ width: '100%', maxWidth: '360px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.6)' }}>{formatTime(audio.currentTime)}</span>
          <input
            type="range"
            min="0"
            max={audio.duration || 0}
            value={audio.currentTime}
            onChange={(e) => audio.seek(parseFloat(e.target.value))}
            style={{
              flex: 1,
              accentColor: '#8b5cf6',
              height: '4px',
              borderRadius: '2px',
              background: `linear-gradient(to right, #8b5cf6 ${(audio.currentTime / (audio.duration || 1)) * 100}%, rgba(255,255,255,0.2) 0%)`,
            }}
          />
          <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.6)' }}>{formatTime(audio.duration)}</span>
        </div>

        {/* 控制按钮 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '20px' }}>
          {/* 循环模式 */}
          <button
            onClick={toggleRepeat}
            style={{
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              color: repeatMode !== 'none' ? '#8b5cf6' : 'rgba(255,255,255,0.4)',
              display: 'flex',
              alignItems: 'center',
              gap: '2px',
              fontSize: '12px',
            }}
            title={`循环模式: ${repeatMode === 'none' ? '关闭' : repeatMode === 'one' ? '单曲循环' : '列表循环'}`}
          >
            <Repeat size={20} />
            <span style={{ fontSize: '10px', fontWeight: 'bold' }}>{getRepeatIcon()}</span>
          </button>

          <button onClick={audio.prevSong} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#fff' }}>
            <SkipBack size={28} />
          </button>

          <button
            onClick={audio.togglePlay}
            style={{
              border: 'none',
              background: '#8b5cf6',
              borderRadius: '50%',
              width: '56px',
              height: '56px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: '0 8px 24px rgba(139, 92, 246, 0.4)',
            }}
          >
            {audio.isPlaying ? <Pause size={28} color="#fff" /> : <Play size={28} color="#fff" />}
          </button>

          <button onClick={audio.nextSong} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#fff' }}>
            <SkipForward size={28} />
          </button>

          {/* 随机播放 */}
          <button
            onClick={toggleShuffle}
            style={{
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              color: shuffle ? '#8b5cf6' : 'rgba(255,255,255,0.4)',
            }}
            title={shuffle ? '随机播放已开启' : '随机播放'}
          >
            <Shuffle size={20} />
          </button>
        </div>

        {/* 音量控制 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '20px', width: '80%', maxWidth: '300px' }}>
          <button onClick={audio.toggleMute} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#fff' }}>
            {audio.isMuted || audio.volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={audio.isMuted ? 0 : audio.volume}
            onChange={(e) => audio.setVolume(parseFloat(e.target.value))}
            style={{
              flex: 1,
              accentColor: '#8b5cf6',
              height: '3px',
              borderRadius: '2px',
            }}
          />
        </div>
      </div>

      {/* 播放列表 */}
      {showPlaylist && renderPlaylist()}

      {/* 编辑弹窗 */}
      {renderEditModal()}

      <style>{`
        @keyframes slideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}