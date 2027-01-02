import type { ReactElement } from 'react';

import type { FieldInputProps } from '@/schema-form/types';

import { FieldInputObjectDefinition } from '../FieldInputObject';
import { UnionDraft } from './components/UnionDraft';

/** Render the live children supplied by the binding or the union's text draft. */
export const FieldInputUnion = (props: FieldInputProps): ReactElement => {
  const { ChildFields } = props;
  return ChildFields?.length ? (
    <FieldInputObjectDefinition.Component ChildFields={ChildFields} />
  ) : (
    <UnionDraft {...props} />
  );
};
