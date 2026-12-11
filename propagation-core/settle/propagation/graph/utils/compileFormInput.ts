import { CONTEXT } from '../../constants/occurrenceKinds';
import type { CompiledForm, FailureSink, FieldDraft, FieldFacts } from '../../types/compiledForm';
import type { FormInput } from '../../../types/engineContract/formInput';
import { finalize } from './finalize';
import { addOccurrence } from './compileFormInput/utils/addOccurrence';
import { bindFieldRules } from './compileFormInput/utils/bindFieldRules';
import { compileField } from './compileFormInput/utils/compileField';
import { createGraph } from './compileFormInput/utils/createGraph';

/**
 * Compile a form's static graph from the contract's `FormInput` alone (plan-3 section 2): the fields in layout
 * preorder from the root edge, one occurrence for the whole form context, then each field's default, formula and flag
 * expressions, and `finalize` for readers, ranks and loops. The compiled scope is plain forms: objects and scalars with
 * `default`, `derived`, the presentation flags and `required`, no gate, array, virtual group, reference or handler.
 * @param input - The form's static input.
 * @returns The compiled form, or the short name of the first feature outside the compiled scope.
 */
export function compileFormInput(input: FormInput): CompiledForm | string {
  const graph = createGraph();
  const drafts: FieldDraft[] = [];
  const feature = compileField(graph, drafts, input.root, -1, undefined);
  if (feature !== undefined) return feature;
  const contextSlot = addOccurrence(graph, CONTEXT, '', '@', -1, 0);
  graph.contextSlots.push(['@', contextSlot]);
  const failures: FailureSink = { causes: new Map(), sites: new Map() };
  const fields: FieldFacts[] = [];
  for (let id = 0; id < drafts.length; id++) {
    const facts = bindFieldRules(graph, drafts[id], id, contextSlot, failures);
    if (typeof facts === 'string') return facts;
    fields.push(facts);
  }
  try {
    finalize(graph, false, new Set());
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('unsupported:')) return 'loop';
    throw error;
  }
  return { graph, fields, contextSlot, failures };
}
