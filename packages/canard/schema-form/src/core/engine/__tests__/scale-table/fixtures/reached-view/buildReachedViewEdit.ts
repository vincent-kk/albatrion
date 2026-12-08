import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../../types/jsonSchema';
import { ValidationMode } from '../../../../types/state';
import type { ReachedViewEdit } from './ReachedViewEdit';
import { mountChildRangeEdit } from './mountChildRangeEdit';
import { mountOpeningExtentEdit } from './mountOpeningExtentEdit';
import { mountFlagExtentEdit } from './mountFlagExtentEdit';
import { mountFlagRecordsEdit } from './mountFlagRecordsEdit';
import { mountFormulaRecordsEdit } from './mountFormulaRecordsEdit';
import { mountFormulaEligibilityEdit } from './mountFormulaEligibilityEdit';
import { mountOriginRecordsEdit } from './mountOriginRecordsEdit';
import { mountCompoundInputEdit } from './mountCompoundInputEdit';
import { mountNotLiveRecordsEdit } from './mountNotLiveRecordsEdit';
import { mountOpeningBeforeListEdit } from './mountOpeningBeforeListEdit';
import { mountSubtreeResetEdit } from './mountSubtreeResetEdit';
import type { ReachedViewScenario } from './ReachedViewScenario';

/**
 * Mount the same supplied baseline and reach as the 2a count table.
 * @param scenario - Flat edit, enabling link, or empty extent awaiting a birth
 * @param width - Installed scalar count and birth size for the extent case
 * @returns Mounted root, exact caller path and value used in both variants
 */
export function buildReachedViewEdit(
  scenario: Exclude<ReachedViewScenario, 'installed-records'>,
  width: number,
): ReachedViewEdit {
  if (scenario === 'flag-records') return mountFlagRecordsEdit(width);
  if (scenario === 'open-boxes-under-holder' || scenario === 'wide-sibling-containers')
    return mountChildRangeEdit(width, scenario);
  if (scenario === 'default-fills-under-open-box' || scenario === 'write-after-opening')
    return mountOpeningExtentEdit(width, scenario);
  if (scenario === 'opening-before-list') return mountOpeningBeforeListEdit(width);
  if (scenario === 'subtree-reset') return mountSubtreeResetEdit(width);
  if (scenario === 'flag-extra-update' || scenario === 'flag-merge-root' || scenario === 'flag-push-items' ||
    scenario === 'flag-front-remove') return mountFlagExtentEdit(width, scenario);
  if (scenario === 'formula-dormant' || scenario === 'formula-omission' ||
    scenario === 'formula-recursion' || scenario === 'formula-origin-dormant')
    return mountFormulaEligibilityEdit(width, scenario);
  if (scenario === 'formula-origin') return mountOriginRecordsEdit(width);
  if (scenario === 'compound-input') return mountCompoundInputEdit(width);
  if (scenario === 'inactive-records' || scenario === 'gated-inner-records')
    return mountNotLiveRecordsEdit(width, scenario);
  if (scenario === 'formula-records' || scenario === 'formula-input')
    return mountFormulaRecordsEdit(width, scenario === 'formula-input');
  const properties: Record<string, AuthoredSchema> = {};
  const supplied: Record<string, unknown> = {};
  for (let index = 0; index < width; index++) {
    const name = `v${index}`;
    properties[name] = {
      type: 'number',
      controls: {
        resetInteraction: false,
        ...(scenario === 'chain-link' && index > 0
          ? { active: `../v${index - 1} === 1` } : {}),
      },
    };
    if (scenario !== 'chain-link' || index !== width - 2) supplied[name] = 1;
  }
  if (scenario === 'extent-birth' || scenario === 'extent-birth-four') {
    properties.rows = {
      type: 'array',
      items: { type: 'number', controls: { resetInteraction: false } },
      options: { omitEmpty: false },
    };
    supplied.rows = [];
  }
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties },
    defaultValue: supplied,
    validationMode: ValidationMode.None,
  });
  const token = scenario === 'flat-write' ? 'v0'
    : scenario === 'chain-link' ? `v${width - 2}` : 'rows';
  const value = scenario === 'flat-write' ? 2 : scenario === 'chain-link' ? 1
    : Array.from({ length: scenario === 'extent-birth-four' ? 4 : width }, () => 1);
  const expected = Object.fromEntries(Object.keys(properties).map((name) =>
    [name, name === token ? value : supplied[name]]));
  const reached = scenario === 'chain-link' ? [[token], [`v${width - 1}`]] : [[token]];
  return { root, path: [token], reached, value, expected };
}
