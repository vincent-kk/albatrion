import type { CompileUnit } from '../../../../../types/compileUnit';
import { isJoinedGate } from '../../compileSelectionField/isJoinedGate';
import { createSupplyReader } from '../../createSupplyReader';
import type { Questions } from './createQuestions';

/**
 * Find for each question over several ways the ones whose answer is never yes without its own (`CompileUnit.answersBehind`).
 * @param unit - The unit that uses the template, whose own answers can follow from each other.
 * @param asked - What each question stands for.
 * @returns The questions by those that follow from them, or undefined where none does.
 */
export function relateAnswers(
  { answersBehind }: Pick<CompileUnit, 'answersBehind'>,
  { gatesByQuestion }: Pick<Questions, 'gatesByQuestion'>,
): CompileUnit['answersBehind'] {
  const behind = [...gatesByQuestion].flatMap(([question, gates]) => {
    if (!gates.some(isJoinedGate)) return [];
    const isSupplied = createSupplyReader([gates], answersBehind);
    const found = [...gatesByQuestion.keys()].filter(
      (other) => other !== question && isSupplied(gatesByQuestion.get(other)!),
    );
    return found.length > 0 ? [[question, found] as const] : [];
  });
  return behind.length > 0 ? new Map(behind) : undefined;
}
