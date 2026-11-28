import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BlueprintSchema } from '../../../../blueprint';
import { isSchemaValue } from './isSchemaValue';
import type { ReadingBase } from './routeIndex';
import { SCHEMA_STEPS } from './schemaSteps';
import { toRestKey } from './toRestKey';

/**
 * Index, for every base, each position that table steps reach inside it by the rest path
 * leading there, so that the bases a restarted location can be read against are one lookup.
 * Steps never follow a `$ref`, so the walk inside one base is finite.
 * @param bases - The root read without a reference and every chain object.
 * @returns Bases by the key of each rest path that exists inside them.
 */
export const indexRestPositions = (
  bases: readonly ReadingBase[],
): ReadonlyMap<string, readonly ReadingBase[]> => {
  const positions = new Map<string, ReadingBase[]>();
  for (const base of bases) {
    const pending: [BlueprintSchema, string[], ReadonlySet<object>][] = [
      [base.schema, [], new Set()],
    ];
    for (let entry = pending.pop(); entry; entry = pending.pop()) {
      const [schema, path, ancestors] = entry;
      const key = toRestKey(path);
      const listed = positions.get(key);
      if (listed) listed.push(base);
      else positions.set(key, [base]);
      if (typeof schema !== 'object' || ancestors.has(schema)) continue;
      const lineage = new Set(ancestors).add(schema);
      for (const [keyword, rule] of SCHEMA_STEPS) {
        if (!hasOwnProperty(schema, keyword)) continue;
        const value: unknown = Reflect.get(schema, keyword);
        const push = (child: unknown, segments: string[]) => {
          if (isSchemaValue(child))
            pending.push([child, [...path, ...segments], lineage]);
        };
        if (
          rule.argument === 'none' ||
          (rule.argument === 'items' && !isArray(value))
        )
          push(value, [keyword]);
        else if (rule.argument === 'name') {
          if (value !== null && typeof value === 'object' && !isArray(value))
            for (const [name, child] of Object.entries(value))
              push(child, [keyword, name]);
        } else if (isArray(value))
          value.forEach((child, index) => push(child, [keyword, '' + index]));
      }
    }
  }
  return positions;
};
