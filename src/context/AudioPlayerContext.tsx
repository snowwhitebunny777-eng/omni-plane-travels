import { createContext, useContext, useRef, useState, useEffect, ReactNode } from 'react';
import { imageDb } from '../storage/imageDb';

interface Song {
  id: string;
  name: string;
  artist?: string;
  duration?: number;
  blobKey: string;
  coverKey?: string;
}

type RepeatMode = 'none' | 'one' | 'all';

interface AudioPlayerContextType {
  currentSong: Song | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playlist: Song[];
  repeatMode: RepeatMode;
  shuffle: boolean;
  error: string | null;
  isLoading: boolean;
  playSong: (song: Song, playlist: Song[]) => void;
  togglePlay: () => void;
  nextSong: () => void;
  prevSong: () => void;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleRepeat: () => void;
  toggleShuffle: () => void;
  loadPlaylist: (saveId: string) => Promise<void>;
  savePlaylist: (saveId: string, songs: Song[]) => Promise<void>;
  addSong: (saveId: string, song: Song) => Promise<void>;
  deleteSong: (saveId: string, songId: string) => Promise<void>;
  renameSong: (saveId: string, songId: string, newName: string) => Promise<void>;
  updateArtist: (saveId: string, songId: string, newArtist: string) => Promise<void>;
}

const AudioPlayerContext = createContext<AudioPlayerContextType | null>(null);

