import type { FieldNode } from '@/schema-form/core/surface';

import { spellDetail } from './spellDetail';
import { isUnrelated } from './unrelatedData';

/**
 * Create a reader that writes down what every live field shows beside its value: its flags, its source, what it keeps
 * out of sight, and which of its objects are the ones it showed before. It subscribes to each field it meets first, and
 * what the fields tell from then on is written down in its order.
 * @param lines - Gains the lines.
 * @returns Reads the form of the given root; called after each input.
 */
export function recordFields(lines: string[]): (root: FieldNode) => void {
  const numbers = new Map<unknown, number>();
  /** Number an object by when it was first met; other values are the same when they are equal. */
  const identify = (value: unknown): unknown => {
    if (value === null || typeof value !== 'object') return typeof value;
    if (!numbers.has(value)) numbers.set(value, numbers.size);
    return numbers.get(value);
  };
  const read = (node: FieldNode): void => {
    if (isUnrelated(node.path)) return;
    const isMet = numbers.has(node);
    lines.push(
      spellDetail([
        node.path,
        node.type,
        identify(node),
        identify(node.value),
        identify(node.outputValue),
        [
          node.isRequired,
          node.isActive,
          node.isVisible,
          node.isReadOnly,
          node.isDisabled,
          node.isMisfit,
        ],
        [node.source, node.defaultValue, node.extras, node.watchValues],
        node.inactiveValues.filter(({ path }) => !isUnrelated(path)),
      ]),
    );
    if (!isMet)
      node.subscribe(
        ({ type, payload }) =>
          void lines.push(spellDetail(['told', node.path, type, payload])),
      );
    for (const child of node.children ?? []) read(child);
  };
  return read;
}
