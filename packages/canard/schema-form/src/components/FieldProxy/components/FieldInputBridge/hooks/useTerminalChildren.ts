import { useCallback, useMemo, useSyncExternalStore } from 'react';

import { NOOP_FUNCTION } from '@winglet/common-utils/constant';

import type { Fn } from '@aileron/declare';

import {
  BIT_FLAG_00,
  BIT_FLAG_01,
  BIT_MASK_NONE,
} from '@/schema-form/constants/bitmask';
import type { FieldNode } from '@/schema-form/core';
import { FormWarningCode } from '@/schema-form/errors';
import { useFormErrorContext } from '@/schema-form/providers/FormErrorContext';
import { ARRAY_LENGTH_PROPERTY } from '@/schema-form/constants/arrayProperty';
import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import {
  FORM_ERROR_LEVEL_WARNING,
  FORM_ERROR_ORIGIN_RENDER,
} from '@/schema-form/constants/formError';
import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { ChildField } from '../type';

/** A property key made only of digits, as an array index read. */
const NUMERIC_KEY = /^\d+$/;

/** Shared immutable child list for strategies that need no read detector; frozen once at module load. */
// eslint-disable-next-line no-restricted-syntax -- Exposed as the mutable ChildField[] contract.
const EMPTY_CHILDREN = Object.freeze([]) as unknown as ChildField[];

/** Read-detector state after the input's owning layout effect commits. */
const COMMITTED = BIT_FLAG_00;
/** Read-detector state after the first observable empty-list access. */
const ACCESSED = BIT_FLAG_01;
/** Mask that clears the accessed bit from the read-detector state. */
const CLEAR_ACCESSED_MASK = ~ACCESSED;

/**
 * The input's child list and the marker its owning layout effect calls on every commit
 * where the pair changes; the marker reports a child read made before that commit.
 */
type TerminalChildren = readonly [children: ChildField[], commit: Fn];

/** Child list and commit marker of an input whose children need no read detector. */
const UNDETECTED: TerminalChildren = Object.freeze([EMPTY_CHILDREN, () => {}]);

/**
 * Detect terminal child-list reads; deferred warnings retain the read's load scope
 * and are dropped after the input's own root retires.
 * @param node - Live node whose terminal strategy has no child fields.
 * @returns A stable empty list, with a read detector for object and array terminals in
 *          development, and the commit marker that
 *          the input's layout effect must call before any other work, in place of an effect of its own.
 */
export const useTerminalChildren = (node: FieldNode): TerminalChildren => {
  const reporter = useFormErrorContext();
  const { strategy, type } = node;
  const detectableType =
    process.env.NODE_ENV !== 'production' &&
    strategy === NODE_STRATEGY_TERMINAL &&
    (type === SCHEMA_TYPE_OBJECT || type === SCHEMA_TYPE_ARRAY)
      ? type
      : null;
  const subscribe = useCallback(
    (listener: Fn) =>
      (detectableType && reporter?.subscribeLoad?.(listener)) || NOOP_FUNCTION,
    [detectableType, reporter],
  );
  const getLoadEpoch = useCallback(
    () => (detectableType ? (reporter?.loadEpoch ?? 0) : 0),
    [detectableType, reporter],
  );
  const loadEpoch = useSyncExternalStore(subscribe, getLoadEpoch, getLoadEpoch);
  const detector = useMemo(() => {
    if (!detectableType || !reporter) return undefined;
    let accessed = BIT_MASK_NONE;
    let readLoad = reporter.loadEpoch;
    const get = (
      target: object,
      key: string | symbol,
      receiver?: unknown,
    ): unknown => {
      if (readLoad !== reporter.loadEpoch) {
        readLoad = reporter.loadEpoch;
        accessed &= CLEAR_ACCESSED_MASK;
      }
      if (
        node.strategy === NODE_STRATEGY_TERMINAL &&
        !(accessed & ACCESSED) &&
        (key === ARRAY_LENGTH_PROPERTY ||
          key === Symbol.iterator ||
          (typeof key === 'string' && NUMERIC_KEY.test(key)))
      ) {
        accessed |= ACCESSED;
        if (accessed & COMMITTED) {
          const scope = reporter.warningScope;
          queueMicrotask(() => {
            if (reporter.root !== node.rootNode) return;
            reporter.reportInLoad(
              {
                level: FORM_ERROR_LEVEL_WARNING,
                origin: FORM_ERROR_ORIGIN_RENDER,
                code: FormWarningCode.ChildFieldsReadOnTerminal,
                message: 'Terminal inputs have no child fields',
                path: node.path,
              },
              scope,
            );
          });
        }
      }
      return Reflect.get(target, key, receiver);
    };
    const commit = () => {
      accessed |= COMMITTED;
      if (accessed & ACCESSED)
        reporter.report({
          level: FORM_ERROR_LEVEL_WARNING,
          origin: FORM_ERROR_ORIGIN_RENDER,
          code: FormWarningCode.ChildFieldsReadOnTerminal,
          message: 'Terminal inputs have no child fields',
          path: node.path,
        });
    };
    return (epoch: number): TerminalChildren => {
      if (readLoad !== epoch) {
        readLoad = epoch;
        accessed &= CLEAR_ACCESSED_MASK;
      }
      return [new Proxy<ChildField[]>(EMPTY_CHILDREN, { get }), commit];
    };
  }, [node, reporter, detectableType]);
  // Renew the list's identity without replacing the input's lifecycle marker.
  return useMemo(
    () => detector?.(loadEpoch) ?? UNDETECTED,
    [detector, loadEpoch],
  );
};
