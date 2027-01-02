import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { DispatchTestNode } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { parsePointer } from '@/schema-form/helpers/jsonPointer';

import type { ValidationIssue } from '../../../types/issue';
import { createValidatorCopy } from '../../../utils/copy/createValidatorCopy';
import { readFieldNodeErrors } from '../../../utils/read/readFieldNodeErrors';
import { normalizeValidationIssue } from '../../../utils/route/normalizeValidationIssue';
import { routeValidationIssues } from '../../../utils/route/routeValidationIssues';
import { assertValidationRootReady } from '../../../utils/run/assertValidationRootReady';
import { createRoutingTree } from '../createRoutingTree';
import {
  type IssuePlacement,
  compareIssuePlacement,
} from './compareIssuePlacement';
import {
  type UnboundIssuePlacement,
  compareUnboundIssuePlacement,
} from './compareUnboundIssuePlacement';
import { type UnionSelection, readUnionSelection } from './readUnionSelection';
import type { RouteOracleValidator } from './routeOracleValidators';
import { specialiseSchema } from './specialiseSchema';

/** Message prefix of the error thrown when the form loaded and validated but the truth could not be built or compiled. */
export const NO_TRUTH = 'No truth:';

/** How the routed issues of one cell compare with the oracle's issues. */
export type RoutingClass = 'agrees' | 'false keep' | 'false drop';

/** The oracle's issues and the form's routed issues for one schema, value and validator. */
export interface RoutingObservation {
  /** Issues of the value against the schema specialised to the form's selection, sorted. */
  readonly truth: readonly string[];
  /** Issues on every node of the form after routing all that the validator reports, repeated ones included, sorted. */
  readonly shown: readonly string[];
  /** Truth issues whose instance path names no node of the form, so no node can show them; sorted. */
  readonly unplaced: readonly string[];
  /** `false drop` when a truth issue is not shown, else `false keep` when a shown issue is not in the truth. */
  readonly routing: RoutingClass;
  /** Validator issues of the form whose `schemaPath` has a `$ref` segment before its last segment. */
  readonly referenceSteps: number;
  /** Validator issues of the form as `[dataPath, keyword, rejectedKey, schemaPath]` JSON strings, sorted. */
  readonly written: readonly string[];
  /** Original instance comparison for fixtures that move the definition container. */
  readonly placement?: IssuePlacement;
  /** Unbound deliveries compared with truth issues at addresses without a field. */
  readonly unboundPlacement: UnboundIssuePlacement;
}

/**
 * Compare key of an issue: instance path, keyword and parameters; schema path and message are not compared.
 * @param issue - Normalized issue.
 * @returns A string equal for issues the consumer cannot tell apart by location and rule.
 */
const toIssueKey = (issue: ValidationIssue): string =>
  `${issue.dataPath} ${issue.keyword ?? ''} ${JSON.stringify(issue.details ?? {})}`;

/**
 * Report whether an instance path names a node, walking children by name as routing does.
 * @param root - Mounted root.
 * @param path - Normalized instance path of an issue.
 * @returns False when a segment names no child or the path is not absolute.
 */
const hasNode = (root: DispatchTestNode, path: string): boolean => {
  if (!path) return true;
  const parsed = parsePointer(path);
  if (!parsed.isAbsolute) return false;
  let node = root;
  for (const key of parsed.segments) {
    const children = node.__childrenByName__;
    if (typeof key !== 'string' || !children || !hasOwnProperty(children, key))
      return false;
    node = children[key];
  }
  return true;
};

