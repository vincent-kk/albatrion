import type { InputMemo } from '../../types/inputMemo';

/** Keep an answer that the current input uses. The first one of an input that finds the memo full forgets. */
export function keepMemo<Answer>(
  memo: InputMemo<Answer>,
  key: string,
  answer: Answer,
): void {
  const { limit, inputs, entries } = memo;
  if (entries.size >= limit && memo.sweptAt !== inputs.count) {
    memo.sweptAt = inputs.count;
    for (const [name, { usedAt }] of entries)
      if (usedAt < inputs.count - 2) entries.delete(name);
  }
  entries.set(key, { answer, usedAt: inputs.count });
}
