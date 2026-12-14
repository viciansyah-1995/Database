'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import AppIcon from './app-icon.js';
import FinanceService from '../lib/services/finance.service.supabase.js';
import { FINANCE_CATEGORIES, budgetBalance, currentBudgetMonth, financeError, formatRupiah, monthLabel, parseRupiah } from '../lib/finances.js';

const roomName = room => room?.otherProfile?.display_name || room?.otherProfile?.username || room?.fallbackProfile?.display_name || 'Teman chat';
const toForm = entry => entry ? { kind: entry.kind, title: entry.title, amount: String(entry.amount), category: entry.category, notes: entry.notes } : { kind: 'expense', title: '', amount: '', category: 'Belanja', notes: '' };

function EntryEditor({ budgetId, entry, onClose, onSaved }) {
  const dialog = useRef(null);
  const titleInput = useRef(null);
  const draftId = useRef(null);
  const alive = useRef(true);
  const saving = useRef(false);
  const [original, setOriginal] = useState(entry);
  const [form, setForm] = useState(() => toForm(entry));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conflicted, setConflicted] = useState(false);
  useEffect(() => {
    alive.current = true;
    if (!draftId.current) draftId.current = crypto.randomUUID();
    dialog.current.showModal(); titleInput.current?.focus();
    return () => { alive.current = false; };
  }, []);
  async function save(event) {
    event.preventDefault();
    if (saving.current || conflicted) return;
    saving.current = true; setBusy(true); setError('');
    try {
      await FinanceService.saveEntry(budgetId, form, original, draftId.current);
      if (alive.current) onSaved(original ? 'Pos sudah diperbarui.' : 'Pos baru masuk ke rencana kalian.');
    } catch (cause) {
      if (alive.current) { setError(financeError(cause)); setConflicted(cause?.code === 'FINANCE_CONFLICT'); }
    } finally { saving.current = false; if (alive.current) setBusy(false); }
  }
  async function latest() {
    if (saving.current) return;
    saving.current = true; setBusy(true);
    try {
      const row = await FinanceService.entry(budgetId, original.id);
      if (!alive.current) return;
      if (!row) { onSaved('Pos ini sudah dihapus temanmu. Daftar diperbarui.'); return; }
      setOriginal(row); setForm(toForm(row)); setConflicted(false); setError(''); titleInput.current?.focus();
    } catch (cause) { if (alive.current) setError(financeError(cause)); }
    finally { saving.current = false; if (alive.current) setBusy(false); }
  }
  const field = key => ({ value: form[key], onChange: event => setForm(previous => ({ ...previous, [key]: event.target.value })) });
  let preview = '';
  try { preview = form.amount ? formatRupiah(parseRupiah(form.amount)) : ''; } catch { /* Show validation on submit. */ }
  return <dialog ref={dialog} className="finance-dialog" aria-labelledby="finance-editor-title" onClose={onClose} onCancel={event => { if (saving.current) event.preventDefault(); }}>
    <header className="finance-dialog-heading"><h2 id="finance-editor-title">{entry ? 'Ubah pos' : 'Tambah pos'}</h2>
      <button type="button" className="icon-button" aria-label="Tutup formulir pos" disabled={busy} onClick={() => dialog.current.close()}><AppIcon name="close" /></button></header>
    <form className="finance-form" onSubmit={save} aria-busy={busy} aria-describedby={error ? 'finance-entry-error' : undefined}>
      <fieldset disabled={busy}>
        <legend className="sr-only">Detail pos keuangan</legend>
        <div className="finance-kind" role="group" aria-label="Jenis pos">{[['expense', 'Pengeluaran'], ['income', 'Pemasukan']].map(([kind, label]) => <button type="button" key={kind} aria-pressed={form.kind === kind} onClick={() => setForm(previous => ({ ...previous, kind, category: FINANCE_CATEGORIES[kind][0] }))}>{label}</button>)}</div>
        <label>Nama pos<input ref={titleInput} required maxLength={120} placeholder={form.kind === 'income' ? 'Contoh: Gaji bulan ini' : 'Contoh: Belanja mingguan'} {...field('title')} /></label>
        <label>Nominal (Rp)<input required inputMode="numeric" maxLength={20} placeholder="0" aria-describedby="finance-amount-help" {...field('amount')} /></label>
        <small id="finance-amount-help">{preview || 'Rupiah bulat. Contoh: 150000 atau 150.000.'}</small>
        <label>Kategori<select {...field('category')}>{FINANCE_CATEGORIES[form.kind].map(category => <option key={category}>{category}</option>)}</select></label>
        <label>Catatan <span className="finance-optional">opsional</span><textarea rows={3} maxLength={500} placeholder="Biar kita sama-sama ingat…" {...field('notes')} /></label>
      </fieldset>
      {error && <p id="finance-entry-error" className="finance-error" role="alert">{error}</p>}
      {conflicted && <button type="button" className="btn btn-secondary" disabled={busy} onClick={latest}>Muat versi terbaru</button>}
      <div className="finance-actions"><button className="btn btn-primary" disabled={busy || conflicted}>{busy ? 'Menyimpan…' : 'Simpan pos'}</button><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => dialog.current.close()}>Batal</button></div>
    </form>
  </dialog>;
}