export function AudioPlayerProvider({ children }: { children: ReactNode }) {
  const [playlist, setPlaylist] = useState<Song[]>([]);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [currentSaveId, setCurrentSaveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('none');
  const [shuffle, setShuffle] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const shufflePlaylistRef = useRef<Song[]>([]);
  const shuffleIndexRef = useRef(0);

  // ===== 使用 ref 存储最新状态，供事件处理函数使用 =====
  const latestPlaylist = useRef<Song[]>([]);
  const latestCurrentSong = useRef<Song | null>(null);
  const latestRepeatMode = useRef<RepeatMode>('none');
  const latestShuffle = useRef(false);

  useEffect(() => { latestPlaylist.current = playlist; }, [playlist]);
  useEffect(() => { latestCurrentSong.current = currentSong; }, [currentSong]);
  useEffect(() => { latestRepeatMode.current = repeatMode; }, [repeatMode]);
  useEffect(() => { latestShuffle.current = shuffle; }, [shuffle]);

  // ===== 处理播放结束（使用 refs 获取最新状态） =====
  const handleEnded = () => {
    const pl = latestPlaylist.current;
    const cur = latestCurrentSong.current;
    const mode = latestRepeatMode.current;
    const isShuffle = latestShuffle.current;

    console.log('🎵 播放结束，repeatMode:', mode, 'shuffle:', isShuffle, 'playlist:', pl.length);
    if (pl.length === 0) {
      setIsPlaying(false);
      return;
    }

    // 单曲循环
    if (mode === 'one') {
      if (audioRef.current && cur) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      return;
    }

    // 随机播放
    if (isShuffle) {
      if (shufflePlaylistRef.current.length === 0) {
        shufflePlaylistRef.current = [...pl];
        shuffleIndexRef.current = 0;
      }
      const idx = shufflePlaylistRef.current.findIndex(s => s.id === cur?.id);
      if (idx >= 0 && idx < shufflePlaylistRef.current.length - 1) {
        const nextIdx = idx + 1;
        shuffleIndexRef.current = nextIdx;
        playSong(shufflePlaylistRef.current[nextIdx], pl);
      } else {
        // 重新洗牌，避免连续重复
        const remaining = shufflePlaylistRef.current.slice(1);
        for (let i = remaining.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
        }
        shufflePlaylistRef.current = [shufflePlaylistRef.current[0], ...remaining];
        shuffleIndexRef.current = 0;
        playSong(shufflePlaylistRef.current[1] || shufflePlaylistRef.current[0], pl);
      }
      return;
    }

    // 顺序播放
    const idx = pl.findIndex(s => s.id === cur?.id);
    if (idx === -1) {
      playSong(pl[0], pl);
      return;
    }
    let nextIdx = idx + 1;
    if (mode === 'none' && nextIdx >= pl.length) {
      setIsPlaying(false);
      return;
    }
    if (nextIdx >= pl.length) {
      nextIdx = 0; // all 模式循环
    }
    playSong(pl[nextIdx], pl);
  };

  // ===== 音频元素初始化 =====
  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onDurationChange = () => setDuration(audio.duration);
    const onEnded = handleEnded; // 使用 refs 的版本
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onError = (e: Event) => {
      console.error('音频错误:', e);
      setError('播放失败，文件可能损坏或格式不支持');
      setIsPlaying(false);
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      audio.src = '';
    };
  }, []);

  // ===== 其他函数（不变） =====
  const loadPlaylist = async (saveId: string) => {
    setCurrentSaveId(saveId);
    try {
      const stored = localStorage.getItem(`music_playlist_${saveId}`);
      if (stored) {
        const songs = JSON.parse(stored);
        setPlaylist(songs);
        if (songs.length > 0 && !currentSong) {
          setCurrentSong(songs[0]);
        }
      }
    } catch (e) {
      console.warn('加载歌单失败:', e);
    }
  };

  const savePlaylist = async (saveId: string, songs: Song[]) => {
    setPlaylist(songs);
    try {
      localStorage.setItem(`music_playlist_${saveId}`, JSON.stringify(songs));
    } catch (e) {
      console.error('保存歌单失败:', e);
    }
  };

  const addSong = async (saveId: string, song: Song) => {
    const newPlaylist = [...playlist, song];
    await savePlaylist(saveId, newPlaylist);
    if (!currentSong) {
      setCurrentSong(song);
    }
    setError(null);
  };

  const deleteSong = async (saveId: string, songId: string) => {
    const newPlaylist = playlist.filter(s => s.id !== songId);
    await savePlaylist(saveId, newPlaylist);
    if (currentSong?.id === songId) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      setCurrentSong(newPlaylist.length > 0 ? newPlaylist[0] : null);
      setIsPlaying(false);
    }
  };

  const renameSong = async (saveId: string, songId: string, newName: string) => {
    const newPlaylist = playlist.map(s =>
      s.id === songId ? { ...s, name: newName } : s
    );
    await savePlaylist(saveId, newPlaylist);
    if (currentSong?.id === songId) {
      setCurrentSong({ ...currentSong, name: newName });
    }
  };

  const updateArtist = async (saveId: string, songId: string, newArtist: string) => {
    const newPlaylist = playlist.map(s =>
      s.id === songId ? { ...s, artist: newArtist } : s
    );
    await savePlaylist(saveId, newPlaylist);
    if (currentSong?.id === songId) {
      setCurrentSong({ ...currentSong, artist: newArtist });
    }
  };

  const playSong = (song: Song, songList: Song[]) => {
    if (!audioRef.current) {
      setError('音频引擎未初始化');
      return;
    }
    setError(null);
    setIsLoading(true);
    if (songList.length > 0 && songList !== playlist) {
      setPlaylist(songList);
    }
    setCurrentSong(song);

    const loadAudio = async () => {
      try {
        const record = await imageDb.getBlob(song.blobKey);
        if (record?.blob) {
          const url = URL.createObjectURL(record.blob);
          audioRef.current!.src = url;
          audioRef.current!.load();
          await audioRef.current!.play();
          setIsPlaying(true);
          setError(null);
        } else {
          setError('音频数据不存在，请重新上传');
        }
      } catch (err: any) {
        console.error('加载音频失败:', err);
        setError(`播放失败: ${err.message || '未知错误'}`);
        setIsPlaying(false);
      } finally {
        setIsLoading(false);
      }
    };
    loadAudio();
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (!currentSong && playlist.length > 0) {
      if (shuffle) {
        shufflePlaylistRef.current = [...playlist];
        shuffleIndexRef.current = 0;
        playSong(shufflePlaylistRef.current[0], playlist);
      } else {
        playSong(playlist[0], playlist);
      }
      return;
    }
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch((err) => {
        console.error('播放失败:', err);
        setError('播放失败，请重试');
      });
    }
  };

  const nextSong = () => {
    if (playlist.length === 0) return;
    if (shuffle) {
      if (shufflePlaylistRef.current.length === 0 || shufflePlaylistRef.current.length !== playlist.length) {
        shufflePlaylistRef.current = [...playlist];
        shuffleIndexRef.current = 0;
      }
      const idx = shufflePlaylistRef.current.findIndex(s => s.id === currentSong?.id);
      if (idx >= 0 && idx < shufflePlaylistRef.current.length - 1) {
        const nextIdx = idx + 1;
        shuffleIndexRef.current = nextIdx;
        playSong(shufflePlaylistRef.current[nextIdx], playlist);
      } else {
        const remaining = shufflePlaylistRef.current.slice(1);
        for (let i = remaining.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
        }
        shufflePlaylistRef.current = [shufflePlaylistRef.current[0], ...remaining];
        shuffleIndexRef.current = 0;
        playSong(shufflePlaylistRef.current[1] || shufflePlaylistRef.current[0], playlist);
      }
      return;
    }
    const idx = playlist.findIndex(s => s.id === currentSong?.id);
    const nextIdx = (idx + 1) % playlist.length;
    playSong(playlist[nextIdx], playlist);
  };

  const prevSong = () => {
    if (playlist.length === 0 || !currentSong) return;
    if (shuffle) {
      if (shufflePlaylistRef.current.length === 0) {
        shufflePlaylistRef.current = [...playlist];
        shuffleIndexRef.current = 0;
      }
      const idx = shufflePlaylistRef.current.findIndex(s => s.id === currentSong.id);
      if (idx > 0) {
        shuffleIndexRef.current = idx - 1;
        playSong(shufflePlaylistRef.current[idx - 1], playlist);
      } else {
        shuffleIndexRef.current = 0;
        playSong(shufflePlaylistRef.current[0], playlist);
      }
      return;
    }
    const idx = playlist.findIndex(s => s.id === currentSong.id);
    const prevIdx = (idx - 1 + playlist.length) % playlist.length;
    playSong(playlist[prevIdx], playlist);
  };

  const seek = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const setVolume = (vol: number) => {
    setVolumeState(vol);
    if (audioRef.current) {
      audioRef.current.volume = vol;
    }
    if (vol === 0) {
      setIsMuted(true);
    } else {
      setIsMuted(false);
    }
  };

  const toggleMute = () => {
    if (audioRef.current) {
      if (isMuted) {
        audioRef.current.volume = volume || 0.8;
        setIsMuted(false);
      } else {
        audioRef.current.volume = 0;
        setIsMuted(true);
      }
    }
  };

  const toggleRepeat = () => {
    if (repeatMode === 'none') setRepeatMode('one');
    else if (repeatMode === 'one') setRepeatMode('all');
    else setRepeatMode('none');
  };

  const toggleShuffle = () => {
    setShuffle(!shuffle);
    if (!shuffle) {
      shufflePlaylistRef.current = [...playlist];
      const idx = shufflePlaylistRef.current.findIndex(s => s.id === currentSong?.id);
      if (idx > 0) {
        [shufflePlaylistRef.current[0], shufflePlaylistRef.current[idx]] = [shufflePlaylistRef.current[idx], shufflePlaylistRef.current[0]];
      }
      shuffleIndexRef.current = 0;
    }
  };

  return (
    <AudioPlayerContext.Provider
      value={{
        currentSong,
        isPlaying,
        currentTime,
        duration,
        volume,
        isMuted,
        playlist,
        repeatMode,
        shuffle,
        error,
        isLoading,
        playSong,
        togglePlay,
        nextSong,
        prevSong,
        seek,
        setVolume,
        toggleMute,
        toggleRepeat,
        toggleShuffle,
        loadPlaylist,
        savePlaylist,
        addSong,
        deleteSong,
        renameSong,
        updateArtist,
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer() {
  const context = useContext(AudioPlayerContext);
  if (!context) {
    throw new Error('useAudioPlayer must be used within AudioPlayerProvider');
  }
  return context;
}