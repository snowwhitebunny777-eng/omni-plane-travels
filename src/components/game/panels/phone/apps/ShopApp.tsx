import { useState, useEffect } from 'react';
import { ArrowLeft, RefreshCw, ShoppingBag, ShoppingCart, Plus, Minus, X } from 'lucide-react';

// ===== 类型 =====
interface ShopItem {
  id: string;
  name: string;
  price: number;
  description: string;
  category: string;
  quality: '普通' | '精良' | '稀有' | '史诗' | '传说';
  emoji?: string;
}

interface CartItem {
  itemId: string;
  quantity: number;
}

interface ShopAppProps {
  items: ShopItem[];
  onUpdate: (items: ShopItem[]) => void;
  gameState?: any;
  onBack: () => void;
}

// ===== 品质颜色 =====
const QUALITY_COLORS: Record<string, string> = {
  '普通': '#8c8c8c',
  '精良': '#2ecc71',
  '稀有': '#3498db',
  '史诗': '#9b59b6',
  '传说': '#f39c12',
};

// ===== 获取 API 配置 =====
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

// ===== 备用商品 =====
const fallbackItems: ShopItem[] = [
  { id: '1', name: '白兔牌感冒藥', price: 25, description: '治癒感冒', category: '消耗品', quality: '普通', emoji: '💊' },
  { id: '2', name: '高山紅蘿蔔', price: 50, description: '新鮮的紅蘿蔔', category: '材料', quality: '精良', emoji: '🥕' },
  { id: '3', name: '百合花洗髮水', price: 120, description: '混入百合香精的洗髮水', category: '消耗品', quality: '精良', emoji: '🧴' },
  { id: '4', name: 'OLED電視機', price: 4500, description: '能呈現完美純黑與極致畫質', category: '傢具', quality: '史诗', emoji: '📺' },
  { id: '5', name: 'LUX - 天鵝之心頸鍊', price: 1680, description: '純銀頸鍊，配上高貴的水晶天鵝吊墜', category: '飾物', quality: '稀有', emoji: '📿' },
  { id: '6', name: 'evil dream - 永恆星夜晚禮服', price: 70075, description: '出自高級時裝設計師之手，深藍色的絲絨禮服，以星光藍寶石點綴', category: '衣物', quality: '传说', emoji: '👗' },
];

// ===== AI 生成商品 =====
const generateShopItems = async (gameState?: any): Promise<ShopItem[]> => {
  const config = getAPIConfig();
  if (!config.apiKey) {
    return fallbackItems;
  }

  const systemPrompt = `
你正在为游戏商城生成商品列表。请根据当前游戏世界和剧情生成 6-8 件商品。

游戏世界状态：
${JSON.stringify(gameState?.世界 || {}, null, 2)}

玩家信息：
${JSON.stringify(gameState?.玩家 || {}, null, 2)}

纪事系统（最近剧情）：
${JSON.stringify(gameState?.玩家?.纪事系统?.纪事 || {}, null, 2)}

请生成商品列表，格式为 JSON 数组：
[
  {
    "name": "商品名称",
    "price": 价格数字,
    "description": "商品描述",
    "category": "分类（衣物/飾物/消耗品/傢具/其他/食物/材料）",
    "quality": "品质（普通/精良/稀有/史诗/传说）",
    "emoji": "表情符号"
  }
]

要求：
1. 商品要符合当前游戏世界和剧情的背景
2. 价格要合理（10-500 之间）
3. 品质和价格要匹配
4. 输出纯 JSON 数组，不要有其他文字
`;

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
          { role: 'system', content: systemPrompt },
          { role: 'user', content: '请生成商品列表' },
        ],
        temperature: config.temperature,
        max_tokens: config.maxTokens,
        stream: false,
      }),
    });

    if (!response.ok) {
      console.error('API 错误:', await response.text());
      return fallbackItems;
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    console.log('🛒 AI 生成的商品原始内容:', content);

    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.warn('无法解析 AI 返回的商品列表，使用备用数据');
      return fallbackItems;
    }

    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return fallbackItems;
    }

    return parsed.map((item: any, i: number) => ({
      id: `shop-${Date.now()}-${i}`,
      name: item.name || '未知商品',
      price: item.price || 10,
      description: item.description || '暂无描述',
      category: item.category || '其他',
      quality: item.quality || '普通',
      emoji: item.emoji || '📦',
    }));
  } catch (error) {
    console.error('AI 生成商品失败:', error);
    return fallbackItems;
  }
};

