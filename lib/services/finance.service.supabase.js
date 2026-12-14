import getSupabaseClient from '../supabase/client.js';
import { entryValues, validBudgetMonth, monthLabel } from '../finances.js';

function conflict() {
  return Object.assign(new Error('Pos ini sudah diubah atau dihapus temanmu. Muat versi terbaru sebelum melanjutkan.'), { code: 'FINANCE_CONFLICT' });
}
export default class FinanceService {
  static async list(before = null, signal) {
    let query = getSupabaseClient().from('monthly_budgets').select('*').order('month', { ascending: false }).order('id', { ascending: false }).limit(21);
    if (before) query = query.or(`month.lt.${before.month},and(month.eq.${before.month},id.lt.${before.id})`);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw error;
    return { rows: data.slice(0, 20), cursor: data.length > 20 ? data[19] : null };
  }
  static async create(chatId, month, name) {
    if (!validBudgetMonth(month)) throw new Error('Pilih bulan antara Januari 2000 dan Desember 2100.');
    const title = name.trim() || `Rencana ${monthLabel(month)}`;
    if (title.length > 80) throw new Error('Nama rencana maksimal 80 karakter.');
    const client = getSupabaseClient();
    const { data, error } = await client.from('monthly_budgets').insert({ chat_id: chatId, month: `${month}-01`, name: title }).select().single();
    if (error?.code === '23505') {
      const existing = await client.from('monthly_budgets').select('*').eq('chat_id', chatId).eq('month', `${month}-01`).single();
      if (existing.error) throw existing.error;
      return { budget: existing.data, existing: true };
    }
    if (error) throw error;
    return { budget: data, existing: false };
  }
  static async snapshot(budgetId, page = 0, signal) {
    let query = getSupabaseClient().rpc('monthly_budget_snapshot', { p_budget_id: budgetId, p_page: page });
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw error;
    if (!data) throw new Error('Rencana ini sudah tidak tersedia untuk akunmu.');
    return data;
  }
  static async entry(budgetId, entryId) {
    const { data, error } = await getSupabaseClient().from('budget_entries').select('*').eq('budget_id', budgetId).eq('id', entryId).maybeSingle();
    if (error) throw error;
    return data;
  }
  static async saveEntry(budgetId, form, original = null, draftId = null) {
    const values = entryValues(form);
    const client = getSupabaseClient();
    const query = original
      ? client.from('budget_entries').update(values).eq('budget_id', budgetId).eq('id', original.id).eq('revision', original.revision)
      : client.from('budget_entries').insert({ ...values, budget_id: budgetId, id: draftId || crypto.randomUUID() });
    const { data, error } = await query.select().maybeSingle();
    if (!original && draftId && error?.code === '23505') {
      // A retried request may already have committed. Never insert a second copy.
      const existing = await this.entry(budgetId, draftId);
      if (existing) return existing;
    }
    if (error) throw error;
    if (!data) throw conflict();
    return data;
  }
  static async removeEntry(budgetId, original) {
    const { data, error } = await getSupabaseClient().from('budget_entries').delete().eq('budget_id', budgetId)
      .eq('id', original.id).eq('revision', original.revision).select('id');
    if (error) throw error;
    if (!data?.length) throw conflict();
  }
}
