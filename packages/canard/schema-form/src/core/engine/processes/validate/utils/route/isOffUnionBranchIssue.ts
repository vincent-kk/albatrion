import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import {
  JSONPointer as $,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';

import type { Blueprint, SchemaFragment } from '../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../structures/record';
import {
  BRANCH_ACTIVITY_OFF,
  BRANCH_ACTIVITY_UNKNOWN,
  FALSE_SCHEMA_KEYWORD,
  READING_WALK_KIND_WALKED,
} from '../../constants/schemaRouting';
import type { ValidationIssue } from '../../types/issue';
import { isReadingOff } from './isOffUnionBranchIssue/isReadingOff';
import { readEvaluatedLocations } from './isOffUnionBranchIssue/readEvaluatedLocations';
import { readHostAt } from './isOffUnionBranchIssue/readHostAt';
import { readRouteIndex } from './isOffUnionBranchIssue/readRouteIndex';
import type { ReadingBase } from './isOffUnionBranchIssue/routeIndex';
import { toRestKey } from './isOffUnionBranchIssue/toRestKey';
import { walkReading } from './isOffUnionBranchIssue/walkReading';

/** Prefix of an authored fragment-rooted JSON Pointer. */
const FRAGMENT_PREFIX = `${$.Fragment}${$.Separator}`;

/**
 * Decide whether an issue exists only because of schema the form did not select. The issue's
 * location without its failing keyword can have been written for several readings: (i) after
 * the decoded string of a `$ref` occurrence, relative to each object on its chain, or (ii) from
 * `#`, relative to the root or to any chain object holding the rest path and the failing
 * keyword at its end; each is read at every instance location the keyword can have been
 * evaluated on (two for a `false schema` issue with a rejected key). Readings are judged one at
 * a time and the first that is neither impossible nor off keeps the issue; the issue is dropped
 * only when it has at least one reading that is not impossible and every such reading is off.
 * Every reading (ii) lists holds the rest path and the keyword, so whether its walk is
 * impossible is decided once by the first listed object other than the root read without a
 * reference, which is listed first. Whatever the form does not know for certain keeps the issue.
 * @param issue - Normalized issue with an absolute `dataPath`; its schema location may restart at a reference.
 * @param node - Occurrence reached by the path, which can end at a terminal value or at a branch with no defined child.
 * @param blueprint - The tree's immutable analysis: authored document and fragment table.
 * @param isActive - Committed branch evidence for a fragment at a given host occurrence.
 * @param isMissingChild - Whether the walk stopped at a branch with a missing child.
 * @returns True only when every possible reading of the location is off.
 */
export const isOffUnionBranchIssue = <Self extends FieldNodeRecord<Self>>(
  issue: ValidationIssue,
  node: Self,
  blueprint: Blueprint,
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
  isMissingChild = false,
): boolean => {
  const schemaPath = issue.schemaPath;
  if (!schemaPath?.startsWith(FRAGMENT_PREFIX)) return false;
  const location: string[] = [];
  for (const segment of parsePointerSegments(schemaPath)) {
    if (typeof segment !== 'string') return false;
    location.push(segment);
  }
  const keyword = location[location.length - 1];
  if (
    keyword === undefined ||
    (issue.keyword !== undefined && keyword !== issue.keyword)
  )
    return false;
  const candidates = readEvaluatedLocations(issue, keyword);
  if (!candidates) return false;
  const index = readRouteIndex(blueprint);
  const restBases =
    (keyword === FALSE_SCHEMA_KEYWORD
      ? index.positions.falseEnds.get(
          toRestKey(location, 0, location.length - 1),
        )
      : index.positions.keywords.get(toRestKey(location))) ?? EMPTY_ARRAY;
  location.pop();
  let isRead = false;
  for (const tokens of candidates) {
    const judge = (base: ReadingBase, start: number) => {
      const walk = walkReading(
        base,
        start ? location.slice(start) : location,
        tokens,
        keyword,
      );
      if (walk.kind !== READING_WALK_KIND_WALKED) return walk.kind;
      return isReadingOff(
        base,
        walk.steps,
        walk.hostDepth,
        (depth) => readHostAt(node, tokens, depth),
        index,
        blueprint.fragments,
        isActive,
        isMissingChild ? node : null,
      )
        ? BRANCH_ACTIVITY_OFF
        : BRANCH_ACTIVITY_UNKNOWN;
    };
    for (let start = 1; start <= location.length; start++)
      for (const base of index.chains.get(toRestKey(location, 0, start)) ??
        EMPTY_ARRAY) {
        const verdict = judge(base, start);
        if (verdict === BRANCH_ACTIVITY_UNKNOWN) return false;
        if (verdict === BRANCH_ACTIVITY_OFF) isRead = true;
      }
    for (const base of restBases) {
      const verdict = judge(base, 0);
      if (verdict === BRANCH_ACTIVITY_UNKNOWN) return false;
      if (verdict === BRANCH_ACTIVITY_OFF) isRead = true;
      else if (!base.isRootWithoutReference) break;
    }
  }
  return isRead;
};
