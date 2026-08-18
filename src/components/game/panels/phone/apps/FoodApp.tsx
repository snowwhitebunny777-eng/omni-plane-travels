import { useState, useEffect } from 'react';
import { ArrowLeft, RefreshCw, ShoppingBag, Plus, Minus, X, Clock, MapPin, Star } from 'lucide-react';

// ===== 类型 =====
interface FoodItem {
  id: string;
  name: string;
  price: number;
  description: string;
  restaurant: string;
  rating?: number;
  deliveryTime?: string;
  emoji?: string;
}

interface CartItem {
  itemId: string;
  quantity: number;
}

interface FoodAppProps {
  items: FoodItem[];
  onUpdate: (items: FoodItem[]) => void;
  gameState?: any;
  onBack: () => void;
}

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

// ===== 备用菜单 =====
const fallbackItems: FoodItem[] = [
  { id: '1', name: '烤鸡腿饭', price: 28, description: '香嫩烤鸡腿配米饭', restaurant: '家常小厨', rating: 4.5, deliveryTime: '30分钟', emoji: '🍗' },
  { id: '2', name: '牛肉面', price: 22, description: '浓郁牛肉汤面', restaurant: '面馆', rating: 4.3, deliveryTime: '25分钟', emoji: '🍜' },
  { id: '3', name: '水果沙拉', price: 18, description: '新鲜水果搭配', restaurant: '轻食坊', rating: 4.0, deliveryTime: '20分钟', emoji: '🥗' },
  { id: '4', name: '珍珠奶茶', price: 12, description: '经典珍珠奶茶', restaurant: '茶饮店', rating: 4.6, deliveryTime: '15分钟', emoji: '🧋' },
  { id: '5', name: '炸鸡套餐', price: 35, description: '脆皮炸鸡配薯条', restaurant: '炸鸡王', rating: 4.4, deliveryTime: '35分钟', emoji: '🍗' },
  { id: '6', name: '寿司拼盘', price: 45, description: '新鲜刺身寿司', restaurant: '和风料理', rating: 4.7, deliveryTime: '40分钟', emoji: '🍣' },
];

