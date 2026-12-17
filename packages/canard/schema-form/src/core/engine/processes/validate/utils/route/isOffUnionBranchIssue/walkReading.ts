import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_KEYWORD_PROPERTIES,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { BlueprintSchema } from '../../../../../structures/blueprint';
import {
  FALSE_SCHEMA_KEYWORD,
  READING_WALK_KIND_WALKED,
  STEP_CHILD_KIND_CHILD,
} from '../../../constants/schemaRouting';
import { readStepChild } from './readStepChild';
import type { ReadingBase } from './routeIndex';
import { SCHEMA_STEPS, type SchemaStepRule } from './schemaSteps';

/** One step a reading's walk took through the authored document. */
export interface WalkStep {
  /** The step's table entry. */
  readonly rule: SchemaStepRule;
  /** The step's keyword. */
  readonly keyword: string;
  /** Name or index consumed after the keyword. */
  readonly argument?: string;
  /** Canonical pointer of the object the step starts from. */
  readonly owner: string;
  /** Moving steps taken before this one. */
  readonly moves: number;
}

/** The verdict of a walk: impossible, or walked with its steps and base host depth. */
export type ReadingWalk =
  | { readonly kind: 'impossible' }
  | {
      readonly kind: 'walked';
      /** Steps in location order. */
      readonly steps: readonly WalkStep[];
      /** Instance depth of the base host: the evaluated depth minus the moving steps. */
      readonly hostDepth: number;
    };

/**
 * Walk a reading's rest path from its base through the authored document by the fixed step
 * table. The reading is impossible only for a reason the document and the instance path show:
 * a step that does not exist or is not in the table, a `properties/<k>` step whose instance
 * token is not `k`, more moves than instance tokens, an end object without the failing keyword
 * (for `false schema`: not `false`), or the root without a reference read at a host below the
 * root node.
 * @param base - Object the rest path is read against.
 * @param rest - Decoded rest segments, the failing keyword excluded.
 * @param tokens - Decoded evaluated instance tokens.
 * @param keyword - The failing keyword.
 * @returns The walk's verdict.
 */
export const walkReading = (
  base: ReadingBase,
  rest: readonly string[],
  tokens: readonly string[],
  keyword: string,
): ReadingWalk => {
  const steps: WalkStep[] = [];
  let object: BlueprintSchema = base.schema;
  let pointer = base.pointer;
  let moves = 0;
  for (let index = 0; index < rest.length; index++) {
    const rule = SCHEMA_STEPS.get(rest[index]);
    if (!rule) return IMPOSSIBLE;
    const child = readStepChild(object, rest[index], rule, rest[index + 1]);
    if (child.kind !== STEP_CHILD_KIND_CHILD) return IMPOSSIBLE;
    steps.push({
      rule,
      keyword: rest[index],
      argument: child.argument,
      owner: pointer,
      moves,
    });
    pointer = appendSegment(pointer, rest[index]);
    if (child.argument !== undefined) {
      pointer = appendSegment(pointer, child.argument);
      index++;
    }
    if (rule.isMove) moves++;
    object = child.schema;
  }
  if (
    keyword === FALSE_SCHEMA_KEYWORD
      ? object !== false
      : typeof object !== 'object' || !hasOwnProperty(object, keyword)
  )
    return IMPOSSIBLE;
  const hostDepth = tokens.length - moves;
  if (hostDepth < 0 || (base.isRootWithoutReference && hostDepth !== 0))
    return IMPOSSIBLE;
  for (const step of steps)
    if (
      step.keyword === SCHEMA_KEYWORD_PROPERTIES &&
      tokens[hostDepth + step.moves] !== step.argument
    )
      return IMPOSSIBLE;
  return { kind: READING_WALK_KIND_WALKED, steps, hostDepth };
};

/** Shared verdict of an impossible reading. */
const IMPOSSIBLE: ReadingWalk = { kind: 'impossible' };
