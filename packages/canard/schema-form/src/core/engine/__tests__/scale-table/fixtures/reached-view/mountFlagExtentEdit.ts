import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { isArrayNode, SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../types/jsonSchema';
import { ValidationMode } from '../../../../types/state';
import type { ReachedViewEdit } from './ReachedViewEdit';

/** The four counter cases of the source-edit extent (design-s7-u4-flag-changes-final.md, Decision 5). */
type FlagExtentScenario = 'flag-extra-update' | 'flag-merge-root' | 'flag-push-items' | 'flag-front-remove';

/** Number of readers of shifted extras in the front-remove case, fixed so the bound does not grow with the width. */
const shiftedReaders = 4;

/**
 * Mount one counter case of the source-edit extent.
 * @param width - Unrelated flags, list items or extras, by case
 * @param scenario - Update of a tuple extra beside n unrelated flags; a merge write of one declared root property
 * beside n unrelated flags; a push on n items with item-local flags; a front remove before n extras read by four flags
 * @returns The mounted root, the target, the operation and the expected output
 */
export function mountFlagExtentEdit(width: number, scenario: FlagExtentScenario): ReachedViewEdit {
  const properties: Record<string, AuthoredSchema> = {};
  const value: Record<string, unknown> = {};
  const rows = Array.from({ length: width }, () => ({ value: 1, display: 'kept' }));
  const extras = ['a', ...Array.from({ length: width }, (_, index) => `e${index}`)];
  if (scenario === 'flag-push-items') {
    properties.rows = {
      type: 'array',
      items: {
        type: 'object',
        properties: { value: { type: 'number' }, display: { type: 'string', controls: { visible: '../value === 1' } } },
      },
    };
    value.rows = rows;
  } else if (scenario === 'flag-front-remove') {
    properties.tuple = { type: 'array', prefixItems: [{ type: 'string' }] };
    value.tuple = extras;
    for (let index = 1; index <= shiftedReaders; index++) {
      properties[`r${index}`] = { type: 'string', controls: { visible: `../tuple/${index} === "e0"` } };
      value[`r${index}`] = 'x';
    }
  } else {
    properties.tuple = { type: 'array', prefixItems: [{ type: 'string' }] };
    properties.p = { type: 'number' };
    value.tuple = ['a', 'stop'];
    value.p = 1;
    for (let index = 0; index < width; index++) {
      properties[`u${index}`] = { type: 'number' };
      properties[`f${index}`] = { type: 'string', controls: { visible: `../u${index} === 1` } };
      value[`u${index}`] = 0;
      value[`f${index}`] = 'x';
    }
  }
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties },
    defaultValue: value,
    validationMode: ValidationMode.None,
  });
  const array = (target: Parameters<NonNullable<ReachedViewEdit['apply']>>[0]) => {
    if (!isArrayNode(target)) throw new Error('Expected an array target');
    return target;
  };
  if (scenario === 'flag-push-items') {
    const item = { value: 1, display: 'kept' };
    return { root, path: ['rows'], reached: [['rows']], value: undefined,
      expected: { ...value, rows: [...rows, item] }, apply: (target) => array(target).push(item) };
  }
  if (scenario === 'flag-front-remove')
    return { root, path: ['tuple'], reached: [['tuple']], value: undefined,
      expected: { ...value, tuple: extras.filter((_, index) => index !== 1) },
      apply: (target) => array(target).remove(1) };
  if (scenario === 'flag-merge-root')
    return { root, path: ['p'], reached: [['p']], value: undefined, expected: { ...value, p: 2 },
      apply: () => root.setValue({ p: 2 }, SetValueOption.Merge) };
  return { root, path: ['tuple'], reached: [['tuple']], value: undefined, expected: { ...value, tuple: ['a', 'go'] },
    apply: (target) => array(target).update(1, 'go') };
}
