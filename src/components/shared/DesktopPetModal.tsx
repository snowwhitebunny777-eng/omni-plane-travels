import { useState, useEffect, useRef } from 'react';
import { X, Upload, Send, Loader2, Sparkles, RefreshCw, User, Moon } from 'lucide-react';
import { imageDb } from '../../storage/imageDb';
import { useSaveStore } from '../../stores/saveStore';

// ===== 类型 =====
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

interface DesktopPetModalProps {
  onClose: () => void;
}

// ===== API 配置 =====
const getAPIConfig = () => {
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
      };
    }
  } catch (e) { console.warn('读取 API 设置失败:', e); }
  return {
    endpoint: 'https://apihub.veletis.com/v1',
    apiKey: '',
    model: 'gemini-3.5-flash',
    temperature: 1.2,
    maxTokens: 60000,
  };
};

// ===== 塔罗牌占卜 =====
function TarotReader() {
  const ALL_TAROT_CARDS = [
    { id: 'fool', name: '愚者', meaning: '新的开始、冒险、天真', reversed: '鲁莽、轻率、盲目' },
    { id: 'magician', name: '魔术师', meaning: '创造力、技能、自信', reversed: '操纵、欺骗、平庸' },
    { id: 'high_priestess', name: '女祭司', meaning: '直觉、智慧、内在声音', reversed: '压抑直觉、忽视内在' },
    { id: 'empress', name: '女皇', meaning: '丰饶、母性、自然', reversed: '依赖、缺乏创造力' },
    { id: 'emperor', name: '皇帝', meaning: '权威、稳定、秩序', reversed: '暴政、僵化、控制' },
    { id: 'hierophant', name: '教皇', meaning: '传统、信仰、指引', reversed: '叛逆、非传统' },
    { id: 'lovers', name: '恋人', meaning: '爱情、和谐、选择', reversed: '冲突、失衡、错误选择' },
    { id: 'chariot', name: '战车', meaning: '胜利、意志力、决心', reversed: '失控、失败、缺乏方向' },
    { id: 'strength', name: '力量', meaning: '勇气、耐心、内在力量', reversed: '软弱、自我怀疑' },
    { id: 'hermit', name: '隐者', meaning: '内省、智慧、孤独', reversed: '孤立、逃避' },
    { id: 'wheel', name: '命运之轮', meaning: '变化、循环、命运', reversed: '停滞、拒绝改变' },
    { id: 'justice', name: '正义', meaning: '公平、真相、因果', reversed: '不公、不诚实' },
    { id: 'hanged_man', name: '倒吊人', meaning: '牺牲、等待、新视角', reversed: '拒绝牺牲、拖延' },
    { id: 'death', name: '死神', meaning: '结束、转变、新生', reversed: '抗拒改变、停滞' },
    { id: 'temperance', name: '节制', meaning: '平衡、耐心、调和', reversed: '失衡、急躁' },
    { id: 'devil', name: '恶魔', meaning: '束缚、物质主义、诱惑', reversed: '解脱、自由' },
    { id: 'tower', name: '高塔', meaning: '突变、毁灭、觉醒', reversed: '避免灾难、抗拒改变' },
    { id: 'star', name: '星星', meaning: '希望、灵感、宁静', reversed: '绝望、失去方向' },
    { id: 'moon', name: '月亮', meaning: '潜意识、梦境、迷惑', reversed: '清晰、真相' },
    { id: 'sun', name: '太阳', meaning: '成功、快乐、活力', reversed: '失败、悲观' },
    { id: 'judgement', name: '审判', meaning: '觉醒、重生、赦免', reversed: '自我怀疑、拒绝觉醒' },
    { id: 'world', name: '世界', meaning: '完成、圆满、成就', reversed: '未完成、阻碍' },
    { id: 'ace_wands', name: '权杖王牌', meaning: '行动、创造、激情', reversed: '延迟、缺乏动力' },
    { id: 'two_wands', name: '权杖二', meaning: '计划、决策、远见', reversed: '犹豫、恐惧未知' },
    { id: 'three_wands', name: '权杖三', meaning: '探索、扩张、合作', reversed: '狭隘、缺乏远见' },
    { id: 'four_wands', name: '权杖四', meaning: '庆祝、和谐、回归', reversed: '动荡、不稳定' },
    { id: 'five_wands', name: '权杖五', meaning: '冲突、竞争、挑战', reversed: '妥协、和平' },
    { id: 'six_wands', name: '权杖六', meaning: '胜利、认可、骄傲', reversed: '失败、傲慢' },
    { id: 'seven_wands', name: '权杖七', meaning: '坚守、勇气、防御', reversed: '放弃、被击败' },
    { id: 'eight_wands', name: '权杖八', meaning: '快速行动、消息、旅行', reversed: '延误、停滞' },
    { id: 'nine_wands', name: '权杖九', meaning: '坚韧、警惕、坚持', reversed: '偏执、疲惫' },
    { id: 'ten_wands', name: '权杖十', meaning: '负担、责任、压力', reversed: '崩溃、放手' },
    { id: 'page_wands', name: '权杖侍从', meaning: '热情、探索、新想法', reversed: '冲动、缺乏方向' },
    { id: 'knight_wands', name: '权杖骑士', meaning: '冒险、行动力、冲动', reversed: '鲁莽、急躁' },
    { id: 'queen_wands', name: '权杖女王', meaning: '自信、热情、领导力', reversed: '专横、嫉妒' },
    { id: 'king_wands', name: '权杖国王', meaning: '远见、领导、创业精神', reversed: '专横、冲动' },
    { id: 'ace_cups', name: '圣杯王牌', meaning: '爱、情感、直觉', reversed: '情感压抑、创造力阻塞' },
    { id: 'two_cups', name: '圣杯二', meaning: '连接、吸引、合作', reversed: '不平衡、分离' },
    { id: 'three_cups', name: '圣杯三', meaning: '庆祝、友谊、喜悦', reversed: '过度放纵、八卦' },
    { id: 'four_cups', name: '圣杯四', meaning: '冷漠、沉思、机会', reversed: '觉醒、接受' },
    { id: 'five_cups', name: '圣杯五', meaning: '失落、悲伤、后悔', reversed: '接受、向前看' },
    { id: 'six_cups', name: '圣杯六', meaning: '怀旧、童年、纯真', reversed: '沉溺过去、不成熟' },
    { id: 'seven_cups', name: '圣杯七', meaning: '幻想、选择、幻觉', reversed: '清醒、现实' },
    { id: 'eight_cups', name: '圣杯八', meaning: '放手、寻找、勇气', reversed: '停滞、恐惧改变' },
    { id: 'nine_cups', name: '圣杯九', meaning: '满足、快乐、愿望成真', reversed: '贪婪、自满' },
    { id: 'ten_cups', name: '圣杯十', meaning: '幸福、和谐、家庭', reversed: '破碎、不和谐' },
    { id: 'page_cups', name: '圣杯侍从', meaning: '温柔、敏感、新情感', reversed: '逃避、情绪化' },
    { id: 'knight_cups', name: '圣杯骑士', meaning: '浪漫、梦想、理想主义', reversed: '逃避现实、失望' },
    { id: 'queen_cups', name: '圣杯女王', meaning: '同理心、直觉、关爱', reversed: '情绪操控、依赖' },
    { id: 'king_cups', name: '圣杯国王', meaning: '情感稳定、包容、智慧', reversed: '压抑情感、冷漠' },
    { id: 'ace_swords', name: '宝剑王牌', meaning: '清晰、突破、真相', reversed: '混乱、欺骗' },
    { id: 'two_swords', name: '宝剑二', meaning: '僵局、回避、选择', reversed: '释放、开放' },
    { id: 'three_swords', name: '宝剑三', meaning: '心碎、悲伤、分离', reversed: '愈合、宽恕' },
    { id: 'four_swords', name: '宝剑四', meaning: '休息、恢复、静思', reversed: '失眠、过度活跃' },
    { id: 'five_swords', name: '宝剑五', meaning: '冲突、失败、投降', reversed: '和解、学习' },
    { id: 'six_swords', name: '宝剑六', meaning: '过渡、治愈、前行', reversed: '停滞、逃避' },
    { id: 'seven_swords', name: '宝剑七', meaning: '策略、欺骗、逃离', reversed: '诚实、面对' },
    { id: 'eight_swords', name: '宝剑八', meaning: '限制、无助、自我束缚', reversed: '释放、自由' },
    { id: 'nine_swords', name: '宝剑九', meaning: '焦虑、绝望、噩梦', reversed: '希望、放下' },
    { id: 'ten_swords', name: '宝剑十', meaning: '结束、死亡、重生', reversed: '新生、新的开始' },
    { id: 'page_swords', name: '宝剑侍从', meaning: '好奇、警觉、新想法', reversed: '肤浅、轻率' },
    { id: 'knight_swords', name: '宝剑骑士', meaning: '果断、行动、突破', reversed: '鲁莽、冲动' },
    { id: 'queen_swords', name: '宝剑女王', meaning: '智慧、独立、敏锐', reversed: '冷酷、挑剔' },
    { id: 'king_swords', name: '宝剑国王', meaning: '权威、逻辑、公正', reversed: '暴政、不公平' },
    { id: 'ace_pentacles', name: '星币王牌', meaning: '财富、机会、实现', reversed: '错失机会、财务不稳定' },
    { id: 'two_pentacles', name: '星币二', meaning: '平衡、适应、多任务', reversed: '失衡、压力' },
    { id: 'three_pentacles', name: '星币三', meaning: '合作、技能、建设', reversed: '缺乏合作、低质量' },
    { id: 'four_pentacles', name: '星币四', meaning: '稳定、控制、守财', reversed: '贪婪、不安全感' },
    { id: 'five_pentacles', name: '星币五', meaning: '贫困、孤立、困境', reversed: '复苏、走出困境' },
    { id: 'six_pentacles', name: '星币六', meaning: '慷慨、给予、接受', reversed: '不平衡、吝啬' },
    { id: 'seven_pentacles', name: '星币七', meaning: '耐心、成长、投资', reversed: '急躁、缺乏回报' },
    { id: 'eight_pentacles', name: '星币八', meaning: '勤奋、技能、专注', reversed: '平庸、缺乏进步' },
    { id: 'nine_pentacles', name: '星币九', meaning: '独立、奢华、自我满足', reversed: '依赖、财务问题' },
    { id: 'ten_pentacles', name: '星币十', meaning: '财富、传承、家庭', reversed: '财务困境、家族纷争' },
    { id: 'page_pentacles', name: '星币侍从', meaning: '学习、机会、专注', reversed: '分心、错失机会' },
    { id: 'knight_pentacles', name: '星币骑士', meaning: '责任感、勤奋、耐心', reversed: '懒惰、缺乏方向' },
    { id: 'queen_pentacles', name: '星币女王', meaning: '务实、资源、滋养', reversed: '物质主义、囤积' },
    { id: 'king_pentacles', name: '星币国王', meaning: '财富、稳定、成功', reversed: '贪婪、财务不稳定' },
  ];

  const [deck, setDeck] = useState(ALL_TAROT_CARDS);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [revealed, setRevealed] = useState<boolean[]>(new Array(78).fill(false));
  const [showResult, setShowResult] = useState(false);
  const [interpretation, setInterpretation] = useState('');
  const [loadingInterpretation, setLoadingInterpretation] = useState(false);
  const [question, setQuestion] = useState('');
  const [isShuffling, setIsShuffling] = useState(false);

  const shuffleDeck = () => {
    setIsShuffling(true);
    const newDeck = [...ALL_TAROT_CARDS];
    for (let i = newDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
    }
    setTimeout(() => {
      setDeck(newDeck);
      setSelectedIndices([]);
      setRevealed(new Array(78).fill(false));
      setShowResult(false);
      setInterpretation('');
      setIsShuffling(false);
    }, 600);
  };

  const toggleSelect = (index: number) => {
    if (isShuffling || showResult) return;
    setSelectedIndices(prev => {
      if (prev.includes(index)) return prev.filter(i => i !== index);
      if (prev.length >= 3) return prev;
      return [...prev, index];
    });
  };

  const revealCards = () => {
    if (selectedIndices.length !== 3) return;
    const newRevealed = [...revealed];
    selectedIndices.forEach(i => { newRevealed[i] = true; });
    setRevealed(newRevealed);
    setShowResult(true);
  };

  const getAIInterpretation = async () => {
    if (selectedIndices.length !== 3) return;
    setLoadingInterpretation(true);
    const config = getAPIConfig();
    if (!config.apiKey) {
      setInterpretation('请先在设置中配置 API 密钥');
      setLoadingInterpretation(false);
      return;
    }

    const cards = selectedIndices.map(i => deck[i]);
    const cardInfo = cards.map((c, idx) => {
      const pos = ['过去', '现在', '未来'][idx];
      return `${pos}：${c.name}`;
    }).join('\n');

    const prompt = `你是一位塔罗牌占卜师。用户抽了三张牌：\n${cardInfo}\n问题：${question || '一般运势'}\n请给出完整解读（每张牌含义、组合启示、建议、一句鼓励的话），用温暖平易的语气。`;

    try {
      const response = await fetch(`${config.endpoint}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          messages: [{ role: 'user', content: prompt }],
          temperature: config.temperature,
          max_tokens: config.maxTokens,
          stream: false,
        }),
      });
      if (!response.ok) throw new Error('API 请求失败');
      const data = await response.json();
      setInterpretation(data.choices?.[0]?.message?.content || '解读生成失败');
    } catch (err) {
      setInterpretation('AI 解读暂时不可用，请稍后重试。');
    } finally {
      setLoadingInterpretation(false);
    }
  };

  const resetReading = () => {
    setSelectedIndices([]);
    setRevealed(new Array(78).fill(false));
    setShowResult(false);
    setInterpretation('');
    shuffleDeck();
  };

  // 牌扇定位：让扇形在容器中展开，容器高度已设为足够大
  const getCardStyle = (index: number, total: number) => {
    const angle = -55 + (index / (total - 1)) * 110;
    const radius = 200;
    const rad = (angle * Math.PI) / 180;
    const x = Math.sin(rad) * radius;
    const y = -Math.cos(rad) * radius + 80;
    return {
      transform: `translate(${x}px, ${y}px) rotate(${angle}deg)`,
      zIndex: index,
    };
  };

  const isSelected = (index: number) => selectedIndices.includes(index);
  const isRevealed = (index: number) => revealed[index];
  const selectedCount = selectedIndices.length;

  return (
    <div style={{
      background: 'linear-gradient(145deg, #0d0a1a, #1a1428)',
      borderRadius: '16px',
      padding: '20px 20px 16px',
      marginTop: '4px',
      border: '1px solid rgba(139, 92, 246, 0.15)',
      position: 'relative',
      overflow: 'hidden',
      boxShadow: '0 0 60px rgba(139, 92, 246, 0.03), inset 0 0 60px rgba(139, 92, 246, 0.02)',
      display: 'flex',
      flexDirection: 'column',
      flex: 1,
    }}>
      {/* 星光背景 */}
      <div style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        opacity: 0.25,
      }}>
        {[...Array(25)].map((_, i) => (
          <div key={i} style={{
            position: 'absolute',
            width: '2px',
            height: '2px',
            background: '#c4a0ff',
            borderRadius: '50%',
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            animation: `twinkle ${2 + Math.random() * 3}s ease-in-out infinite`,
            animationDelay: `${Math.random() * 3}s`,
          }} />
        ))}
        <style>{`
          @keyframes twinkle {
            0%, 100% { opacity: 0.2; transform: scale(1); }
            50% { opacity: 1; transform: scale(1.6); }
          }
        `}</style>
      </div>

      {/* 标题 */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '12px',
        position: 'relative',
        zIndex: 2,
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Moon size={16} color="#c4a0ff" />
          <span style={{
            fontSize: '15px',
            fontWeight: '500',
            color: '#e8d5ff',
            letterSpacing: '2px',
            textShadow: '0 0 20px rgba(139, 92, 246, 0.2)',
          }}>
            塔罗占卜
          </span>
          <span style={{
            fontSize: '11px',
            color: 'rgba(196, 160, 255, 0.4)',
            fontWeight: '300',
          }}>
            {selectedCount}/3
          </span>
        </div>
        <button
          onClick={shuffleDeck}
          disabled={isShuffling}
          style={{
            border: '1px solid rgba(139, 92, 246, 0.15)',
            background: 'rgba(139, 92, 246, 0.05)',
            borderRadius: '16px',
            padding: '3px 14px',
            fontSize: '11px',
            cursor: isShuffling ? 'default' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            color: 'rgba(196, 160, 255, 0.5)',
            transition: 'all 0.3s',
          }}
          onMouseEnter={(e) => {
            if (!isShuffling) {
              e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.3)';
              e.currentTarget.style.background = 'rgba(139, 92, 246, 0.1)';
              e.currentTarget.style.color = 'rgba(196, 160, 255, 0.8)';
            }
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.15)';
            e.currentTarget.style.background = 'rgba(139, 92, 246, 0.05)';
            e.currentTarget.style.color = 'rgba(196, 160, 255, 0.5)';
          }}
        >
          <RefreshCw size={12} className={isShuffling ? 'spin' : ''} />
          {isShuffling ? '洗牌中...' : '洗牌'}
        </button>
      </div>

      {/* 问题输入 */}
      <div style={{ position: 'relative', zIndex: 2, marginBottom: '10px', flexShrink: 0 }}>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="✨ 输入你想占卜的问题（选填）..."
          style={{
            width: '100%',
            padding: '8px 14px',
            borderRadius: '10px',
            border: '1px solid rgba(139, 92, 246, 0.1)',
            background: 'rgba(139, 92, 246, 0.04)',
            fontSize: '13px',
            outline: 'none',
            color: '#c4b8d8',
            transition: 'all 0.3s',
          }}
          onFocus={(e) => {
            e.target.style.borderColor = 'rgba(139, 92, 246, 0.3)';
            e.target.style.boxShadow = '0 0 30px rgba(139, 92, 246, 0.04)';
          }}
          onBlur={(e) => {
            e.target.style.borderColor = 'rgba(139, 92, 246, 0.1)';
            e.target.style.boxShadow = 'none';
          }}
        />
      </div>

      {/* ===== 牌阵 - 给足高度让所有牌可见 ===== */}
      <div style={{
        position: 'relative',
        width: '100%',
        height: '460px',
        overflow: 'visible',
        zIndex: 1,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <div style={{
          position: 'relative',
          width: '100%',
          height: '100%',
        }}>
          {deck.map((card, index) => {
            const style = getCardStyle(index, deck.length);
            const selected = isSelected(index);
            const revealed = isRevealed(index);
            const isDisabled = isShuffling || showResult;

            return (
              <div
                key={index}
                onClick={() => !isDisabled && toggleSelect(index)}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '0%',
                  width: '56px',
                  height: '86px',
                  cursor: isDisabled ? 'default' : 'pointer',
                  transition: 'transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s ease, margin-top 0.3s ease',
                  ...style,
                  transform: `${style.transform} ${selected ? 'scale(1.12) translateY(-6px)' : ''}`,
                  marginTop: selected ? '-4px' : '0',
                  zIndex: selected ? 100 : style.zIndex,
                  boxShadow: selected
                    ? '0 12px 40px rgba(139, 92, 246, 0.35), 0 0 0 2px #8b5cf6, 0 0 30px rgba(139, 92, 246, 0.1)'
                    : '0 4px 16px rgba(0,0,0,0.3), 0 0 0 1px rgba(255,255,255,0.02)',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  background: '#1a1428',
                }}
              >
                {revealed ? (
                  <div style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'linear-gradient(145deg, #2a1a4a, #1a1428)',
                    padding: '4px',
                    fontSize: '9px',
                    textAlign: 'center',
                    color: '#e8d5ff',
                    border: '1px solid rgba(139, 92, 246, 0.1)',
                  }}>
                    <div style={{ fontSize: '16px', marginBottom: '2px' }}>🃏</div>
                    <div style={{
                      fontWeight: '500',
                      fontSize: '8px',
                      lineHeight: 1.2,
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      color: '#c4a0ff',
                    }}>
                      {card.name}
                    </div>
                  </div>
                ) : (
                  <div style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'linear-gradient(145deg, #5a2a7a, #3a1a5a)',
                    borderRadius: '6px',
                    border: '2px solid #c4a0ff',
                    boxShadow: '0 0 20px rgba(196,160,255,0.15), inset 0 0 20px rgba(196,160,255,0.05)',
                    position: 'relative',
                  }}>
                    <div style={{
                      position: 'absolute',
                      inset: '3px',
                      border: '1px solid rgba(196,160,255,0.2)',
                      borderRadius: '4px',
                      pointerEvents: 'none',
                    }} />
                    <span style={{
                      fontSize: '24px',
                      color: 'rgba(196,160,255,0.5)',
                      textShadow: '0 0 20px rgba(196,160,255,0.3)',
                    }}>✦</span>
                    <span style={{
                      position: 'absolute',
                      top: '6px',
                      left: '6px',
                      fontSize: '8px',
                      color: 'rgba(196,160,255,0.2)',
                    }}>✦</span>
                    <span style={{
                      position: 'absolute',
                      top: '6px',
                      right: '6px',
                      fontSize: '8px',
                      color: 'rgba(196,160,255,0.2)',
                    }}>✦</span>
                    <span style={{
                      position: 'absolute',
                      bottom: '6px',
                      left: '6px',
                      fontSize: '8px',
                      color: 'rgba(196,160,255,0.2)',
                    }}>✦</span>
                    <span style={{
                      position: 'absolute',
                      bottom: '6px',
                      right: '6px',
                      fontSize: '8px',
                      color: 'rgba(196,160,255,0.2)',
                    }}>✦</span>
                  </div>
                )}
                {selected && !revealed && (
                  <div style={{
                    position: 'absolute',
                    top: '-5px',
                    right: '-5px',
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '8px',
                    fontWeight: '700',
                    color: '#fff',
                    boxShadow: '0 0 20px rgba(139, 92, 246, 0.4)',
                  }}>
                    {selectedIndices.indexOf(index) + 1}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 操作按钮 */}
      <div style={{ position: 'relative', zIndex: 2, marginTop: '6px', flexShrink: 0 }}>
        {!showResult ? (
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', alignItems: 'center' }}>
            <button
              onClick={revealCards}
              disabled={selectedCount !== 3 || isShuffling}
              style={{
                padding: '6px 28px',
                borderRadius: '20px',
                border: 'none',
                background: selectedCount === 3
                  ? 'linear-gradient(135deg, #8b5cf6, #6d28d9)'
                  : 'rgba(139, 92, 246, 0.08)',
                color: selectedCount === 3 ? '#fff' : 'rgba(196, 160, 255, 0.25)',
                cursor: selectedCount === 3 ? 'pointer' : 'default',
                fontSize: '13px',
                fontWeight: '500',
                transition: 'all 0.3s',
                boxShadow: selectedCount === 3 ? '0 4px 20px rgba(139, 92, 246, 0.25)' : 'none',
              }}
              onMouseEnter={(e) => {
                if (selectedCount === 3) {
                  e.currentTarget.style.transform = 'scale(1.02)';
                  e.currentTarget.style.boxShadow = '0 6px 25px rgba(139, 92, 246, 0.35)';
                }
              }}
              onMouseLeave={(e) => {
                if (selectedCount === 3) {
                  e.currentTarget.style.transform = 'scale(1)';
                  e.currentTarget.style.boxShadow = '0 4px 20px rgba(139, 92, 246, 0.25)';
                }
              }}
            >
              {selectedCount === 0 ? '选择3张牌' : selectedCount < 3 ? `还需选 ${3 - selectedCount} 张` : '✨ 开牌'}
            </button>
            {selectedCount > 0 && (
              <button
                onClick={() => setSelectedIndices([])}
                style={{
                  padding: '6px 16px',
                  borderRadius: '20px',
                  border: '1px solid rgba(139, 92, 246, 0.1)',
                  background: 'transparent',
                  color: 'rgba(196, 160, 255, 0.35)',
                  cursor: 'pointer',
                  fontSize: '12px',
                  transition: 'all 0.3s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.25)';
                  e.currentTarget.style.color = 'rgba(196, 160, 255, 0.6)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.1)';
                  e.currentTarget.style.color = 'rgba(196, 160, 255, 0.35)';
                }}
              >
                取消
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={getAIInterpretation}
              disabled={loadingInterpretation}
              style={{
                padding: '6px 24px',
                borderRadius: '20px',
                border: 'none',
                background: 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
                color: '#fff',
                cursor: loadingInterpretation ? 'default' : 'pointer',
                fontSize: '13px',
                fontWeight: '500',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 20px rgba(139, 92, 246, 0.25)',
                transition: 'all 0.3s',
              }}
              onMouseEnter={(e) => {
                if (!loadingInterpretation) {
                  e.currentTarget.style.transform = 'scale(1.02)';
                  e.currentTarget.style.boxShadow = '0 6px 25px rgba(139, 92, 246, 0.35)';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)';
                e.currentTarget.style.boxShadow = '0 4px 20px rgba(139, 92, 246, 0.25)';
              }}
            >
              {loadingInterpretation ? <><Loader2 size={15} className="spin" /> 解读中...</> : '🔮 AI 解牌'}
            </button>
            <button
              onClick={resetReading}
              style={{
                padding: '6px 16px',
                borderRadius: '20px',
                border: '1px solid rgba(139, 92, 246, 0.1)',
                background: 'transparent',
                color: 'rgba(196, 160, 255, 0.35)',
                cursor: 'pointer',
                fontSize: '12px',
                transition: 'all 0.3s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.25)';
                e.currentTarget.style.color = 'rgba(196, 160, 255, 0.6)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.1)';
                e.currentTarget.style.color = 'rgba(196, 160, 255, 0.35)';
              }}
            >
              重新占卜
            </button>
          </div>
        )}

        {/* 解读结果 */}
        {showResult && interpretation && (
          <div style={{
            marginTop: '12px',
            padding: '14px 18px',
            background: 'rgba(139, 92, 246, 0.04)',
            borderRadius: '10px',
            border: '1px solid rgba(139, 92, 246, 0.08)',
            maxHeight: '160px',
            overflow: 'auto',
            fontSize: '13px',
            lineHeight: 1.7,
            color: '#b8aac8',
            whiteSpace: 'pre-wrap',
          }}>
            {interpretation}
          </div>
        )}

        {showResult && !interpretation && !loadingInterpretation && (
          <div style={{
            marginTop: '12px',
            padding: '10px',
            textAlign: 'center',
            color: 'rgba(196, 160, 255, 0.25)',
            fontSize: '12px',
            fontStyle: 'italic',
          }}>
            点击「AI 解牌」获取解读 ✨
          </div>
        )}
      </div>

      <style>{`
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}

// ===== 主组件 =====
export default function DesktopPetModal({ onClose }: DesktopPetModalProps) {
  const currentSaveId = useSaveStore(s => s.currentSaveId);
  const [petImage, setPetImage] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    { id: 'welcome', role: 'assistant', content: '你好，我是你的桌宠小灵。有什么我可以帮你的吗？', timestamp: Date.now() },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'tarot'>('chat');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // ===== 加载立绘 =====
  useEffect(() => {
    if (!currentSaveId) return;
    const loadPetImage = async () => {
      const blobKey = `pet_avatar_${currentSaveId}`;
      try {
        const record = await imageDb.getBlob(blobKey);
        if (record?.blob) {
          const url = URL.createObjectURL(record.blob);
          setPetImage(url);
        }
      } catch { /* 没有自定义立绘 */ }
    };
    loadPetImage();
  }, [currentSaveId]);

  // ===== 上传立绘 =====
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentSaveId) return;
    const blobKey = `pet_avatar_${currentSaveId}`;
    try {
      await imageDb.saveBlob(blobKey, file, file.type, '桌宠立绘');
      const url = URL.createObjectURL(file);
      setPetImage(url);
    } catch (err) {
      console.error('上传立绘失败:', err);
    }
    e.target.value = '';
  };

  // ===== 滚动到底部 =====
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ===== 发送消息 =====
  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isLoading) return;
    const userMsg: Message = { id: `u-${Date.now()}`, role: 'user', content: text, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    const config = getAPIConfig();
    if (!config.apiKey) {
      const replyMsg: Message = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: '请先在设置中配置 API 密钥。',
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, replyMsg]);
      setIsLoading(false);
      return;
    }

    const history = messages.concat(userMsg).slice(-10).map(m =>
      `${m.role === 'user' ? '用户' : '桌宠'}：${m.content}`
    ).join('\n');

    try {
      const response = await fetch(`${config.endpoint}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          messages: [
            {
              role: 'system',
              content: `你是一只可爱的桌宠精灵"小灵"。你活泼、温暖、聪明，愿意帮助主人解决问题。用友善亲切的语气回复。\n对话历史：\n${history}`
            },
            { role: 'user', content: text },
          ],
          temperature: config.temperature,
          max_tokens: config.maxTokens,
          stream: false,
        }),
      });
      if (!response.ok) throw new Error('API 请求失败');
      const data = await response.json();
      const reply = data.choices?.[0]?.message?.content || '嗯嗯，我在听呢。';
      const replyMsg: Message = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: reply,
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, replyMsg]);
    } catch (err) {
      const replyMsg: Message = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: '哎呀，出了点小问题。能再说一遍吗？',
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, replyMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: 'rgba(0,0,0,0.75)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        backdropFilter: 'blur(8px)',
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          width: '580px',
          maxWidth: '100%',
          height: '720px',
          maxHeight: '92vh',
          background: 'linear-gradient(160deg, #0d0a1a, #161026)',
          borderRadius: '24px',
          boxShadow: '0 40px 100px rgba(0,0,0,0.6), 0 0 0 1px rgba(139, 92, 246, 0.06)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          border: '1px solid rgba(139, 92, 246, 0.06)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部栏 */}
        <div style={{
          padding: '16px 24px',
          borderBottom: '1px solid rgba(139, 92, 246, 0.06)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'rgba(13, 10, 26, 0.5)',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '26px' }}>🐾</span>
            <span style={{
              fontWeight: '500',
              fontSize: '18px',
              color: '#e8d5ff',
              letterSpacing: '1px',
              textShadow: '0 0 30px rgba(139, 92, 246, 0.1)',
            }}>
              我的桌宠
            </span>
          </div>
          <button
            onClick={onClose}
            style={{
              border: 'none',
              background: 'rgba(139, 92, 246, 0.05)',
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              cursor: 'pointer',
              color: 'rgba(196, 160, 255, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.3s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(139, 92, 246, 0.1)';
              e.currentTarget.style.color = 'rgba(196, 160, 255, 0.6)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(139, 92, 246, 0.05)';
              e.currentTarget.style.color = 'rgba(196, 160, 255, 0.3)';
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* 标签切换 */}
        <div style={{
          display: 'flex',
          borderBottom: '1px solid rgba(139, 92, 246, 0.06)',
          background: 'rgba(13, 10, 26, 0.3)',
          flexShrink: 0,
        }}>
          {['chat', 'tarot'].map((tab) => {
            const isActive = activeTab === tab;
            const labels: Record<string, string> = { chat: '💬 聊天', tarot: '🃏 塔罗占卜' };
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  border: 'none',
                  background: isActive ? 'rgba(139, 92, 246, 0.04)' : 'transparent',
                  cursor: 'pointer',
                  fontWeight: isActive ? '500' : '400',
                  color: isActive ? '#c4a0ff' : 'rgba(196, 160, 255, 0.3)',
                  borderBottom: isActive ? '2px solid #8b5cf6' : '2px solid transparent',
                  fontSize: '14px',
                  transition: 'all 0.3s',
                  letterSpacing: '0.5px',
                }}
              >
                {labels[tab]}
              </button>
            );
          })}
        </div>

        {/* 内容 */}
        <div style={{
          flex: 1,
          overflow: 'auto',
          padding: '20px 24px 24px',
          background: 'transparent',
          display: 'flex',
          flexDirection: 'column',
        }}>
          {/* 立绘 - 只在聊天页面显示 */}
          {activeTab === 'chat' && (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              marginBottom: '16px',
              flexShrink: 0,
            }}>
              <div
                style={{
                  width: '180px',
                  height: '220px',
                  borderRadius: '16px',
                  overflow: 'hidden',
                  border: '1px solid rgba(139, 92, 246, 0.08)',
                  background: 'rgba(13, 10, 26, 0.5)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  position: 'relative',
                  transition: 'border-color 0.3s',
                }}
                onClick={() => fileInputRef.current?.click()}
                title="点击上传立绘"
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.2)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.08)';
                }}
              >
                {petImage ? (
                  <img
                    src={petImage}
                    alt="桌宠立绘"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                    }}
                  />
                ) : (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '8px',
                    color: 'rgba(196, 160, 255, 0.15)',
                  }}>
                    <User size={48} strokeWidth={1} />
                    <span style={{ fontSize: '13px' }}>上传立绘</span>
                  </div>
                )}
                {/* 上传提示 - 悬停显示 */}
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(0,0,0,0.4)',
                  opacity: 0,
                  transition: 'opacity 0.3s',
                  borderRadius: '16px',
                  backdropFilter: 'blur(2px)',
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.opacity = '1';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.opacity = '0';
                }}
                onClick={() => fileInputRef.current?.click()}
                >
                  <span style={{
                    color: '#c4a0ff',
                    fontSize: '14px',
                    fontWeight: '400',
                    letterSpacing: '2px',
                    textShadow: '0 0 30px rgba(139, 92, 246, 0.3)',
                  }}>
                    点击上传
                  </span>
                </div>
              </div>
              <span style={{
                fontSize: '11px',
                color: 'rgba(196, 160, 255, 0.2)',
                marginTop: '6px',
                letterSpacing: '1px',
              }}>
                点击立绘上传图片
              </span>
              <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleUpload} />
            </div>
          )}

          {/* 聊天 */}
          {activeTab === 'chat' && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <div style={{
                maxHeight: '240px',
                overflow: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                marginBottom: '12px',
                paddingRight: '4px',
                flex: 1,
              }}>
                {messages.map(msg => (
                  <div
                    key={msg.id}
                    style={{
                      alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                      maxWidth: '78%',
                      padding: '10px 16px',
                      borderRadius: '16px',
                      background: msg.role === 'user'
                        ? 'linear-gradient(135deg, #8b5cf6, #6d28d9)'
                        : 'rgba(139, 92, 246, 0.06)',
                      color: msg.role === 'user' ? '#fff' : '#c4b8d8',
                      fontSize: '14px',
                      lineHeight: 1.6,
                      wordBreak: 'break-word',
                      border: msg.role === 'user' ? 'none' : '1px solid rgba(139, 92, 246, 0.04)',
                    }}
                  >
                    {msg.content}
                  </div>
                ))}
                {isLoading && (
                  <div style={{
                    alignSelf: 'flex-start',
                    padding: '10px 16px',
                    background: 'rgba(139, 92, 246, 0.04)',
                    borderRadius: '16px',
                    fontSize: '14px',
                    color: 'rgba(196, 160, 255, 0.3)',
                    border: '1px solid rgba(139, 92, 246, 0.04)',
                  }}>
                    小灵正在思考...
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              <div style={{ display: 'flex', gap: '10px', flexShrink: 0 }}>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') sendMessage(); }}
                  placeholder="问小灵一个问题..."
                  style={{
                    flex: 1,
                    padding: '10px 16px',
                    borderRadius: '24px',
                    border: '1px solid rgba(139, 92, 246, 0.08)',
                    background: 'rgba(139, 92, 246, 0.03)',
                    fontSize: '14px',
                    outline: 'none',
                    color: '#c4b8d8',
                    transition: 'all 0.3s',
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = 'rgba(139, 92, 246, 0.2)';
                    e.target.style.boxShadow = '0 0 30px rgba(139, 92, 246, 0.03)';
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = 'rgba(139, 92, 246, 0.08)';
                    e.target.style.boxShadow = 'none';
                  }}
                />
                <button
                  onClick={sendMessage}
                  disabled={!input.trim() || isLoading}
                  style={{
                    border: 'none',
                    background: input.trim() && !isLoading
                      ? 'linear-gradient(135deg, #8b5cf6, #6d28d9)'
                      : 'rgba(139, 92, 246, 0.06)',
                    borderRadius: '50%',
                    width: '44px',
                    height: '44px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: input.trim() && !isLoading ? 'pointer' : 'default',
                    color: input.trim() && !isLoading ? '#fff' : 'rgba(196, 160, 255, 0.15)',
                    transition: 'all 0.3s',
                  }}
                >
                  <Send size={18} />
                </button>
              </div>
            </div>
          )}

          {/* 塔罗牌 */}
          {activeTab === 'tarot' && <TarotReader />}
        </div>
      </div>
    </div>
  );
}