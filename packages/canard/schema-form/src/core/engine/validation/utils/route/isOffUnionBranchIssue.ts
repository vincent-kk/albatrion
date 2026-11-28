import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Nullable } from '@aileron/declare';

import { parsePointerSegments } from '@/schema-form/helpers/jsonPointer';

import type { Blueprint, SchemaFragment } from '../../../blueprint';
import type { FieldNodeRecord } from '../../../record';
import type { ValidationIssue } from '../../types/issue';
import { collectReadingBases } from './isOffUnionBranchIssue/collectReadingBases';
import { hasEscapedName } from './isOffUnionBranchIssue/hasEscapedName';
import { isReadingOff } from './isOffUnionBranchIssue/isReadingOff';
import { readEvaluatedLocations } from './isOffUnionBranchIssue/readEvaluatedLocations';
import { readRouteIndex } from './isOffUnionBranchIssue/readRouteIndex';
import { walkReading } from './isOffUnionBranchIssue/walkReading';

/**
 * Decide whether an issue exists only because of schema the form did not select. The issue's
 * location without its failing keyword can have been written for several readings: relative to
 * the object a `$ref` occurrence leads to, or relative to the root or to any object on a `$ref`
 * chain, each against every instance location the keyword can have been evaluated on (two for
 * a `false schema` issue with a rejected key). Each reading is impossible, off or unknown, and the issue is dropped only when it has
 * at least one reading that is not impossible and every such reading is off. Whatever the form
 * does not know for certain keeps the issue, and so does a location that names a property
 * through an escaped key.
 * @param issue - Normalized issue with an absolute `dataPath`; its schema location may restart at a reference.
 * @param node - Occurrence the issue's instance path resolved to; it may stop above the path at a terminal value.
 * @param blueprint - The tree's immutable analysis: authored document and fragment table.
 * @param isActive - Committed branch evidence for a fragment at a given host occurrence.
 * @returns True only when every possible reading of the location is off.
 */
export const isOffUnionBranchIssue = <Self extends FieldNodeRecord<Self>>(
  issue: ValidationIssue,
  node: Self,
  blueprint: Blueprint,
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
): boolean => {
  const schemaPath = issue.schemaPath;
  if (!schemaPath?.startsWith('#/')) return false;
  const location: string[] = [];
  for (const segment of parsePointerSegments(schemaPath)) {
    if (typeof segment !== 'string') return false;
    location.push(segment);
  }
  const keyword = location.pop();
  if (
    keyword === undefined ||
    (issue.keyword !== undefined && keyword !== issue.keyword)
  )
    return false;
  if (hasEscapedName(location)) return false;
  const candidates = readEvaluatedLocations(issue, keyword);
  if (!candidates) return false;
  const index = readRouteIndex(blueprint);
  let isRead = false;
  for (const { base, start } of collectReadingBases(location, index))
    for (const tokens of candidates) {
      const walk = walkReading(base, location.slice(start), tokens, keyword);
      if (walk.kind === 'impossible') continue;
      if (
        walk.kind === 'unknown' ||
        !isReadingOff(
          base,
          walk.steps,
          walk.hostDepth,
          (depth) => readHostAt(node, tokens, depth),
          index,
          blueprint.fragments,
          isActive,
        )
      )
        return false;
      isRead = true;
    }
  return isRead;
};

/**
 * Find the occurrence at an instance depth along the evaluated path.
 * @param node - Occurrence the issue resolved to, on the evaluated path or its extension.
 * @param tokens - Decoded evaluated instance tokens.
 * @param depth - Wanted number of path segments.
 * @returns The ancestor or descendant at that depth, or null when no occurrence holds it.
 */
const readHostAt = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  tokens: readonly string[],
  depth: number,
): Nullable<Self> => {
  let host: Nullable<Self> = node;
  while (host && host.depth > depth) host = host.__parent__;
  for (let level = host?.depth ?? depth; host && level < depth; level++) {
    const children: Nullable<Record<string, Self>> = host.__childrenByName__;
    host =
      children && hasOwnProperty(children, tokens[level])
        ? children[tokens[level]]
        : null;
  }
  return host;
};
