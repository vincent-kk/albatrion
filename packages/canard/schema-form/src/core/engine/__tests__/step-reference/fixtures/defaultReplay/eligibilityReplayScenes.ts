import { createFormulaEligibilityForm } from '../../../scale-table/fixtures/reached-view/createFormulaEligibilityForm';
import type { ReplayScene } from './types';

/** Counter shapes mounted independently on the frozen and the current engine. */
export const eligibilityReplayScenes: readonly (readonly [string, ReplayScene])[] = ([
  'formula-dormant', 'formula-omission', 'formula-recursion', 'formula-origin-dormant',
] as const).map((scenario): readonly [string, ReplayScene] => [
  scenario,
  {
    ...createFormulaEligibilityForm(8, scenario),
    operations: [
      { kind: 'write', path: '/rows/0/spare', value: 1 },
      { kind: 'write', path: '/rows/4/spare', value: 2 },
    ],
  },
]);