function RemoveEntry({ entry, budgetId, onClose, onRemoved }) {
  const dialog = useRef(null);
  const alive = useRef(true);
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conflicted, setConflicted] = useState(false);
  useEffect(() => { alive.current = true; dialog.current.showModal(); return () => { alive.current = false; }; }, []);
  async function remove() {
    if (saving.current || conflicted) return;
    saving.current = true; setBusy(true);
    try { await FinanceService.removeEntry(budgetId, entry); if (alive.current) onRemoved('Pos sudah dihapus. Total ikut diperbarui.'); }
    catch (cause) { if (alive.current) { setError(financeError(cause)); setConflicted(cause?.code === 'FINANCE_CONFLICT'); } }
    finally { saving.current = false; if (alive.current) setBusy(false); }
  }
  return <dialog ref={dialog} className="finance-dialog finance-confirm" aria-labelledby="finance-delete-title" onClose={onClose} onCancel={event => { if (saving.current) event.preventDefault(); }}>
    <h2 id="finance-delete-title">Hapus pos ini?</h2><p><strong>{entry.title}</strong> · {formatRupiah(entry.amount)}</p><p>Pos akan dihapus dari rencana kalian berdua.</p>
    {error && <p className="finance-error" role="alert">{error}</p>}
    <div className="finance-actions"><button className="btn btn-secondary" autoFocus disabled={busy} onClick={() => dialog.current.close()}>Batal</button>
      {conflicted ? <button className="btn btn-primary" onClick={() => onRemoved('Daftar diperbarui. Periksa pos terbaru sebelum menghapus.')}>Muat daftar terbaru</button> : <button className="btn finance-danger" disabled={busy} onClick={remove}>{busy ? 'Menghapus…' : 'Hapus pos'}</button>}</div>
  </dialog>;
}

