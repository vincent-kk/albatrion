import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import { orderReferenceSettings } from '../../../../../../../foundations/utils/selection/orderReferenceSettings';
import type {
  ContributionInput,
  ExpressionInput,
  FlagsInput,
} from '../../../../../structures/contract/types/graphInput';
import { FLAG } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../types/compileUnit';
import type {
  FieldDraft,
  FieldFacts,
  FlagCells,
} from '../../../../../structures/graph/types/compiledGraph';
import { FAILURE_SUBJECT_FLAG } from '../../../constants/failureSubject';
import { addOccurrence } from './addOccurrence';
import { bindExpression } from './bindExpression';
import { bindProjectionOptions } from './bindProjectionOptions';
import { bindValueRules } from './bindValueRules';
import { bindWatchReads } from './bindWatchReads';
import { canWriteFormula } from './canWriteFormula';
import { readEmptyStart } from './readEmptyStart';

const FLAG_NAMES = [CONTROL_KEY.visible, CONTROL_KEY.readOnly, CONTROL_KEY.disabled] as const;

/** The flag occurrences of a field with no flag expression, shared by every such field. */
const NO_FLAG_CELLS: FlagCells = Object.freeze({
  visible: -1,
  readOnly: -1,
  disabled: -1,
});

/**
 * Bind the rules of one compiled field: its output options, its default (the last facet stating one), its formula
 * (the facet stating `derived`), which also observes the watched paths, and one flag occurrence per flag a facet states as an expression. Refuses, by name, a
 * rule outside the compiled scope.
 * @param unit - The field's unit; sets `defaults`, output options, a template root's `emptyStart`, formulas and reads in its graph, and appends flag occurrences.
 * @param draft - The field's draft.
 * @param id - The field's occurrence.
 * @param contextSlot - The occurrence of the whole form context in the form's unit.
 * @returns The field's complete facts, or the short name of the first unsupported rule.
 */
export function bindFieldRules(
  unit: CompileUnit,
  draft: FieldDraft,
  id: number,
  contextSlot: number,
): FieldFacts | string {
  const { graph } = unit;
  const settings = orderReferenceSettings(draft.facets, (input) => input.referencePriority);
  bindProjectionOptions(graph, id, settings);
  if (id === 0) graph.emptyStart = readEmptyStart(draft.facets);
  const formula = bindValueRules(unit, settings, id);
  if (typeof formula === 'string') return formula;
  const derived = formula?.derived?.expression;
  const isDerived = formula !== undefined && canWriteFormula(formula);
  let watch: ContributionInput['watch'];
  if (isDerived)
    for (const setting of settings)
      if (setting.watch) watch = setting.watch;
  const watched = watch ? bindWatchReads(unit, id, watch, contextSlot) : [];
  if (typeof watched === 'string') return watched;
  const refusal =
    derived &&
    bindExpression(
      unit,
      id,
      { field: id, subject: CONTROL_KEY.derived, expression: derived },
      CONTROL_KEY.derived,
      contextSlot,
      watched,
    );
  if (refusal) return refusal;
  let cells: Record<keyof FlagCells, number> | undefined;
  for (const name of FLAG_NAMES) {
    const expression = readFlagExpression(draft.facets, name);
    if (expression === null) return 'severalFlagExpressions';
    if (expression === undefined) continue;
    const flag = addOccurrence(graph, FLAG, graph.pointer[id], $.Root, -1, 0);
    graph.owner[flag] = id;
    if (name === CONTROL_KEY.visible) graph.flagOf[id] = flag;
    const flagRefusal = bindExpression(
      unit,
      flag,
      { field: id, subject: FAILURE_SUBJECT_FLAG, expression },
      name,
      contextSlot,
    );
    if (flagRefusal) return flagRefusal;
    (cells ??= { visible: -1, readOnly: -1, disabled: -1 })[name] = flag;
  }
  const { edge, selections, kinds, strategy, segments, isRequired, flags } =
    draft;
  return Object.freeze({
    edge,
    selections,
    kinds,
    strategy,
    segments,
    isRequired,
    flags,
    flagCells: cells ? Object.freeze(cells) : NO_FLAG_CELLS,
    isDerived,
  });
}

/** The one expression the facets state for a flag: undefined for none, null for several. */
function readFlagExpression(
  facets: readonly ContributionInput[],
  name: keyof FlagsInput,
): ExpressionInput | null | undefined {
  let found: ExpressionInput | undefined;
  for (const facet of facets) {
    const flag = facet.flags?.[name];
    if (typeof flag !== 'object') continue;
    if (found) return null;
    found = flag;
  }
  return found;
}
