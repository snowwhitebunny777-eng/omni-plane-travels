// ===== 手机系统类型 =====

export interface PhoneContact {
  id: string;
  name: string;
  avatarKey?: string; // imageDb 的 key
  lastMessage?: string;
  lastMessageTime?: string;
  online?: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  time: string;
  isMine: boolean;
  stickerKey?: string; // 贴图 imageDb key
}

export interface MomentPost {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatarKey?: string;
  content: string;
  time: string;
  images?: string[]; // imageDb keys
  likes: number;
  comments: Array<{ user: string; text: string }>;
}

export interface ShopItem {
  id: string;
  name: string;
  price: number;
  description: string;
  imageKey?: string;
  category: string;
}

export interface FoodItem {
  id: string;
  name: string;
  price: number;
  description: string;
  restaurant: string;
  imageKey?: string;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  time: string;
  category: 'world' | 'local' | 'story' | 'character';
}

export interface PhoneState {
  wallpaperKey?: string; // 壁纸 imageDb key
  contacts: PhoneContact[];
  chatHistory: Record<string, ChatMessage[]>; // contactId → messages
  moments: MomentPost[];
  shopItems: ShopItem[];
  foodItems: FoodItem[];
  news: NewsItem[];
  lastUpdated: number;
}