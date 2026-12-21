'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_WALLPAPER } from '../lib/chat-wallpaper.js';
import { readChatWallpaper, saveChatWallpaper } from '../lib/storage/chat-wallpaper.js';

export default function useChatWallpaper(userId) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [url, setUrl] = useState(null);
  const generation = useRef(0);
  const value = record && record.owner === userId ? record.value : DEFAULT_WALLPAPER;
  const ready = Boolean(userId && record?.owner === userId);
  useEffect(() => {
    const version = ++generation.current;
    setError('');
    if (!userId) { setRecord(null); return; }
    readChatWallpaper(userId).then(config => {
      if (generation.current === version) setRecord({ owner: userId, value: config });
    }).catch(cause => {
      if (generation.current === version) { setError(cause.message); setRecord({ owner: userId, value: DEFAULT_WALLPAPER }); }
    });
    return () => { generation.current++; };
  }, [userId, attempt]);
  useEffect(() => {
    if (!value.photo) { setUrl(null); return; }
    const objectUrl = URL.createObjectURL(value.photo);
    setUrl({ photo: value.photo, owner: userId, url: objectUrl });
    return () => URL.revokeObjectURL(objectUrl);
  }, [value.photo, userId]);
  const save = useCallback(async config => {
    const version = generation.current;
    const saved = await saveChatWallpaper(userId, config);
    if (generation.current !== version) return false;
    setRecord({ owner: userId, value: saved }); setError('');
    return true;
  }, [userId]);
  return { value, ready, error, save, retry: () => setAttempt(previous => previous + 1), customUrl: url && url.owner === userId && url.photo === value.photo ? url.url : null };
}
