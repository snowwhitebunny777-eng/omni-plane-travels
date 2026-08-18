export interface Furniture {
  id: string;
  name: string;
  imageKey: string; // 存 imageDb 的 key
  x: number; // 在房间中的 x 坐标 (百分比 0-100)
  y: number; // 在房间中的 y 坐标 (百分比 0-100)
  width: number; // 显示宽度 (百分比)
  height: number; // 显示高度 (百分比)
  rotation?: number; // 旋转角度 (可选)
  zIndex?: number; // 层级
}

export interface RoomState {
  backgroundImageKey?: string; // 房间背景图的 blobKey
  furniture: Furniture[];
}