// Preserve a continuous timeline when navigating to an older search/reply target.
export async function loadHistoryToMessage({ messageId, messages, cursor, getPage, signal }) {
  let nextCursor = cursor;
  const added = [];
  const seen = new Set(messages.map(row => row.id));
  const cursors = new Set();
  while (!seen.has(messageId) && nextCursor) {
    signal.throwIfAborted();
    const key = `${nextCursor.created_at}/${nextCursor.id}`;
    if (cursors.has(key)) throw new Error('Riwayat tidak bergerak. Coba lagi.');
    cursors.add(key);
    const result = await getPage(nextCursor);
    signal.throwIfAborted();
    if (!result.success) throw result.error;
    for (const row of result.data) if (!seen.has(row.id)) { seen.add(row.id); added.push(row); }
    nextCursor = result.olderCursor;
  }
  return { found: seen.has(messageId), added, cursor: nextCursor };
}