/**
 * Validate a mounted form with a real validator, route its issues, and compare them with the
 * issues of the same emitted value against the schema specialised to the form's selection.
 * @param schema - Authored schema; the form and the oracle read the same object.
 * @param value - Load value of the form.
 * @param config - Validator configuration used by both the form and the oracle.
 * @param select - Replaces the form's selection; the proof uses it to show the comparison can fail.
 * @param truthSchema - Replaces the oracle's specialised schema for a shape the oracle refuses: the
 *   authored schema with every unselected branch removed by hand.
 * @param definitionPath - Moved definition container relative to each resource, when present.
 * @returns Sorted issue keys of both sides and the cell's classification.
 * @throws When the form cannot load the schema or its validator rejects; an error whose message starts
 *   with `NO_TRUTH` when the oracle cannot specialise the schema or the validator rejects the result.
 */
export const observeRouting = async (
  schema: BlueprintSchema,
  value: unknown,
  config: RouteOracleValidator,
  select?: UnionSelection,
  truthSchema?: BlueprintSchema,
  definitionPath?: readonly string[],
): Promise<RoutingObservation> => {
  const validator = config.create();
  const root = createRoutingTree({
    jsonSchema: schema,
    defaultValue: value,
    validator,
  });
  // All that the validator reports, before the form drops repetitions. The oracle writes a definition out at each of its
  // places, so the issues that are equal here differ there, and both sides have to count them all.
  const reported = await assertValidationRootReady(root)!(
    root.__outputValue__,
  );
  const issues = (reported ?? []).map(normalizeValidationIssue);
  const referenceSteps = issues.filter((issue) =>
    issue.schemaPath?.split('/').slice(0, -1).includes('$ref'),
  ).length;
  const normalizedIssues = issues.map(normalizeValidationIssue);
  const written = normalizedIssues
    .map((issue) =>
      JSON.stringify([
        issue.dataPath,
        issue.keyword ?? null,
        issue.rejectedKey ?? null,
        issue.schemaPath ?? null,
      ]),
    )
    .sort();
  routeValidationIssues([root], issues);
  const shownIssues = new Map<ValidationIssue, string>();
  const unbound: [string, string][] = [];
  const fields = new Set<string>();
  const pending = [root];
  for (let node = pending.pop(); node; node = pending.pop()) {
    fields.add(node.path);
    for (const issue of readFieldNodeErrors(node))
      shownIssues.set(issue, node.path);
    for (const issue of node.unboundErrors ?? [])
      unbound.push([node.path, toIssueKey(issue)]);
    pending.push(...(node.children ?? []));
  }
  const emitted = root.__outputValue__;
  let truthIssues: readonly ValidationIssue[];
  try {
    const specialised =
      truthSchema ??
      specialiseSchema(
        root.runtime.blueprint.schema,
        emitted,
        select ?? readUnionSelection(root),
        config.dialect,
        definitionPath,
      );
    truthIssues =
      (await validator.compile(createValidatorCopy(specialised))(emitted)) ??
      [];
  } catch (error) {
    throw new Error(`${NO_TRUTH} ${String(error)}`);
  }
  const normalized = truthIssues.map(normalizeValidationIssue);
  const truth = normalized.map(toIssueKey).sort();
  const unplaced = normalized
    .filter((issue) => !hasNode(root, issue.dataPath))
    .map(toIssueKey)
    .sort();
  const shown = [...shownIssues.keys()].map(toIssueKey).sort();
  const placement = definitionPath
    ? compareIssuePlacement(normalized, shownIssues, fields)
    : undefined;
  const unboundPlacement = compareUnboundIssuePlacement(
    normalized,
    normalizedIssues.map(toIssueKey),
    shown,
    unbound,
    fields,
    toIssueKey,
  );
  const result = {
    truth,
    shown,
    unplaced,
    referenceSteps,
    written,
    placement,
    unboundPlacement,
  };
  const remaining = shown.slice();
  let routing: RoutingClass = 'agrees';
  for (const key of truth) {
    const index = remaining.indexOf(key);
    if (index < 0) return { ...result, routing: 'false drop' };
    remaining.splice(index, 1);
  }
  if (remaining.length) routing = 'false keep';
  return { ...result, routing };
};
