const paths = {
  together: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />,
  finances: <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 10h18M15 15h3" /></>,
  refresh: <><path d="M3 12a9 9 0 0 1 15.6-6.4L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.6 6.4L3 16M8 16H3v5" /></>,
  chevron: <path d="m9 5 7 7-7 7" />,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
  media: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8" cy="8" r="1.5" /><path d="m3 17 5-5 4 4 3-3 6 6" /></>,
  archive: <><path d="M4 9v12h16V9M9 13h6" /><rect x="2" y="3" width="20" height="6" rx="1" /></>,
  copy: <><rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 8V3H3v13h5" /></>,
  reply: <path d="m9 4-7 7 7 7v-5h4c4 0 6 2 9 6-1-8-5-12-13-12Z" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m4 12 5 5L20 6" />,
  playlists: <><path d="M10 18V5l10-2v5l-10 2" /><ellipse cx="7" cy="18" rx="3" ry="3" /></>,
  chats: <path d="M21 11a8 8 0 0 1-8 8H6l-4 3V11a9 9 0 0 1 19 0Z" />,
  contacts: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M19 15a5 5 0 0 1 3 5" /></>,
  profile: <><path d="m9 3 1-2h4l1 2 2 1 2-.2 2 3-1.2 2v4l1.2 2-2 3-2-.2-2 1-1 2h-4l-1-2-2-1-2 .2-2-3 1.2-2V9L3 7l2-3L7 4Z" /><circle cx="12" cy="11" r="3" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-3.7 2 2 0 0 1 1-3.3h3a3 3 0 0 0 3-3c0-4-4-8-9-8Z" /><path d="M7 10h.01M10 6h.01M15 7h.01" /></>,
  star: <path d="m12 3 3 6 6.5 1-4.7 4.6 1.1 6.4-5.9-3.1L6.1 21l1.1-6.4L2.5 10 9 9Z" />,
  location: <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
};
export default function AppIcon({ name, size = 22 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.chats}</svg>;
}
