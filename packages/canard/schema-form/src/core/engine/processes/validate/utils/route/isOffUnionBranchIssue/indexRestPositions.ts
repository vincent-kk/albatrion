import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import {
  SCHEMA_KEYWORD_ITEMS,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { BlueprintSchema } from '../../../../../structures/blueprint';
import {
  SCHEMA_STEP_ARGUMENT_NAME,
  SCHEMA_STEP_ARGUMENT_NONE,
} from '../../../constants/schemaRouting';
import { isSchemaValue } from './isSchemaValue';
import type { ReadingBase, RestPositions } from './routeIndex';
import { SCHEMA_STEPS } from './schemaSteps';
import { toRestKey } from './toRestKey';

/**
 * Index, for every base, each position that table steps reach inside it by the rest path
 * leading there and the keywords the object there holds, so that the bases a restarted location
 * can be read against are one lookup and a base whose end object lacks the failing keyword is
 * never listed. Steps never follow a `$ref`, so the walk inside one base is finite.
 * @param bases - The root read without a reference first, then every chain object, each once.
 * @returns Bases by rest path and keyword, and by rest path for a `false` end.
 */
export const indexRestPositions = (
  bases: readonly ReadingBase[],
): RestPositions => {
  const keywords = new Map<string, ReadingBase[]>();
  const falseEnds = new Map<string, ReadingBase[]>();
  for (const base of bases) {
    const pending: [BlueprintSchema, string[], ReadonlySet<object>][] = [
      [base.schema, [], new Set()],
    ];
    for (let entry = pending.pop(); entry; entry = pending.pop()) {
      const [schema, path, ancestors] = entry;
      if (schema === false) addBase(falseEnds, toRestKey(path), base);
      if (typeof schema !== 'object') continue;
      for (const keyword of Object.getOwnPropertyNames(schema))
        addBase(keywords, toRestKey([...path, keyword]), base);
      if (ancestors.has(schema)) continue;
      const lineage = new Set(ancestors).add(schema);
      for (const [keyword, rule] of SCHEMA_STEPS) {
        if (!hasOwnProperty(schema, keyword)) continue;
        const value: unknown = Reflect.get(schema, keyword);
        const push = (child: unknown, segments: string[]) => {
          if (isSchemaValue(child))
            pending.push([child, [...path, ...segments], lineage]);
        };
        if (
          rule.argument === SCHEMA_STEP_ARGUMENT_NONE ||
          (rule.argument === SCHEMA_KEYWORD_ITEMS && !isArray(value))
        )
          push(value, [keyword]);
        else if (rule.argument === SCHEMA_STEP_ARGUMENT_NAME) {
          if (value !== null && typeof value === 'object' && !isArray(value))
            for (const [name, child] of Object.entries(value))
              push(child, [keyword, name]);
        } else if (isArray(value))
          value.forEach((child, index) => push(child, [keyword, EMPTY_STRING + index]));
      }
    }
  }
  return { keywords, falseEnds };
};

/**
 * List a base under a key; a base's own walk reaches each path once, so no base repeats.
 * @param positions - Lists by key; extended in place.
 * @param key - Key of the position.
 * @param base - Base the position lies in.
 */
const addBase = (
  positions: Map<string, ReadingBase[]>,
  key: string,
  base: ReadingBase,
) => {
  const listed = positions.get(key);
  if (listed) listed.push(base);
  else positions.set(key, [base]);
};