// ===== 主组件 =====
export function ShopApp({ items, onUpdate, gameState, onBack }: ShopAppProps) {
  const [shopItems, setShopItems] = useState<ShopItem[]>(items);
  const [isLoading, setIsLoading] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // 同步外部数据
  useEffect(() => {
    setShopItems(items);
  }, [items]);

  // ===== 加载购物车 =====
  useEffect(() => {
    try {
      const saved = localStorage.getItem('shop_cart');
      if (saved) {
        setCart(JSON.parse(saved));
      }
    } catch (e) { /* ignore */ }
  }, []);

  // ===== 保存购物车 =====
  const saveCart = (newCart: CartItem[]) => {
    setCart(newCart);
    try {
      localStorage.setItem('shop_cart', JSON.stringify(newCart));
    } catch (e) { /* ignore */ }
  };

  // ===== 刷新商品 =====
  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      const newItems = await generateShopItems(gameState);
      setShopItems(newItems);
      onUpdate(newItems);
      showMessage('商品已更新！', 'success');
    } catch (e) {
      console.error('刷新商品失败:', e);
      showMessage('刷新失败，请重试', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const showMessage = (text: string, type: 'success' | 'error') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 2500);
  };

  // ===== 添加到购物车 =====
  const addToCart = (itemId: string) => {
    const existing = cart.find(c => c.itemId === itemId);
    let newCart: CartItem[];
    if (existing) {
      newCart = cart.map(c =>
        c.itemId === itemId ? { ...c, quantity: c.quantity + 1 } : c
      );
    } else {
      newCart = [...cart, { itemId, quantity: 1 }];
    }
    saveCart(newCart);
    showMessage('已加入购物车 🛒', 'success');
  };

  // ===== 从购物车移除 =====
  const removeFromCart = (itemId: string) => {
    const newCart = cart.filter(c => c.itemId !== itemId);
    saveCart(newCart);
  };

  // ===== 更新购物车数量 =====
  const updateQuantity = (itemId: string, delta: number) => {
    const existing = cart.find(c => c.itemId === itemId);
    if (!existing) return;
    const newQuantity = existing.quantity + delta;
    if (newQuantity <= 0) {
      removeFromCart(itemId);
      return;
    }
    const newCart = cart.map(c =>
      c.itemId === itemId ? { ...c, quantity: newQuantity } : c
    );
    saveCart(newCart);
  };

  // ===== 获取购物车总价 =====
  const getCartTotal = () => {
    return cart.reduce((total, c) => {
      const item = shopItems.find(i => i.id === c.itemId);
      return total + (item?.price || 0) * c.quantity;
    }, 0);
  };

  // ===== 清空购物车 =====
  const clearCart = () => {
    saveCart([]);
    showMessage('购物车已清空', 'success');
  };

  // ===== 结算 =====
  const checkout = () => {
    if (cart.length === 0) {
      showMessage('购物车是空的', 'error');
      return;
    }
    const total = getCartTotal();
    showMessage(`🎉 购买成功！总计 ${total} 金币`, 'success');
    saveCart([]);
    setShowCart(false);
  };

  // ===== 获取商品数量 =====
  const getItemCount = () => {
    return cart.reduce((sum, c) => sum + c.quantity, 0);
  };

  const totalItems = getItemCount();

  return (
    <div style={{
      height: '100%',
      background: '#f5f5f5',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
    }}>
      {/* 顶部栏 */}
      <div style={{
        padding: '12px 16px',
        background: '#fff',
        borderBottom: '1px solid #eee',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <ArrowLeft size={20} onClick={onBack} style={{ cursor: 'pointer' }} />
          <span style={{ fontWeight: '600', fontSize: '17px' }}>🛒 商城</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={handleRefresh}
            disabled={isLoading}
            style={{
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              color: '#ff6b35',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '13px',
            }}
          >
            <RefreshCw size={16} className={isLoading ? 'spin' : ''} />
            {isLoading ? '生成中...' : '刷新'}
          </button>
          <button
            onClick={() => setShowCart(!showCart)}
            style={{
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              position: 'relative',
              color: '#ff6b35',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <ShoppingCart size={20} />
            {totalItems > 0 && (
              <span style={{
                position: 'absolute',
                top: '-6px',
                right: '-8px',
                background: '#ff6b35',
                color: '#fff',
                borderRadius: '50%',
                width: '18px',
                height: '18px',
                fontSize: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: '600',
              }}>
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 商品列表 */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: '12px 16px',
      }}>
        {shopItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#999' }}>
            <div style={{ fontSize: '40px', marginBottom: '12px' }}>🛒</div>
            <div>暂无商品</div>
            <div style={{ fontSize: '12px', marginTop: '4px' }}>点击「刷新」生成商品</div>
          </div>
        ) : (
          shopItems.map(item => {
            const qColor = QUALITY_COLORS[item.quality] || '#8c8c8c';
            const inCart = cart.find(c => c.itemId === item.id);
            return (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 14px',
                  marginBottom: '8px',
                  background: '#fff',
                  borderRadius: '12px',
                  boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                  borderLeft: `3px solid ${qColor}`,
                }}
              >
                {/* 图标 */}
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '10px',
                  background: 'var(--bg-tertiary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '24px',
                  flexShrink: 0,
                }}>
                  {item.emoji || '📦'}
                </div>

                {/* 信息 */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontWeight: '600', fontSize: '14px' }}>{item.name}</span>
                    <span style={{
                      fontSize: '9px',
                      padding: '1px 6px',
                      borderRadius: '8px',
                      background: qColor,
                      color: '#fff',
                      fontWeight: '500',
                    }}>
                      {item.quality}
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: '#999' }}>{item.description}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                    <span style={{ fontSize: '11px', color: '#999' }}>{item.category}</span>
                    <span style={{ fontSize: '11px', color: '#ff6b35', fontWeight: '600' }}>💰{item.price}</span>
                  </div>
                </div>

                {/* 按钮 */}
                <button
                  onClick={() => addToCart(item.id)}
                  style={{
                    border: 'none',
                    background: '#ff6b35',
                    color: '#fff',
                    borderRadius: '20px',
                    padding: '4px 14px',
                    fontSize: '12px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    flexShrink: 0,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Plus size={12} />
                  {inCart ? '再买' : '购买'}
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* 购物车弹窗 */}
      {showCart && (
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            maxHeight: '70%',
            background: '#fff',
            borderRadius: '16px 16px 0 0',
            boxShadow: '0 -8px 32px rgba(0,0,0,0.15)',
            zIndex: 50,
            padding: '16px 20px',
            paddingBottom: '20px',
            overflow: 'auto',
            animation: 'slideUp 0.25s ease',
          }}
        >
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '12px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShoppingBag size={18} color="#ff6b35" />
              <span style={{ fontWeight: '600', fontSize: '16px' }}>购物车</span>
              <span style={{ fontSize: '12px', color: '#999' }}>({totalItems}件)</span>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              {cart.length > 0 && (
                <button
                  onClick={clearCart}
                  style={{
                    border: 'none',
                    background: 'none',
                    color: '#ff6b6b',
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  清空
                </button>
              )}
              <button
                onClick={() => setShowCart(false)}
                style={{
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                  color: '#999',
                }}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {cart.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: '#999' }}>
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>🛒</div>
              <div>购物车是空的</div>
            </div>
          ) : (
            <>
              {cart.map(c => {
                const item = shopItems.find(i => i.id === c.itemId);
                if (!item) return null;
                return (
                  <div
                    key={c.itemId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '8px 0',
                      borderBottom: '1px solid #f0f0f0',
                    }}
                  >
                    <span style={{ fontSize: '20px' }}>{item.emoji || '📦'}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: '500', fontSize: '14px' }}>{item.name}</div>
                      <div style={{ fontSize: '12px', color: '#999' }}>💰{item.price}</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        onClick={() => updateQuantity(c.itemId, -1)}
                        style={{
                          border: 'none',
                          background: '#f0f0f0',
                          borderRadius: '50%',
                          width: '24px',
                          height: '24px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '14px',
                        }}
                      >
                        <Minus size={12} />
                      </button>
                      <span style={{ fontWeight: '500', minWidth: '20px', textAlign: 'center' }}>
                        {c.quantity}
                      </span>
                      <button
                        onClick={() => updateQuantity(c.itemId, 1)}
                        style={{
                          border: 'none',
                          background: '#f0f0f0',
                          borderRadius: '50%',
                          width: '24px',
                          height: '24px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '14px',
                        }}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}

              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: '12px',
                paddingTop: '12px',
                borderTop: '2px solid #f0f0f0',
              }}>
                <span style={{ fontWeight: '600' }}>总计：💰{getCartTotal()}</span>
                <button
                  onClick={checkout}
                  style={{
                    border: 'none',
                    background: '#ff6b35',
                    color: '#fff',
                    borderRadius: '20px',
                    padding: '6px 24px',
                    fontSize: '14px',
                    fontWeight: '500',
                    cursor: 'pointer',
                  }}
                >
                  结算
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* 提示消息 */}
      {message && (
        <div style={{
          position: 'absolute',
          bottom: showCart ? '80px' : '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          background: message.type === 'success' ? 'rgba(46, 204, 113, 0.95)' : 'rgba(255, 107, 107, 0.95)',
          color: '#fff',
          padding: '8px 20px',
          borderRadius: '20px',
          fontSize: '13px',
          fontWeight: '500',
          boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
          zIndex: 60,
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
        }}>
          {message.text}
        </div>
      )}

      {/* 旋转动画 */}
      <style>{`
        .spin {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes slideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}