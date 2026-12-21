import { wallpaperLayerStyle } from '../lib/chat-wallpaper.js';
export default function ChatWallpaper({ config, customUrl, defaultUrl }) {
  const style = wallpaperLayerStyle(config, customUrl, defaultUrl);
  return style ? <div className="chat-wallpaper" aria-hidden="true" style={style} /> : null;
}
