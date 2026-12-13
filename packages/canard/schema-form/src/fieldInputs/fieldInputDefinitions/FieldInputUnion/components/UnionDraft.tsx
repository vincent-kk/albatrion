import type { ReactElement } from 'react';
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';

import { isArray } from '@winglet/common-utils/filter';
import { useHandle } from '@winglet/react-utils/hook';

import { interpretFieldNodeDraft } from '@/schema-form/core';
import type { FieldInputProps } from '@/schema-form/types';
import {
  SCHEMA_TYPE_BOOLEAN,
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NUMBER,
  SCHEMA_TYPE_STRING,
} from '@/schema-form/constants/jsonSchemaTypes';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import { FieldInputString } from '../../FieldInputString';
import {
  UNION_DRAFT_STATE_NONE,
  UNION_DRAFT_STATE_PENDING,
} from '../constants/unionDraft';
import { readUnionDisplay } from '../utils/readUnionDisplay';

/** Wrap the string fallback with a local draft interpreted only against live union types. */
export const UnionDraft = (props: FieldInputProps): ReactElement => {
  const { node, value, nullable, schemaType, jsonSchema, misfit } = props;
  const display = useMemo(
    () => readUnionDisplay(value, nullable),
    [value, nullable],
  );

  const effectiveTypes = useMemo(() => {
    const authored = isArray(schemaType) ? schemaType : [schemaType];
    const type = jsonSchema.type;
    const effective: readonly string[] = isArray(type)
      ? type
      : type === undefined
        ? authored
        : [type];
    const result: Array<(typeof authored)[number]> = [];
    for (let index = 0, count = authored.length; index < count; index++)
      if (index in authored && effective.includes(authored[index]))
        result.push(authored[index]);
    return result;
  }, [schemaType, jsonSchema]);
  let editable = !display.structured;
  if (editable) {
    editable = false;
    for (let index = 0, count = effectiveTypes.length; index < count; index++) {
      const kind = effectiveTypes[index];

      if (
        kind === SCHEMA_TYPE_STRING ||
        kind === SCHEMA_TYPE_NUMBER ||
        kind === SCHEMA_TYPE_INTEGER ||
        kind === SCHEMA_TYPE_BOOLEAN
      ) {
        editable = true;
        break;
      }
    }
  }

  const [text, setText] = useState(display.text);
  const draft = useRef<
    typeof UNION_DRAFT_STATE_NONE | typeof UNION_DRAFT_STATE_PENDING | 'sent'
  >(UNION_DRAFT_STATE_NONE);
  const composing = useRef(false);
  const editDraft = useHandle((next: string) => {
    setText(next);
    draft.current = UNION_DRAFT_STATE_PENDING;
    if (composing.current || !editable || props.readOnly || props.disabled)
      return;
    const source = next === EMPTY_STRING ? undefined : next;
    if (!interpretFieldNodeDraft(node, source).isMember) return;
    draft.current = 'sent';
    props.onChange(source);
  });
  const handleChange = useHandle((event: ChangeEvent<HTMLInputElement>) =>
    editDraft(event.target.value),
  );
  useEffect(() => {
    if (draft.current === UNION_DRAFT_STATE_NONE) setText(display.text);
  }, [display.text]);
  const invalid = misfit || display.invalid;
  return (
    <FieldInputString
      {...props}
      defaultValue={display.text}
      readOnly={props.readOnly || !editable}
      inputProps={{
        value: text,
        defaultValue: undefined,
        'aria-invalid': invalid || undefined,
        onChange: handleChange,
        onCompositionStart: () => {
          composing.current = true;
        },
        onCompositionEnd: (event) => {
          composing.current = false;
          editDraft(event.currentTarget.value);
        },
        onBlur: () => {
          if (composing.current || draft.current !== UNION_DRAFT_STATE_PENDING)
            return;
          draft.current = UNION_DRAFT_STATE_NONE;
          setText(readUnionDisplay(node.value, nullable).text);
        },
      }}
    />
  );
};
