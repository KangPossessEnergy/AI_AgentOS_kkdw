/**
 * 收藏按钮的输入约定。
 * @author Codex
 * @date 2026-12-21
 */
// 收藏按钮的展示参数
export interface FavoriteProps {
  saved: boolean; // 由当前数据源的收藏列表决定
  toggle: () => void; // 点击后由调用方更新收藏
}
