import { CONTEXT } from '../../constants/occurrenceKinds';
import type { CompiledForm, FieldFacts } from '../../types/compiledForm';
import type { CompileUnit, PendingArray } from '../../types/compileUnit';
import type { Graph } from '../../types/graph';
import type { FormInput } from '../../../types/engineContract/formInput';
import { finalize } from './finalize';
import { addOccurrence } from './compileFormInput/utils/addOccurrence';
import { bindFieldRules } from './compileFormInput/utils/bindFieldRules';
import { compileField } from './compileFormInput/utils/compileField';
import { compileTemplates } from './compileFormInput/utils/compileTemplates';
import { createGraph } from './compileFormInput/utils/createGraph';
import { markArraysBelow } from './compileFormInput/utils/markArraysBelow';
import { classifyRankingRefusal } from './compileFormInput/utils/classifyRankingRefusal';

/**
 * Compile a form's static graph from the contract's `FormInput` alone: the fields in layout
 * preorder from the root edge, the item and prefix templates of every array outermost first, one occurrence for the
 * whole form context, then each unit's default, formula and flag expressions (outermost first, so a template reads an
 * enclosing field through final counts), and `finalize` for readers, ranks and loops of the graph and its templates.
 * The compiled scope: objects, arrays with item and prefix templates, and scalars with `default`, `derived`, the
 * presentation flags and `required`; no gate, virtual group, reference or handler.
 * @param input - The form's static input.
 * @returns The compiled form, or the short name of the first feature outside the compiled scope.
 */
export function compileFormInput(input: FormInput): CompiledForm | string {
  const root: CompileUnit = { g: createGraph(), drafts: [], parent: null, array: -1, sink: { causes: new Map(), sites: new Map() }, holders: [], cells: new Map() };
  const units = [root];
  const pending: PendingArray[] = [];
  let feature = compileField(root, input.root, -1, undefined, pending);
  for (let i = 0; feature === undefined && i < pending.length; i++) feature = compileTemplates(pending[i], units, pending);
  if (feature !== undefined) return feature;
  const contextSlot = addOccurrence(root.g, CONTEXT, '', '@', -1, 0);
  root.g.contextSlots.push(['@', contextSlot]);
  const facts = new Map<Graph, readonly FieldFacts[]>();
  const arraysBelow = new Map<Graph, readonly boolean[]>();
  for (const unit of units) {
    const bound = bindUnitRules(unit, contextSlot);
    if (typeof bound === 'string') return bound;
    facts.set(unit.g, bound);
    arraysBelow.set(unit.g, markArraysBelow(unit.g, bound.length));
  }
  try {
    finalize(root.g, false, new Set());
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('unsupported:')) return classifyRankingRefusal(error.message);
    throw error;
  }
  return { graph: root.g, fields: facts.get(root.g)!, facts, arraysBelow, contextSlot, failures: root.sink };
}

/** Bind every field's rules in one unit, then rewrite its external placeholders now that its count is final. */
function bindUnitRules(unit: CompileUnit, contextSlot: number): FieldFacts[] | string {
  const fields: FieldFacts[] = [];
  for (let id = 0; id < unit.drafts.length; id++) {
    const facts = bindFieldRules(unit, unit.drafts[id], id, contextSlot);
    if (typeof facts === 'string') return facts;
    fields.push(facts);
  }
  for (const list of unit.holders) for (let i = 0; i < list.length; i++) if (list[i] <= -2) list[i] = unit.g.count - list[i] - 2;
  return fields;
}
