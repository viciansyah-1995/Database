'use client';
import { useEffect, useRef, useState } from 'react';
import AppIcon from './app-icon.js';

export default function MessageCopyButton({ text }) {
  const [status, setStatus] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  return <span className="message-copy">
    <button type="button" className="message-action" aria-label="Salin pesan" title="Salin pesan" onClick={async () => {
      try {
        await navigator.clipboard.writeText(text);
        setStatus('Pesan disalin');
      } catch { setStatus('Gagal menyalin. Pilih teks lalu salin secara manual.'); }
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setStatus(''), 3500);
    }}><AppIcon name={status === 'Pesan disalin' ? 'check' : 'copy'} size={16} /></button>
    {status && <span className="copy-status" role="status">{status}</span>}
  </span>;
}
