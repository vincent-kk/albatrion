import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';

import type { ValidationIssue } from '../../types/issue';
import { readFieldNodeErrors } from '../../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../../utils/route/routeValidationIssues';
import { createRoutingTree } from './createRoutingTree';

/**
 * Mount a form, route one issue as the validator would report it, and report whether any node shows it.
 * @param schema - Authored schema of the form.
 * @param value - Load value, which decides the committed branches.
 * @param issue - Normalized issue routed alone.
 * @returns True when some node of the form shows the issue after routing.
 */
export const isIssueShown = (
  schema: BlueprintSchema,
  value: unknown,
  issue: ValidationIssue,
): boolean => {
  const root = createRoutingTree({ jsonSchema: schema, defaultValue: value });
  routeValidationIssues([root], [issue]);
  const pending = [root];
  for (let node = pending.pop(); node; node = pending.pop()) {
    if (readFieldNodeErrors(node).includes(issue)) return true;
    pending.push(...(node.children ?? []));
  }
  return false;
};
