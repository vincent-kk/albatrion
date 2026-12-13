import type { SolveJournalDraft } from '../../../../types/projectionState';

/**
 * Journal a lifetime's first publication at a directory position it changes. The caller calls it
 * only where the publication writes an order entry or extends past the predecessor's live range,
 * so the journal reads no unchanged row.
 * @param journal - The running Solve's journal
 * @param pointer - Canonical pointer of the published occurrence
 * @param isEntered - Whether the predecessor directory held no address for its lifetime
 */
export function journalPublication(
  journal: SolveJournalDraft,
  pointer: string,
  isEntered: boolean,
): void {
  if (isEntered) journal.entered.add(pointer);
  else journal.moved.add(pointer);
}
