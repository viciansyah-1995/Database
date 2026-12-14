export const FINANCE_CATEGORIES = {
  income: ['Gaji', 'Usaha', 'Bonus', 'Lainnya'],
  expense: ['Belanja', 'Tagihan', 'Transport', 'Makan', 'Tabungan', 'Hiburan', 'Lainnya'],
};
const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
export const formatRupiah = value => rupiah.format(BigInt(value || 0));
export function currentBudgetMonth(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
export function monthLabel(value) {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
}
export function validBudgetMonth(value) {
  return /^(20\d\d|2100)-(0[1-9]|1[0-2])$/.test(value);
}
export function parseRupiah(value) {
  // Whole rupiah; dots are optional Indonesian thousands separators.
  const input = String(value).trim();
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(input)) throw new Error('Isi nominal rupiah bulat, misalnya 150000 atau 150.000.');
  const amount = BigInt(input.replaceAll('.', ''));
  if (amount < 1n || amount > 999999999999n) throw new Error('Nominal harus antara Rp1 dan Rp999.999.999.999.');
  return amount.toString();
}
export function entryValues(form) {
  const title = form.title.trim();
  const notes = form.notes.trim();
  if (!title || title.length > 120) throw new Error('Isi nama pos, maksimal 120 karakter.');
  if (!FINANCE_CATEGORIES[form.kind]?.includes(form.category)) throw new Error('Pilih kategori yang sesuai dengan jenis pos.');
  if (notes.length > 500) throw new Error('Catatan maksimal 500 karakter.');
  return { kind: form.kind, title, category: form.category, amount: parseRupiah(form.amount), notes };
}
export function budgetBalance(snapshot) {
  return BigInt(snapshot.income) - BigInt(snapshot.expense);
}
export function financeError(error) {
  if (['42P01', '42703', 'PGRST202', 'PGRST205'].includes(error?.code)) return 'Keuangan bersama belum siap. Coba lagi nanti, ya.';
  if (error?.code === '42501') return 'Rencana ini hanya bisa dibuka oleh dua peserta room.';
  return error instanceof Error ? error.message : 'Belum bisa memuat rencana. Periksa koneksi lalu coba lagi.';
}
