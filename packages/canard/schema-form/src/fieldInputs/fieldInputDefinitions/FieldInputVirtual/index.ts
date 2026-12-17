import type { FieldInputDefinition } from '@/schema-form/types';
import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import { FieldInputVirtual } from './FieldInputVirtual';

/** Built-in virtual input; matches every virtual node. */
export const FieldInputVirtualDefinition = {
  Component: FieldInputVirtual,
  test: { type: NODE_TYPE_VIRTUAL },
} satisfies FieldInputDefinition;