function BudgetDetail({ budget, room, userId, onBack, onChat, initialNotice }) {
  const [snapshot, setSnapshot] = useState(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(initialNotice || '');
  const [editor, setEditor] = useState(null);
  const [removing, setRemoving] = useState(null);
  const request = useRef(null);
  const addButton = useRef(null);
  const heading = useRef(null);
  const returnFocus = useRef(null);
  const reload = useCallback(async (quiet = false) => {
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    if (!quiet) setLoading(true);
    try {
      const data = await FinanceService.snapshot(budget.id, page, controller.signal);
      if (controller.signal.aborted) return;
      const lastPage = Math.max(0, Math.ceil(data.entry_count / 50) - 1);
      if (page > lastPage) { setPage(lastPage); return; }
      setSnapshot(data); setError('');
    } catch (cause) { if (!controller.signal.aborted) setError(financeError(cause)); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }, [budget.id, page]);
  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    reload();
    const refresh = () => { if (document.visibilityState === 'visible') reload(true); };
    const timer = setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh); window.addEventListener('online', refresh);
    return () => { request.current?.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('online', refresh); };
  }, [reload]);
  function closeEditor() { setEditor(null); requestAnimationFrame(() => (returnFocus.current?.isConnected ? returnFocus.current : addButton.current)?.focus()); }
  function changed(message) {
    setEditor(null); setRemoving(null); setNotice(message);
    if (page) setPage(0); else reload(true);
    requestAnimationFrame(() => addButton.current?.focus());
  }
  const balance = snapshot ? budgetBalance(snapshot) : 0n;
  return <section className="finance-page">
    <button type="button" className="finance-back" onClick={onBack}>← Semua rencana</button>
    <header className="finance-intro"><p className="finance-eyebrow">RENCANA KITA</p><h2 ref={heading} tabIndex={-1}>{budget.name}</h2><p>{monthLabel(budget.month)} · Bersama {roomName(room)}</p><small>Kalian berdua bisa menambah dan mengubah setiap pos.</small></header>
    {error && <div className="finance-error" role="alert"><p>{error}</p><button className="btn btn-secondary" disabled={loading} onClick={() => reload()}>Coba lagi</button>{snapshot && <small>Angka di bawah adalah data terakhir yang berhasil dimuat.</small>}</div>}
    {snapshot && <section className="finance-summary" aria-label="Ringkasan rencana bulanan">
      <div className={`finance-balance ${balance < 0n ? 'finance-over' : ''}`}><span>{balance < 0n ? 'Kurang anggaran' : 'Sisa untuk kita'}</span><strong>{formatRupiah(balance < 0n ? -balance : balance)}</strong><small>{balance < 0n ? 'Alokasi pengeluaran melebihi pemasukan.' : snapshot.entry_count ? 'Pemasukan dikurangi seluruh alokasi pengeluaran.' : 'Mulai dengan pemasukan, lalu bagi ke kebutuhan kalian.'}</small></div>
      <dl className="finance-totals"><div><dt>Pemasukan</dt><dd>{formatRupiah(snapshot.income)}</dd></div><div><dt>Alokasi pengeluaran</dt><dd>{formatRupiah(snapshot.expense)}</dd></div></dl>
    </section>}
    <div className="finance-toolbar"><button ref={addButton} className="btn btn-primary" disabled={!snapshot} onClick={event => { returnFocus.current = event.currentTarget; setEditor({ entry: null }); setNotice(''); }}>+ Tambah pos</button><button className="icon-button" aria-label="Perbarui rencana" title="Perbarui rencana" disabled={loading} onClick={() => reload()}><AppIcon name="refresh" /></button>{room && <button className="icon-button" aria-label="Buka chat bersama" title="Buka chat" onClick={() => onChat(room)}><AppIcon name="chats" /></button>}</div>
    {notice && <p className="finance-notice" role="status">{notice}</p>}
    {loading && <p className="finance-loading" role="status">Memuat rencana…</p>}
    {snapshot && <>
      <div className="finance-list-heading"><h3>Pos bulan ini</h3><span>{snapshot.entry_count} pos · total semua halaman</span></div>
      {!snapshot.entry_count && <div className="finance-empty"><AppIcon name="finances" size={28} /><h3>Mau mulai dari mana?</h3><p>Catat pemasukan kalian, lalu susun kebutuhan bulan ini satu per satu.</p></div>}
      <ul className="finance-entries" aria-busy={loading}>{snapshot.entries.map(entry => <li key={entry.id} className="finance-entry">
        <div className="finance-entry-head"><span className={`finance-entry-kind finance-kind-${entry.kind}`}>{entry.kind === 'income' ? 'Pemasukan' : 'Pengeluaran'}</span><span>{entry.category}</span></div>
        <div className="finance-entry-main"><h4>{entry.title}</h4><strong>{formatRupiah(entry.amount)}</strong></div>
        {entry.notes && <p className="finance-entry-note">{entry.notes}</p>}
        <div className="finance-entry-footer"><small>{entry.revision > 1 ? 'Diubah' : 'Ditambahkan'} {entry.updated_by === userId ? 'kamu' : roomName(room)}</small><div>
          <button className="finance-text-button" aria-label={`Ubah ${entry.title}`} onClick={event => { returnFocus.current = event.currentTarget; setEditor({ entry }); }}>Ubah</button>
          <button className="finance-text-button" aria-label={`Hapus ${entry.title}`} onClick={event => { returnFocus.current = event.currentTarget; setRemoving(entry); }}>Hapus</button>
        </div></div>
      </li>)}</ul>
      {snapshot.entry_count > 50 && <nav className="finance-pagination" aria-label="Halaman pos keuangan"><button className="btn btn-secondary" disabled={!page || loading} onClick={() => setPage(value => value - 1)}>Sebelumnya</button><span>{page + 1} / {Math.ceil(snapshot.entry_count / 50)}</span><button className="btn btn-secondary" disabled={(page + 1) * 50 >= snapshot.entry_count || loading} onClick={() => setPage(value => value + 1)}>Berikutnya</button></nav>}
    </>}
    {editor && <EntryEditor budgetId={budget.id} entry={editor.entry} onClose={closeEditor} onSaved={changed} />}
    {removing && <RemoveEntry budgetId={budget.id} entry={removing} onClose={() => { setRemoving(null); requestAnimationFrame(() => returnFocus.current?.focus()); }} onRemoved={changed} />}
  </section>;
}

