import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { equals } from '@winglet/common-utils/object';

import {
  COLLECTION_SIZE_PROPERTY,
  ERROR_MESSAGE_PROPERTY,
  ERROR_NAME_PROPERTY,
} from '../../../constants/builtinProperties';
import { hasBuiltinSlots } from './hasBuiltinSlots';

/** Own non-enumerable error state: the ES2022 `cause` and AggregateError `errors`. */
const ERROR_SLOTS: readonly string[] = ['cause', 'errors'];

/**
 * Compare context content while treating opaque instance state as reference-owned.
 * @param left - Previously published context or a nested value.
 * @param right - Candidate context; caller-owned values are never mutated.
 * @returns Whether no observable context input has changed; same-instance mutations remain opaque.
 */
export const areContextsEqual = (left: unknown, right: unknown): boolean => {
  if (left === right || (left !== left && right !== right)) return true;
  const pending: unknown[] = [left, right];
  const pairs: object[] = [];
  let pairIndex: Map<object, Set<object>> | undefined;
  while (pending.length) {
    right = pending.pop();
    left = pending.pop();
    if (left === right || (left !== left && right !== right)) continue;
    if (
      left === null ||
      right === null ||
      typeof left !== 'object' ||
      typeof right !== 'object'
    )
      return false;
    if (pairIndex) {
      const rights = pairIndex.get(left);
      if (rights?.has(right)) continue;
      if (rights) rights.add(right);
      else pairIndex.set(left, new Set([right]));
    } else {
      let isVisited = false;
      for (let index = pairs.length - 2; index >= 0; index -= 2)
        if (pairs[index] === left && pairs[index + 1] === right) {
          isVisited = true;
          break;
        }
      if (isVisited) continue;
      pairs.push(left, right);
      if (pairs.length === 64) {
        pairIndex = new Map();
        for (let index = 0; index < pairs.length; index += 2) {
          const leftEntry = pairs[index];
          const rightEntry = pairs[index + 1];
          const rights = pairIndex.get(leftEntry);
          if (rights) rights.add(rightEntry);
          else pairIndex.set(leftEntry, new Set([rightEntry]));
        }
      }
    }
    if (Array.isArray(left) || Array.isArray(right)) {
      if (
        !Array.isArray(left) ||
        !Array.isArray(right) ||
        left.length !== right.length
      )
        return false;
      for (let index = left.length - 1; index >= 0; index--)
        if (left[index] !== right[index])
          pending.push(left[index], right[index]);
      continue;
    }
    const prototype = Object.getPrototypeOf(left);
    if (
      (prototype === Object.prototype &&
        Object.getPrototypeOf(right) === Object.prototype) ||
      (prototype !== Map.prototype &&
        isPlainObject(left) &&
        isPlainObject(right))
    ) {
      const keys = Object.keys(left);
      if (keys.length !== Object.keys(right).length) return false;
      for (const key of keys) {
        if (!Object.prototype.hasOwnProperty.call(right, key)) return false;
        const innerKey = Reflect.get(left, key);
        const nextKey = Reflect.get(right, key);
        if (innerKey !== nextKey) pending.push(innerKey, nextKey);
      }
      continue;
    }
    const tag = Object.prototype.toString.call(left);
    if (tag !== Object.prototype.toString.call(right)) return false;
    if (!hasBuiltinSlots(left, tag) || !hasBuiltinSlots(right, tag))
      return false;
    if (tag === '[object Map]') {
      if (
        Reflect.get(left, COLLECTION_SIZE_PROPERTY) !==
        Reflect.get(right, COLLECTION_SIZE_PROPERTY)
      )
        return false;
      for (const [key, value] of Map.prototype.entries.call(left)) {
        if (!Map.prototype.has.call(right, key)) return false;
        pending.push(value, Map.prototype.get.call(right, key));
      }
      continue;
    }
    if (
      tag === '[object Error]' ||
      tag === '[object ArrayBuffer]' ||
      tag === '[object Number]' ||
      tag === '[object String]' ||
      tag === '[object Boolean]' ||
      ArrayBuffer.isView(left)
    ) {
      const keys = Object.keys(left);
      if (keys.length !== Object.keys(right).length) return false;
      if (tag === '[object Error]') {
        if (
          Reflect.get(left, ERROR_NAME_PROPERTY) !==
            Reflect.get(right, ERROR_NAME_PROPERTY) ||
          Reflect.get(left, ERROR_MESSAGE_PROPERTY) !==
            Reflect.get(right, ERROR_MESSAGE_PROPERTY)
        )
          return false;
        for (const slot of ERROR_SLOTS) {
          const has = hasOwnProperty(left, slot);
          if (has !== hasOwnProperty(right, slot)) return false;
          if (has)
            pending.push(Reflect.get(left, slot), Reflect.get(right, slot));
        }
      } else if (tag === '[object Number]') {
        const leftValue = Number.prototype.valueOf.call(left),
          rightValue = Number.prototype.valueOf.call(right);
        if (
          leftValue !== rightValue &&
          (leftValue === leftValue || rightValue === rightValue)
        )
          return false;
      } else if (tag === '[object String]') {
        if (
          String.prototype.valueOf.call(left) !==
          String.prototype.valueOf.call(right)
        )
          return false;
      } else if (tag === '[object Boolean]') {
        if (
          Boolean.prototype.valueOf.call(left) !==
          Boolean.prototype.valueOf.call(right)
        )
          return false;
      } else if (!equals(left, right, keys)) return false;
      for (const key of keys) {
        if (!Object.prototype.hasOwnProperty.call(right, key)) return false;
        pending.push(Reflect.get(left, key), Reflect.get(right, key));
      }
      continue;
    }
    if (!equals(left, right)) return false;
  }
  return true;
};
