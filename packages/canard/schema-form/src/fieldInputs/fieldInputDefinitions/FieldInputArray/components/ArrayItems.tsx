import {
  type CSSProperties,
  type ReactElement,
  memo,
  useCallback,
  useLayoutEffect,
  useRef,
} from 'react';

import type { Nullable } from '@aileron/declare';

import { resolveFocusTarget } from '@/schema-form/helpers/focusTarget';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import { useWorkspaceContext } from '@/schema-form/providers/WorkspaceContext';
import type { FieldInputProps } from '@/schema-form/types';

import { fillArraySlot } from '../utils/fillArraySlot';
import { readSlotKind } from '../utils/readSlotKind';
import { Button } from './Button';
import { EmptySlot } from './EmptySlot';

/**
 * One array row: the item, then its remove button on the item's first text line.
 * Top alignment would pin the button to a fieldset's legend line; centring drifts it towards the next item.
 */
const ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  gap: 5,
};

/** Keeps the add button at its own width in the column list instead of stretching to the full row. */
const ADD_BUTTON_STYLE: CSSProperties = { alignSelf: 'flex-start' };

/** Prefix of a current-node-relative JSON Pointer. */
const CURRENT_PREFIX = `${$.Current}${$.Separator}`;

/** Rebuild rows only when their identity, structure or presentation changes. */
export const ArrayItems = memo(function ArrayItems({
  node,
  jsonSchema,
  readOnly,
  disabled,
  ChildFields,
  style,
  onChange,
  length,
}: Pick<
  FieldInputProps<any[]>,
  | 'node'
  | 'jsonSchema'
  | 'readOnly'
  | 'disabled'
  | 'ChildFields'
  | 'style'
  | 'onChange'
> & {
  /** Positions that the array holds. One that nothing declares has no row, so there can be fewer rows. */
  length: number;
}): ReactElement {
  const handleClick = useCallback(() => {
    node.push();
  }, [node]);
  /** Remove the clicked row; React supplies its button, and direct sibling order is the order of the children. */
  const handleRemoveClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const row = event.currentTarget.parentElement!;
      const order = Array.prototype.indexOf.call(
        row.parentElement!.children,
        row,
      );
      const child = node.children?.[order];
      if (child) node.remove(Number(child.name));
    },
    [node],
  );
  const container = useRef<HTMLDivElement>(null);
  const { inputPositions } = useWorkspaceContext();
  const focusRow = useRef<Nullable<number>>(null);
  /** Write a slot position as input, then let the commit that mounts its row take focus. */
  const handleSlotWrite = useCallback(
    (index: number, value: unknown) => {
      focusRow.current = index;
      onChange(fillArraySlot(node.value, index, value));
    },
    [node, onChange],
  );
  useLayoutEffect(() => {
    const index = focusRow.current;
    if (index === null || index >= length) return;
    focusRow.current = null;
    const order =
      node.children?.findIndex(({ name }) => Number(name) === index) ?? -1;
    const row = container.current?.children[order];
    if (!row) return;
    const child = node.children?.[order];
    for (const [element, position] of inputPositions) {
      const { focusTarget } = position;
      if (position.node !== child || !focusTarget || !row.contains(element))
        continue;
      const anchor = resolveFocusTarget(null, focusTarget, row.ownerDocument);
      if (anchor) {
        anchor.focus();
        return;
      }
    }
    resolveFocusTarget(row, null)?.focus();
  });
  const rows: ReactElement[] = [];
  for (let index = 0; ChildFields && index < ChildFields.length; index++) {
    const ChildField = ChildFields[index];
    const key = ChildField.key;
    rows.push(
      <div key={key} style={ROW_STYLE}>
        <ChildField key={key} />
        {!readOnly && (
          <Button
            title="remove item"
            label="Remove"
            disabled={disabled}
            index={index}
            onClick={handleRemoveClick}
          />
        )}
      </div>,
    );
  }
  const slotEnd = Math.min(
    jsonSchema.minItems ?? 0,
    jsonSchema.maxItems ?? Infinity,
  );
  for (let index = length; index < slotEnd; index++)
    rows.push(
      <EmptySlot
        key={'slot:' + index}
        index={index}
        kind={readSlotKind(
          jsonSchema,
          index,
          node.find(CURRENT_PREFIX + index)?.jsonSchema,
        )}
        readOnly={readOnly}
        disabled={disabled}
        onWrite={handleSlotWrite}
      />,
    );
  return (
    <div
      ref={container}
      style={{ display: 'flex', flexDirection: 'column', gap: 5, ...style }}
    >
      {rows}
      {!readOnly && (jsonSchema.maxItems ?? Infinity) > length && (
        <Button
          title="add item"
          label="Add item"
          disabled={disabled}
          onClick={handleClick}
          style={ADD_BUTTON_STYLE}
        />
      )}
    </div>
  );
});
