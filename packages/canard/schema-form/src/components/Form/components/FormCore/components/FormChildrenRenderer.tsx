import type { ReactElement } from 'react';
import { type ReactNode, memo } from 'react';

import type { Fn } from '@aileron/declare';

import { FieldNodeEventType } from '@/schema-form/core';
import { useFieldNodeTracker } from '@/schema-form/hooks';
import { useRootNodeContext } from '@/schema-form/providers';
import type {
  AllowedValue,
  InferValueType,
  JSONSchema,
} from '@/schema-form/types';

import type { FormChildrenProps } from '../types/props';

/** Root-node events that re-run the function-children render-prop. */
const RERENDERING_EVENT =
  FieldNodeEventType.UpdateValue |
  FieldNodeEventType.UpdateGlobalError |
  FieldNodeEventType.RequestRefresh |
  FieldNodeEventType.RequestRemount;

interface FormChildrenRendererProps<
  Schema extends JSONSchema,
  Value extends AllowedValue,
> {
  render: Fn<[props: FormChildrenProps<Schema, Value>], ReactNode>;
}

const FormChildrenRendererInner = <
  Schema extends JSONSchema,
  Value extends AllowedValue = InferValueType<Schema>,
>({
  render,
}: FormChildrenRendererProps<Schema, Value>): ReactElement => {
  const rootNode = useRootNodeContext();
  useFieldNodeTracker(rootNode, RERENDERING_EVENT);
  return (
    <>
      {render({
        // Put together with the schemas of the children only for a function that reads it.
        get jsonSchema() {
          return rootNode?.jsonSchema;
        },
        node: rootNode,
        defaultValue: rootNode?.defaultValue,
        value: rootNode?.value,
        errors: rootNode?.globalErrors || undefined,
      } as FormChildrenProps<Schema, Value>)}
    </>
  );
};

/**
 * Connects function children (render-prop) to the node event system with the
 * same tracker idiom `FieldProxy` uses: matching root events bump a
 * version and the render-prop reads live node state during render. React
 * batches version bumps raised in the same event/microtask, so one edit
 * re-runs the render-prop once.
 */
export const FormChildrenRenderer = memo(
  FormChildrenRendererInner,
) as typeof FormChildrenRendererInner;
