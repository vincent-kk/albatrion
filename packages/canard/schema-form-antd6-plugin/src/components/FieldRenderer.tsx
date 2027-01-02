import type { ReactElement } from 'react';

import { Flex, Typography } from 'antd';

import { EMPTY_OBJECT } from '@winglet/common-utils/constant';
import { isArraySchema } from '@winglet/json-schema/filter';

import type { FieldRendererProps } from '@canard/schema-form';

import { TEXT_STYLE } from './styles';

/**
 * Assemble plugin parts while preserving the existing group structure and empty error line.
 * A nested branch shows its name in a legend carrying `labelId`; a union that shows its children is a
 * group with a title carrying `labelId` in the frame it has for a text. A leaf under a
 * non-array parent shows `Label`; an array item leaf instead gets a hidden title
 * carrying `labelId` and its index for the input's `aria-labelledby`.
 * @param props - Bound field parts, node strategy, indentation depth and title address.
 * @returns The existing group structure composed with registered parts.
 */
export const FieldRenderer = ({
  node,
  depth,
  name,
  labelId,
  Input,
  Label,
  ErrorMessage,
  errorMessage,
  readOnly,
  disabled,
  className,
  style,
}: FieldRendererProps): ReactElement => {
  const isBranch = node.strategy === 'branch';
  const hasErrorMessage =
    errorMessage != null &&
    errorMessage !== '' &&
    typeof errorMessage !== 'boolean';
  const error =
    hasErrorMessage || (depth > 0 && !isBranch) ? (
      <ErrorMessage style={EMPTY_OBJECT}>{errorMessage}</ErrorMessage>
    ) : null;
  if (depth === 0)
    return (
      <>
        <Input
          readOnly={readOnly}
          disabled={disabled}
          {...(className != null && { className })}
          {...(style != null && { style })}
        />
        {error}
      </>
    );

  // The strategy of a union follows the kind of its value. Its frame stays, so that the input in it keeps the caret.
  if (isBranch && node.type !== 'union') {
    return (
      <fieldset
        className={className}
        style={{
          marginBottom: 5,
          marginLeft: 5 * depth,
          ...style,
        }}
      >
        <legend id={labelId}>
          <Typography.Text style={TEXT_STYLE}>{name}</Typography.Text>
        </legend>
        <Input readOnly={readOnly} disabled={disabled} />
        {error}
      </fieldset>
    );
  } else {
    return (
      <div
        role={isBranch ? 'group' : undefined}
        aria-labelledby={isBranch ? labelId : undefined}
        className={className}
        style={{
          marginBottom: 5,
          marginLeft: 5 * depth,
          ...style,
        }}
      >
        <Flex gap={10} vertical={isBranch} align={isBranch ? undefined : 'center'}>
          {!isBranch && node.parentNode && isArraySchema(node.parentNode) === false ? (
            <Label />
          ) : (
            <span hidden={!isBranch} id={labelId}>
              {name}
            </span>
          )}
          <Input readOnly={readOnly} disabled={disabled} />
        </Flex>
        {error}
      </div>
    );
  }
};
