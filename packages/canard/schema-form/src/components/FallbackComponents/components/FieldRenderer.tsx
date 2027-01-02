import type { ReactElement } from 'react';
import type { CSSProperties } from 'react';
import { useCallback, useSyncExternalStore } from 'react';

import { NOOP_FUNCTION } from '@winglet/common-utils/constant';
import { isArraySchema } from '@winglet/json-schema/filter';

import { FieldNodeEventType } from '@/schema-form/core';
import type { FieldRendererProps } from '@/schema-form/types';
import {
  NODE_STRATEGY_BRANCH,
} from '@/schema-form/constants/fieldNodeStrategies';
import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';
import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

/** Smaller text for the error message under a field. */
const LABEL_NOTE_STYLE: CSSProperties = { fontSize: '0.85em' };

/** Space between the label text and the input. */
const LABEL_GAP_STYLE: CSSProperties = { marginRight: 5 };

/**
 * Assemble the default group from bound parts while preserving branch accessibility.
 * A branch shows its name in a legend carrying `labelId`; a union that shows its children is a group
 * with a title carrying `labelId` in the frame it has for a text. A leaf under a non-array
 * parent shows `Label`; an array item leaf instead gets a hidden title carrying
 * `labelId` and its index for the inputs that reference it through `aria-labelledby`.
 * @param props - Bound field parts, node strategy, indentation depth and title address.
 * @returns The input alone at the root, otherwise the titled group.
 */
export const FieldRenderer = ({
  node,
  depth,
  labelId,
  Label,
  ErrorMessage,
  Input,
  errorMessage,
  style,
  className,
}: FieldRendererProps): ReactElement => {
  const canSwitch =
    depth !== 0 &&
    (node.type === SCHEMA_TYPE_OBJECT || node.type === SCHEMA_TYPE_ARRAY || node.type === NODE_TYPE_UNION);
  const subscribe = useCallback(
    (listener: () => void) =>
      canSwitch
        ? node.subscribe(({ type }) => {
            if (type & FieldNodeEventType.UpdateChildren) listener();
          })
        : NOOP_FUNCTION,
    [canSwitch, node],
  );
  const getStrategy = useCallback(() => node.strategy, [node]);
  const strategy = useSyncExternalStore(subscribe, getStrategy, getStrategy);
  if (depth === 0) return <Input />;

  const isGroup = strategy === NODE_STRATEGY_BRANCH;
  // The strategy of a union follows the kind of its value. Its frame stays, so that the input in it keeps the caret.
  if (isGroup && node.type !== NODE_TYPE_UNION) {
    return (
      <fieldset
        style={{
          marginBottom: 5,
          marginLeft: 5 * depth,
          ...style,
        }}
        className={className}
      >
        <legend id={labelId}>{node.name}</legend>
        <div>
          {errorMessage != null && (
            <ErrorMessage style={LABEL_NOTE_STYLE}>{errorMessage}</ErrorMessage>
          )}
        </div>
        <div>
          <Input />
        </div>
      </fieldset>
    );
  } else {
    return (
      <div
        role={isGroup ? 'group' : undefined}
        aria-labelledby={isGroup ? labelId : undefined}
        style={{
          marginBottom: 5,
          marginLeft: 5 * depth,
          ...style,
        }}
        className={className}
      >
        {!isGroup && node.parentNode && isArraySchema(node.parentNode) === false ? (
          <Label style={LABEL_GAP_STYLE} />
        ) : (
          <span hidden={!isGroup} id={labelId}>
            {node.name}
          </span>
        )}
        <Input />
        <br />
        {errorMessage != null && (
          <ErrorMessage style={LABEL_NOTE_STYLE}>{errorMessage}</ErrorMessage>
        )}
      </div>
    );
  }
};
