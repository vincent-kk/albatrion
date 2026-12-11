import { FLAG, LEAF } from '../../../../constants/occurrenceKinds';
import type { FailureSink, FieldDraft, FieldFacts, FlagCells } from '../../../../types/compiledForm';
import type { Graph } from '../../../../types/graph';
import type { ContributionInput, ExpressionInput, FlagsInput } from '../../../../../types/engineContract/formInput';
import { addOccurrence } from './addOccurrence';
import { bindExpression } from './bindExpression';

const FLAG_NAMES = ['visible', 'readOnly', 'disabled'] as const;

/** The flag occurrences of a field with no flag expression, shared by every such field. */
const NO_FLAG_CELLS: FlagCells = Object.freeze({ visible: -1, readOnly: -1, disabled: -1 });

/**
 * Bind the rules of one compiled field (MODEL 112, 116, 122): its default (the last facet stating one), its formula
 * (the facet stating `derived`) and one flag occurrence per flag a facet states as an expression. Refuses, by name, a
 * rule outside the compiled scope.
 * @param g - The graph; sets `defaults`, formulas and reads, and appends flag occurrences.
 * @param draft - The field's draft.
 * @param id - The field's occurrence.
 * @param contextSlot - The occurrence of the whole form context.
 * @param failures - The sink the bound formulas record into.
 * @returns The field's complete facts, or the short name of the first unsupported rule.
 */
export function bindFieldRules(g: Graph, draft: FieldDraft, id: number, contextSlot: number, failures: FailureSink): FieldFacts | string {
  let fallback: { readonly value: unknown } | undefined;
  let derived: ExpressionInput | undefined;
  for (const facet of draft.facets) {
    if (facet.default) fallback = facet.default;
    if (facet.derived && derived) return 'severalDerived';
    if (facet.derived) derived = facet.derived.expression;
  }
  const isLeaf = g.kind[id] === LEAF;
  if (fallback?.value !== undefined && !isLeaf) return 'containerDefault';
  if (fallback?.value !== undefined && derived) return 'derivedWithDefault';
  if (derived && !isLeaf) return 'derivedContainer';
  if (fallback?.value !== undefined) g.defaults[id] = fallback.value;
  if (derived && !bindExpression(g, id, { field: id, subject: 'derived', expression: derived }, contextSlot, failures)) return 'dependency';
  let cells: Record<keyof FlagCells, number> | undefined;
  for (const name of FLAG_NAMES) {
    const expression = readFlagExpression(draft.facets, name);
    if (expression === null) return 'severalFlagExpressions';
    if (expression === undefined) continue;
    const flag = addOccurrence(g, FLAG, g.pointer[id], '', -1, 0);
    g.owner[flag] = id;
    if (name === 'visible') g.flagOf[id] = flag;
    if (!bindExpression(g, flag, { field: id, subject: 'flag', expression }, contextSlot, failures)) return 'dependency';
    (cells ??= { visible: -1, readOnly: -1, disabled: -1 })[name] = flag;
  }
  const { edge, selections, kinds, strategy, segments, isRequired, flags } = draft;
  return Object.freeze({
    edge, selections, kinds, strategy, segments, isRequired, flags,
    flagCells: cells ? Object.freeze(cells) : NO_FLAG_CELLS, isDerived: derived !== undefined,
  });
}

/** The one expression the facets state for a flag: undefined for none, null for several. */
function readFlagExpression(facets: readonly ContributionInput[], name: keyof FlagsInput): ExpressionInput | null | undefined {
  let found: ExpressionInput | undefined;
  for (const facet of facets) {
    const flag = facet.flags?.[name];
    if (typeof flag !== 'object') continue;
    if (found) return null;
    found = flag;
  }
  return found;
}
