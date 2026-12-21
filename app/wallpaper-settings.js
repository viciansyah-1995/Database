'use client';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_WALLPAPER, WALLPAPER_CHOICES } from '../lib/chat-wallpaper.js';
import { compressMomentPhoto } from '../lib/compress-moment-photo.js';
import ChatWallpaper from './chat-wallpaper.js';

export default function WallpaperSettings({ wallpaper, defaultUrl, onBack }) {
  const [draft, setDraft] = useState(wallpaper.value);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const heading = useRef(null);
  const upload = useRef(null);
  const photoRequest = useRef(0);
  const saving = useRef(false);
  const alive = useRef(true);
  useEffect(() => { heading.current?.focus(); alive.current = true; return () => { alive.current = false; photoRequest.current++; }; }, []);
  useEffect(() => { setDraft(wallpaper.value); }, [wallpaper.value]);
  useEffect(() => {
    if (!draft.photo) { setPreview(null); return; }
    const url = URL.createObjectURL(draft.photo); setPreview({ photo: draft.photo, url });
    return () => URL.revokeObjectURL(url);
  }, [draft.photo]);
  async function pickPhoto(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    const request = ++photoRequest.current;
    setCompressing(true); setError(''); setNotice('');
    try {
      const photo = await compressMomentPhoto(file);
      if (alive.current && request === photoRequest.current) setDraft(previous => ({ ...previous, kind: 'photo', photo }));
    } catch (cause) { if (alive.current && request === photoRequest.current) setError(cause.message); }
    finally { if (alive.current && request === photoRequest.current) setCompressing(false); }
  }
  async function save(event) {
    event.preventDefault(); if (saving.current || compressing) return;
    saving.current = true; setBusy(true); setError(''); setNotice('');
    try {
      if (await wallpaper.save(draft) && alive.current) setNotice('Wallpaper tersimpan. Buka chat untuk melihatnya.');
    } catch (cause) { if (alive.current) setError(cause.message || 'Wallpaper belum bisa disimpan. Coba lagi.'); }
    finally { saving.current = false; if (alive.current) setBusy(false); }
  }
  const customUrl = preview?.photo === draft.photo ? preview.url : null;
  return <section className="wallpaper-settings theme-settings">
    <button type="button" className="settings-back" onClick={onBack} disabled={busy}>← Pengaturan</button>
    <h2 ref={heading} tabIndex={-1}>Wallpaper chat</h2>
    <p className="settings-description">Atur latar yang nyaman buatmu. Berlaku di semua room untuk akun ini, pada perangkat ini.</p>
    <div className="wallpaper-preview" aria-label="Pratinjau wallpaper chat">
      <ChatWallpaper config={draft} customUrl={customUrl} defaultUrl={defaultUrl} />
      <span className="wallpaper-preview-label">Pratinjau</span>
      <div className="message message-other">Ada cerita hari ini?</div><div className="message message-own">Nanti cerita di sini, ya.</div>
      {draft.kind === 'default' && !defaultUrl && <small>Foto bawaan ditampilkan saat tersedia.</small>}
    </div>
    <form onSubmit={save}>
      <fieldset disabled={busy || compressing || !wallpaper.ready} className="wallpaper-options"><legend>Pilih latar</legend>
        {WALLPAPER_CHOICES.filter(choice => choice.id !== 'photo').map(choice => <label className="wallpaper-choice" key={choice.id}>
          <input type="radio" name="wallpaper-kind" value={choice.id} checked={draft.kind === choice.id} onChange={() => { setDraft(previous => ({ ...previous, kind: choice.id })); setNotice(''); }} />
          <span><strong>{choice.label}</strong><small>{choice.description}</small></span></label>)}
        <label className="wallpaper-choice"><input type="radio" name="wallpaper-kind" value="photo" checked={draft.kind === 'photo'} disabled={!draft.photo} onChange={() => setDraft(previous => ({ ...previous, kind: 'photo' }))} /><span><strong>Foto sendiri</strong><small>{draft.photo ? 'Foto pilihanmu' : 'Pilih foto terlebih dahulu'}</small></span></label>
        <input ref={upload} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif" aria-label="Pilih foto wallpaper" onChange={pickPhoto} />
        <div className="wallpaper-photo-tools"><button type="button" className="btn btn-secondary" onClick={() => upload.current?.click()}>{draft.photo ? 'Ganti foto' : 'Pilih foto'}</button>{draft.photo && <button type="button" className="finance-text-button" onClick={() => setDraft(previous => ({ ...previous, photo: null, kind: previous.kind === 'photo' ? 'default' : previous.kind }))}>Lepas foto</button>}</div>
        <small className="wallpaper-help">Foto dikompres dan disimpan di perangkat ini.</small>
        <label className="wallpaper-opacity">Kekuatan latar <output>{draft.opacity}%</output><input type="range" min="0" max="50" step="5" aria-label="Kekuatan wallpaper" value={draft.opacity} disabled={draft.kind === 'none'} onChange={event => { setDraft(previous => ({ ...previous, opacity: Number(event.target.value) })); setNotice(''); }} /></label>
      </fieldset>
      {!wallpaper.ready && <p role="status">Memuat wallpaper…</p>}
      {compressing && <p role="status">Menyiapkan fotomu…</p>}
      {(error || wallpaper.error) && <div className="finance-error" role="alert"><p>{error || wallpaper.error}</p>{wallpaper.error && <button type="button" className="btn btn-secondary" onClick={wallpaper.retry}>Coba lagi</button>}</div>}
      {notice && <p className="finance-notice" role="status">{notice}</p>}
      <div className="finance-actions"><button className="btn btn-primary" disabled={busy || compressing || !wallpaper.ready}>{busy ? 'Menyimpan…' : 'Simpan wallpaper'}</button><button type="button" className="btn btn-secondary" disabled={busy || compressing} onClick={() => { setDraft({ ...DEFAULT_WALLPAPER }); setNotice(''); setError(''); }}>Atur ulang</button></div>
    </form>
  </section>;
}
