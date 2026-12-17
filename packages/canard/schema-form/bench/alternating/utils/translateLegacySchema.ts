import { isArray } from '@winglet/common-utils/filter';

import type { ScenarioEngine } from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/types';

/** Authored scenario schema, including its recursively typed schema keywords. */
type Schema = Parameters<ScenarioEngine['create']>[0];

/**
 * Translate the schema keywords shared by the scenarios to 0.16.x authoring.
 * @param schema - Shared scenario schema using current control names
 * @returns The same scenario using legacy computed declarations
 */
export function translateLegacySchema(schema: Schema): unknown {
  const translate = (child: unknown): unknown =>
    child !== null && typeof child === 'object'
      ? translateLegacySchema(child as Schema)
      : child;
  const { controls, properties, items, $defs, ...fields } = schema;
  return {
    ...fields,
    ...(controls && { computed: controls }),
    ...(properties && {
      properties: Object.fromEntries(
        Object.entries(properties).map(([key, child]) => [
          key,
          translate(child),
        ]),
      ),
    }),
    ...($defs && {
      $defs: Object.fromEntries(
        Object.entries($defs).map(([key, child]) => [key, translate(child)]),
      ),
    }),
    ...(items !== undefined && {
      items: isArray(items) ? items.map(translate) : translate(items),
    }),
  };
}
