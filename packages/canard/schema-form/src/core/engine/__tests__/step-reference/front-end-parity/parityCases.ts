import {
  activeAlternatives,
  discriminatedBranches,
  plainBranches,
} from '../branchSelectors';
import { generateClaimForm } from '../claims/generateClaimForm';
import { defaultPlacements } from '../defaultPlacements';
import { generateForm } from '../generateForm';
import { itemFolds } from '../itemFolds';
import { nestedConjunction, scopedFieldControls } from '../nestedConjunction';
import { predicateForm } from '../predicateForm';
import { catalogue } from '../scene-comparison/catalogue';

/** One identifiable original schema in the parity corpus. */
interface ParityCase {
  /** Catalogue path and line, or executable generator and seed. */
  name: string;
  /** Authored schema without reordering or inserting keywords. */
  schema: unknown;
  /** Whether the schema originates in the reference grammar generators. */
  generated?: true;
}

/**
 * Enumerate each schema from the reference generators and the pinned scene catalogue.
 * @returns Forms with reproducible identities for every comparison.
 */
export function parityCases(): ParityCase[] {
  return [
    ...Array.from({ length: 380 }, (_, seed) => ({
      name: 'generateForm ' + seed,
      schema: generateForm(seed).schema,
      generated: true as const,
    })),
    ...Array.from({ length: 420 }, (_, seed) => ({
      name: 'generateClaimForm ' + seed,
      schema: generateClaimForm(seed).schema,
      generated: true as const,
    })),
    ...catalogue.map(({ file, line, scene }) => ({
      name: file + ' | ' + line,
      schema:
        typeof scene.schema === 'function'
          ? scene.schema(() => {})
          : scene.schema,
    })),
    { name: 'plain oneOf', schema: plainBranches },
    { name: 'explicit discriminator', schema: discriminatedBranches },
    { name: 'active anyOf', schema: activeAlternatives },
    { name: 'nested conjunction', schema: nestedConjunction },
    { name: 'scoped fields', schema: scopedFieldControls },
    {
      name: 'node and fields defaults',
      schema: defaultPlacements('node', 'fields'),
    },
    {
      name: 'node and fragment defaults',
      schema: defaultPlacements('node', 'fragment'),
    },
    {
      name: 'fields and fragment defaults',
      schema: defaultPlacements('fields', 'fragment'),
    },
    { name: 'AJV condition', schema: predicateForm },
    { name: 'wildcard item folds', schema: itemFolds },
  ];
}
