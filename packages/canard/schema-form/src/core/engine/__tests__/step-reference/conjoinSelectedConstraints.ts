import { lcm } from '@winglet/common-utils/math';

import { same } from './same';
import type { Schema } from './types';

/** Bounds take the stricter number when selected declarations overlap. */
const bounds = [
  ['minimum', Math.max],
  ['maximum', Math.min],
  ['exclusiveMinimum', Math.max],
  ['exclusiveMaximum', Math.min],
  ['minLength', Math.max],
  ['maxLength', Math.min],
  ['minItems', Math.max],
  ['maxItems', Math.min],
  ['minProperties', Math.max],
  ['maxProperties', Math.min],
] as const;

/**
 * Apply the callback schema's constraint conjunction to the freshly merged metadata.
 * @param merged - Own schema record written by this fold.
 * @param earlier - Earlier selected callback schema, if any.
 * @param next - Current selected declaration's schema.
 * @param hasConstConflict - Whether an earlier pair made the const intersection empty.
 * @returns Whether the const intersection is empty after adding this declaration.
 */
export function conjoinSelectedConstraints(
  merged: Record<string, unknown>,
  earlier: Schema | undefined,
  next: Schema,
  hasConstConflict: boolean,
): boolean {
  for (const [key, intersect] of bounds) {
    const left = earlier?.[key];
    const right = next[key];
    if (typeof left === 'number')
      merged[key] = typeof right === 'number' ? intersect(left, right) : left;
  }
  const bound = [
    ['exclusiveMinimum', 'minimum'],
    ['exclusiveMaximum', 'maximum'],
  ] as const;
  for (const [exclusive, inclusive] of bound) {
    if (typeof next[exclusive] !== 'boolean') continue;
    merged.allOf = [
      ...(Array.isArray(merged.allOf) ? merged.allOf : []),
      {
        [exclusive]: next[exclusive],
        ...(next[inclusive] !== undefined && {
          [inclusive]: next[inclusive],
        }),
      },
    ];
    if (typeof earlier?.[exclusive] !== 'number') delete merged[exclusive];
  }
  const leftMultiple = earlier?.multipleOf;
  const rightMultiple = next.multipleOf;
  if (typeof leftMultiple === 'number' && Number.isFinite(leftMultiple))
    merged.multipleOf =
      typeof rightMultiple === 'number' && Number.isFinite(rightMultiple)
        ? lcm(leftMultiple, rightMultiple)
        : leftMultiple;
  const leftEnum = earlier?.enum;
  const rightEnum = next.enum;
  if (Array.isArray(leftEnum))
    merged.enum = Array.isArray(rightEnum)
      ? leftEnum.filter((value) =>
          rightEnum.some((candidate) => same(value, candidate)),
        )
      : leftEnum;

  const leftConst = earlier?.const;
  const rightConst = next.const;
  if (
    hasConstConflict ||
    (leftConst !== undefined &&
      rightConst !== undefined &&
      !same(leftConst, rightConst))
  ) {
    delete merged.const;
    merged.enum = [];
    return true;
  }
  if (leftConst !== undefined) merged.const = leftConst;
  return false;
}
