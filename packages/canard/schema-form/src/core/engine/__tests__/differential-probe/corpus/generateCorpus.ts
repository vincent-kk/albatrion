import { conflictSourceForms } from '../../fixtures/conflictSourceForms';
import { annotateGeneratedSchema } from '../../step-reference/front-end-parity/annotateGeneratedSchema';
import { generateForm } from '../../step-reference/generateForm';
import { selectGeneratedSeeds } from '../../step-reference/selectGeneratedSeeds';
import type { ProbeForm } from '../types';
import { containerForms } from './containerForms';
import { contextForms } from './contextForms';
import { departureForms } from './departureForms';
import { invariantForms } from './invariantForms';
import { projectionForms } from './projectionForms';
import { reactionWriteForms } from './reactionWriteForms';
import { routeForms } from './routeForms';
import { settlementForms } from './settlementForms';
import { structureForms } from './structureForms';
import { withGeneratedContext } from './withGeneratedContext';

/** Sparse representatives of the reference's scalar, array, and opaque object generators. */
const scalarSeeds = [1, 11];

/** Representatives of missing tuple positions, protected extents, and opaque keys. */
const containerSeeds = [300, 301, 302, 360, 361];

/**
 * Build the stable test corpus or a larger sampled range for investigation.
 * @param expanded - Sample the full container range from the reference generator.
 * @returns Authored forms shared by both sides.
 */
export function generateCorpus(expanded: boolean): ProbeForm[] {
  const seeds = [
    ...scalarSeeds,
    ...(expanded
      ? selectGeneratedSeeds(300, 380, (seed) => generateForm(seed).features)
      : containerSeeds),
  ];
  const forms = [
    ...settlementForms(1),
    ...structureForms(1),
    ...routeForms(1),
    ...invariantForms(),
    ...departureForms(),
    ...reactionWriteForms(),
    ...containerForms(),
    ...conflictSourceForms,
    ...projectionForms(),
    ...contextForms(),
  ];
  for (const seed of seeds) {
    const state = generateForm(seed, expanded && seed % 3 === 2);
    const [first, ...rest] = state.operations;
    if (
      !first ||
      !('kind' in first.operation) ||
      first.operation.kind !== 'load'
    )
      throw new Error('Generated form must begin with a load: ' + seed);
    const probe: ProbeForm = {
      name: 'generated-' + seed,
      schema: annotateGeneratedSchema(state.schema),
      data: first.operation.value,
      context: first.operation.context,
      operations: rest.map(({ operation }) => operation),
    };
    forms.push(expanded ? withGeneratedContext(probe, seed) : probe);
  }
  return forms;
}
