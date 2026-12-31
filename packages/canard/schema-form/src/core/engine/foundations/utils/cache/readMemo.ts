import type { InputMemo } from '../../types/inputMemo';

/** Read an answer, which the current input uses thereby. */
export function readMemo<Answer>(
  { entries, inputs }: InputMemo<Answer>,
  key: string,
): Answer | undefined {
  const entry = entries.get(key);
  if (!entry) return undefined;
  entry.usedAt = inputs.count;
  return entry.answer;
}
