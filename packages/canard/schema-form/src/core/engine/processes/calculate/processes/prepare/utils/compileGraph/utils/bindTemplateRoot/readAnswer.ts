import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Read an answer of the place where it is decided, without an occurrence that holds it (`getAnswerGate`). Enough for a
 * condition that only waits for the answer.
 * @param unit - The template; its graph gains an external at the first use.
 * @param question - The index of the question.
 * @returns The placeholder of the external, for a list among the holders of the unit (`CompileUnit.holders`).
 */
export function readAnswer({ graph }: CompileUnit, question: number): number {
  const reads = (graph.answerReads ??= new Map<number, number>());
  for (const [external, asked] of reads)
    if (asked === question) return -(external + 2);
  const external = graph.externals.push(-1) - 1;
  reads.set(external, question);
  return -(external + 2);
}