export default function Finances({ userId, rooms, roomsLoading, roomsError, onRefreshRooms, onChat }) {
  const [budgets, setBudgets] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ chatId: '', month: currentBudgetMonth(), name: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(null);
  const alive = useRef(true);
  const saving = useRef(false);
  const createButton = useRef(null);
  const createInput = useRef(null);
  const returnFocus = useRef(null);
  const directRooms = rooms.filter(item => item.chat?.type === 'direct');
  const load = useCallback(async (before = null) => {
    request.current?.abort(); const controller = new AbortController(); request.current = controller; setLoading(true);
    try {
      const data = await FinanceService.list(before, controller.signal);
      if (controller.signal.aborted) return;
      setBudgets(previous => before ? [...previous, ...data.rows.filter(row => !previous.some(item => item.id === row.id))] : data.rows); setCursor(data.cursor); setError('');
    } catch (cause) { if (!controller.signal.aborted) setError(financeError(cause)); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }, []);
  useEffect(() => { alive.current = true; load(); return () => { alive.current = false; request.current?.abort(); }; }, [load]);
  useEffect(() => { if (creating) createInput.current?.focus(); }, [creating]);
  async function create(event) {
    event.preventDefault(); if (saving.current) return;
    saving.current = true; setBusy(true); setError('');
    try {
      const result = await FinanceService.create(form.chatId, form.month, form.name);
      if (!alive.current) return;
      setCreating(false); setSelected(result); load();
    } catch (cause) { if (alive.current) setError(financeError(cause)); }
    finally { saving.current = false; if (alive.current) setBusy(false); }
  }
  if (selected) return <BudgetDetail key={selected.budget.id} budget={selected.budget} userId={userId} room={rooms.find(item => item.chat.id === selected.budget.chat_id)} onChat={onChat}
    initialNotice={selected.existing ? 'Rencana bulan ini sudah ada. Lanjut susun bareng di sini.' : ''} onBack={() => { setSelected(null); load(); requestAnimationFrame(() => (returnFocus.current?.isConnected ? returnFocus.current : createButton.current)?.focus()); }} />;
  return <section className="finance-page">
    <header className="finance-intro"><p className="finance-eyebrow">SATU BULAN, KITA ATUR BERSAMA</p><h2>Keuangan kita</h2><p>Bagi kebutuhan, sisihkan untuk mimpi, dan susun rencana yang terasa pas buat kalian.</p></header>
    <div className="finance-toolbar"><button ref={createButton} className="btn btn-primary" disabled={busy} onClick={() => { setCreating(true); setError(''); setForm(previous => ({ ...previous, chatId: directRooms.length === 1 ? directRooms[0].chat.id : previous.chatId })); }}>+ Rencana bulanan</button><button className="icon-button" aria-label="Perbarui daftar rencana" disabled={loading || busy} onClick={() => load()}><AppIcon name="refresh" /></button></div>
    {creating && <form className="finance-form finance-create" onSubmit={create} aria-describedby={error ? 'finance-list-error' : undefined}>
      <h3>Mulai rencana baru</h3><fieldset disabled={busy}><legend className="sr-only">Rencana bulanan bersama</legend>
        <label>Bersama siapa?<select ref={createInput} required value={form.chatId} onChange={event => setForm({ ...form, chatId: event.target.value })}><option value="">Pilih teman chat</option>{directRooms.map(room => <option key={room.chat.id} value={room.chat.id}>{roomName(room)}</option>)}</select></label>
        {roomsLoading ? <small role="status">Memuat teman chat…</small> : roomsError ? <p className="finance-error">Daftar teman belum termuat. <button type="button" className="finance-text-button" onClick={onRefreshRooms}>Coba lagi</button></p> : !directRooms.length && <p className="finance-muted">Mulai percakapan di menu Contact dulu, lalu buat rencana bersama di sini.</p>}
        <label>Untuk bulan<input type="month" required min="2000-01" max="2100-12" value={form.month} onChange={event => setForm({ ...form, month: event.target.value })} /></label>
        <label>Nama rencana <span className="finance-optional">opsional</span><input maxLength={80} placeholder="Contoh: Bulan ini, kita lebih rapi" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
        <small>Satu rencana per bulan untuk kalian berdua. Kalau sudah ada, kami buka rencana yang sama.</small>
      </fieldset>
      <div className="finance-actions"><button className="btn btn-primary" disabled={busy || roomsLoading || roomsError || !form.chatId}>{busy ? 'Membuat…' : 'Mulai susun'}</button><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { setCreating(false); setError(''); createButton.current?.focus(); }}>Batal</button></div>
    </form>}
    {error && <div id="finance-list-error" className="finance-error" role="alert"><p>{error}</p>{!creating && <button className="btn btn-secondary" disabled={loading} onClick={() => load()}>Coba lagi</button>}</div>}
    {loading && <p className="finance-loading" role="status">Memuat rencana…</p>}
    {!loading && !error && !budgets.length && !creating && <div className="finance-empty"><AppIcon name="finances" size={32} /><h3>Rencana kecil, langkah bareng</h3><p>Mulai dari pemasukan dan kebutuhan bulan ini. Totalnya kami hitungkan otomatis.</p></div>}
    <ul className="finance-budget-list">{budgets.map(budget => <li key={budget.id}><button className="finance-budget-row" onClick={event => { returnFocus.current = event.currentTarget; setSelected({ budget }); }}><span className="finance-budget-month">{monthLabel(budget.month)}</span><strong>{budget.name}</strong><span>Bersama {roomName(rooms.find(room => room.chat.id === budget.chat_id))}</span><AppIcon name="chevron" size={18} /></button></li>)}</ul>
    {cursor && <button className="btn btn-secondary" disabled={loading || busy} onClick={() => load(cursor)}>Rencana sebelumnya</button>}
  </section>;
}
