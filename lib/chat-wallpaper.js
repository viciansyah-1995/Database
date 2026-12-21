export const WALLPAPER_CHOICES = [
  { id: 'default', label: 'Bawaan', description: 'Foto bawaan aplikasi' },
  { id: 'none', label: 'Polos', description: 'Warna tema tanpa gambar' },
  { id: 'dots', label: 'Titik', description: 'Pola titik yang halus' },
  { id: 'lines', label: 'Garis', description: 'Garis diagonal sederhana' },
  { id: 'photo', label: 'Foto sendiri', description: 'Pilih dari galeri' },
];
export const DEFAULT_WALLPAPER = Object.freeze({ kind: 'default', opacity: 20, photo: null });
export function normalizeWallpaper(value) {
  const photo = typeof Blob !== 'undefined' && value?.photo instanceof Blob
    && ['image/jpeg', 'image/png', 'image/webp'].includes(value.photo.type)
    && value.photo.size > 0 && value.photo.size <= 700 * 1024 ? value.photo : null;
  let kind = WALLPAPER_CHOICES.some(choice => choice.id === value?.kind) ? value.kind : 'default';
  if (kind === 'photo' && !photo) kind = 'default';
  const opacity = Number.isFinite(value?.opacity) ? Math.min(50, Math.max(0, Math.round(value.opacity))) : 20;
  return { kind, opacity, photo };
}
export function wallpaperLabel(config) {
  return WALLPAPER_CHOICES.find(choice => choice.id === config.kind)?.label || 'Bawaan';
}
export function wallpaperLayerStyle(config, customUrl, defaultUrl) {
  if (config.kind === 'none') return null;
  const base = { opacity: config.opacity / 100 };
  if (config.kind === 'dots') return { ...base, backgroundImage: 'radial-gradient(var(--text-secondary) .8px, transparent .8px)', backgroundSize: '20px 20px' };
  if (config.kind === 'lines') return { ...base, backgroundImage: 'repeating-linear-gradient(135deg, transparent, transparent 18px, var(--text-secondary) 18px, var(--text-secondary) 19px)', backgroundSize: 'auto' };
  const url = config.kind === 'photo' ? customUrl : defaultUrl;
  return url ? { ...base, backgroundImage: `url("${url}")`, backgroundSize: 'cover' } : null;
}
