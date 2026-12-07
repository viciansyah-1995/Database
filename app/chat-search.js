'use client';
import { useEffect, useRef, useState } from 'react';
import ChatService from '../lib/services/chat.service.supabase.js';
import AppIcon from './app-icon.js';

export default function ChatSearch({ chatId, onClose, onSelect }) {
  const dialog = useRef(null);
  const input = useRef(null);
  const request = useRef(null);
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [rows, setRows] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    dialog.current.showModal();
    input.current?.focus();
    return () => request.current?.abort();
  }, []);
  async function search(before = null) {
    const term = query.trim();
    if (!term) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true); setError(''); setSubmitted(term);
    if (!before) { setRows([]); setCursor(null); }
    try {
      const result = await ChatService.searchMessages(chatId, term, before, controller.signal);
      if (controller.signal.aborted) return;
      if (!result.success) throw result.error;
      setRows(previous => before ? [...previous, ...result.data] : result.data);
      setCursor(result.olderCursor);
    } catch {
      if (!controller.signal.aborted) setError('Pencarian gagal. Coba lagi.');
    } finally { if (!controller.signal.aborted) setLoading(false); }
  }
  return <dialog ref={dialog} className="chat-media-dialog chat-search-dialog" aria-labelledby="chat-search-title" onClose={onClose}>
    <header className="chat-header"><h3 id="chat-search-title">Cari di percakapan</h3>
      <button type="button" className="icon-button" aria-label="Tutup pencarian" onClick={() => dialog.current.close()}><AppIcon name="close" /></button>
    </header>
    <form className="room-search-form" role="search" onSubmit={event => { event.preventDefault(); search(); }}>
      <input ref={input} type="search" autoFocus aria-label="Cari pesan" placeholder="Ingat kata apa?" maxLength={200} value={query} onChange={event => {
        request.current?.abort(); setLoading(false); setQuery(event.target.value); setSubmitted(''); setRows([]); setCursor(null); setError('');
      }} />
      <button type="submit" className="icon-button" aria-label="Cari" disabled={!query.trim()}><AppIcon name="search" /></button>
    </form>
    <div className="room-search-results" aria-busy={loading}>
      {!submitted && <p className="empty-state">Cari kata atau potongan cerita di chat ini.</p>}
      {rows.map(message => <button key={message.id} className="room-search-result" onClick={() => { dialog.current.close(); onSelect(message.id); }}>
        <span>{message.content}</span><time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</time>
      </button>)}
      {loading && <p role="status">Mencari pesan…</p>}
      {error && <p role="alert">{error} <button className="btn btn-secondary" onClick={() => search(cursor)}>Coba lagi</button></p>}
      {submitted && !loading && !error && !rows.length && <p className="empty-state">Belum ketemu. Coba kata lain, ya.</p>}
      {cursor && !error && <button className="btn btn-secondary" disabled={loading} onClick={() => search(cursor)}>Hasil sebelumnya</button>}
    </div>
  </dialog>;
}