// ===== AI 生成外卖菜单 =====
const generateFoodItems = async (gameState?: any): Promise<FoodItem[]> => {
  const config = getAPIConfig();
  if (!config.apiKey) {
    return fallbackItems;
  }

  const systemPrompt = `
你正在为游戏中的外卖平台生成菜单。请根据当前游戏世界和剧情生成 6-8 道菜品。

游戏世界状态：
${JSON.stringify(gameState?.世界 || {}, null, 2)}

玩家信息：
${JSON.stringify(gameState?.玩家 || {}, null, 2)}

纪事系统（最近剧情）：
${JSON.stringify(gameState?.玩家?.纪事系统?.纪事 || {}, null, 2)}

请生成菜单，格式为 JSON 数组：
[
  {
    "name": "菜品名称",
    "price": 价格数字,
    "description": "简短描述",
    "restaurant": "餐厅名称",
    "rating": 评分(3.0-5.0),
    "deliveryTime": "配送时间(如 30分钟)",
    "emoji": "表情符号"
  }
]

要求：
1. 菜品要符合游戏世界的背景（如果是奇幻世界，可以有魔法食物；如果是现代都市，可以有各地美食）
2. 价格要合理（5-80 之间）
3. 餐厅名称要有特色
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
          { role: 'user', content: '请生成外卖菜单' },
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
    console.log('🍜 AI 生成的外卖菜单:', content);

    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.warn('无法解析 AI 返回的菜单，使用备用数据');
      return fallbackItems;
    }

    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return fallbackItems;
    }

    return parsed.map((item: any, i: number) => ({
      id: `food-${Date.now()}-${i}`,
      name: item.name || '未知菜品',
      price: item.price || 15,
      description: item.description || '美味佳肴',
      restaurant: item.restaurant || '无名餐厅',
      rating: item.rating || 4.0,
      deliveryTime: item.deliveryTime || '30分钟',
      emoji: item.emoji || '🍽️',
    }));
  } catch (error) {
    console.error('AI 生成菜单失败:', error);
    return fallbackItems;
  }
};

// ===== 主组件 =====
export function FoodApp({ items, onUpdate, gameState, onBack }: FoodAppProps) {
  const [foodItems, setFoodItems] = useState<FoodItem[]>(items);
  const [isLoading, setIsLoading] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [selectedRestaurant, setSelectedRestaurant] = useState<string | null>(null);

  // 同步外部数据
  useEffect(() => {
    setFoodItems(items);
  }, [items]);

  // ===== 加载购物车 =====
  useEffect(() => {
    try {
      const saved = localStorage.getItem('food_cart');
      if (saved) {
        setCart(JSON.parse(saved));
      }
    } catch (e) { /* ignore */ }
  }, []);

  // ===== 保存购物车 =====
  const saveCart = (newCart: CartItem[]) => {
    setCart(newCart);
    try {
      localStorage.setItem('food_cart', JSON.stringify(newCart));
    } catch (e) { /* ignore */ }
  };

  // ===== 刷新菜单 =====
  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      const newItems = await generateFoodItems(gameState);
      setFoodItems(newItems);
      onUpdate(newItems);
      showMessage('菜单已更新！', 'success');
    } catch (e) {
      console.error('刷新菜单失败:', e);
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
    showMessage('已加入订单 🍽️', 'success');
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
      const item = foodItems.find(i => i.id === c.itemId);
      return total + (item?.price || 0) * c.quantity;
    }, 0);
  };

  // ===== 清空购物车 =====
  const clearCart = () => {
    saveCart([]);
    showMessage('订单已清空', 'success');
  };

  // ===== 下单 =====
  const checkout = () => {
    if (cart.length === 0) {
      showMessage('订单是空的', 'error');
      return;
    }
    const total = getCartTotal();
    showMessage(`🎉 下单成功！总计 ${total} 金币，预计 30 分钟送达 🚀`, 'success');
    saveCart([]);
    setShowCart(false);
  };

  // ===== 获取商品数量 =====
  const getItemCount = () => {
    return cart.reduce((sum, c) => sum + c.quantity, 0);
  };

  // ===== 按餐厅分组 =====
  const restaurants = Array.from(new Set(foodItems.map(item => item.restaurant)));
  const filteredItems = selectedRestaurant
    ? foodItems.filter(item => item.restaurant === selectedRestaurant)
    : foodItems;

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
          <span style={{ fontWeight: '600', fontSize: '17px' }}>🍜 外卖</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={handleRefresh}
            disabled={isLoading}
            style={{
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              color: '#f97316',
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
              color: '#f97316',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <ShoppingBag size={20} />
            {totalItems > 0 && (
              <span style={{
                position: 'absolute',
                top: '-6px',
                right: '-8px',
                background: '#f97316',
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

      {/* 餐厅筛选 */}
      {restaurants.length > 1 && (
        <div style={{
          padding: '8px 16px',
          background: '#fff',
          borderBottom: '1px solid #f0f0f0',
          display: 'flex',
          gap: '6px',
          overflow: 'auto',
          flexShrink: 0,
        }}>
          <button
            onClick={() => setSelectedRestaurant(null)}
            style={{
              border: 'none',
              background: !selectedRestaurant ? '#f97316' : '#f0f0f0',
              color: !selectedRestaurant ? '#fff' : '#666',
              borderRadius: '12px',
              padding: '4px 12px',
              fontSize: '11px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            全部
          </button>
          {restaurants.map(r => (
            <button
              key={r}
              onClick={() => setSelectedRestaurant(r)}
              style={{
                border: 'none',
                background: selectedRestaurant === r ? '#f97316' : '#f0f0f0',
                color: selectedRestaurant === r ? '#fff' : '#666',
                borderRadius: '12px',
                padding: '4px 12px',
                fontSize: '11px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {r}
            </button>
          ))}
        </div>
      )}

      {/* 菜品列表 */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: '12px 16px',
      }}>
        {filteredItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#999' }}>
            <div style={{ fontSize: '40px', marginBottom: '12px' }}>🍜</div>
            <div>暂无菜品</div>
            <div style={{ fontSize: '12px', marginTop: '4px' }}>点击「刷新」生成菜单</div>
          </div>
        ) : (
          filteredItems.map(item => {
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
                }}
              >
                {/* 图标 */}
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '10px',
                  background: '#fff5e6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '28px',
                  flexShrink: 0,
                }}>
                  {item.emoji || '🍽️'}
                </div>

                {/* 信息 */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontWeight: '600', fontSize: '14px' }}>{item.name}</span>
                  </div>
                  <div style={{ fontSize: '11px', color: '#999' }}>{item.description}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px', fontSize: '11px', color: '#999' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                      <Star size={11} color="#f97316" fill="#f97316" /> {item.rating || 4.0}
                    </span>
                    <span>{item.restaurant}</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                      <Clock size={11} /> {item.deliveryTime || '30分钟'}
                    </span>
                  </div>
                </div>

                {/* 价格和按钮 */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                  <span style={{ fontWeight: '600', color: '#f97316', fontSize: '14px' }}>¥{item.price}</span>
                  <button
                    onClick={() => addToCart(item.id)}
                    style={{
                      border: 'none',
                      background: '#f97316',
                      color: '#fff',
                      borderRadius: '16px',
                      padding: '2px 12px',
                      fontSize: '11px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '3px',
                    }}
                  >
                    <Plus size={12} />
                    {inCart ? '再加' : '点餐'}
                  </button>
                </div>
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
              <ShoppingBag size={18} color="#f97316" />
              <span style={{ fontWeight: '600', fontSize: '16px' }}>我的订单</span>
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
              <div>订单是空的</div>
            </div>
          ) : (
            <>
              {cart.map(c => {
                const item = foodItems.find(i => i.id === c.itemId);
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
                    <span style={{ fontSize: '20px' }}>{item.emoji || '🍽️'}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: '500', fontSize: '14px' }}>{item.name}</div>
                      <div style={{ fontSize: '11px', color: '#999' }}>{item.restaurant}</div>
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
                    <div style={{ fontWeight: '600', color: '#f97316', fontSize: '13px', minWidth: '50px', textAlign: 'right' }}>
                      ¥{item.price * c.quantity}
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
                <span style={{ fontWeight: '600' }}>总计：¥{getCartTotal()}</span>
                <button
                  onClick={checkout}
                  style={{
                    border: 'none',
                    background: '#f97316',
                    color: '#fff',
                    borderRadius: '20px',
                    padding: '6px 24px',
                    fontSize: '14px',
                    fontWeight: '500',
                    cursor: 'pointer',
                  }}
                >
                  下单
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