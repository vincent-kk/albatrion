import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { settleValidation } from '@/schema-form/__tests__/helpers/settleValidation';
import { Form, type FormHandle } from '@/schema-form/components/Form';
import { ErrorVisibility } from '@/schema-form/types';

import { requireRuntimeFieldNode } from '../../../runtime/requireRuntimeFieldNode';

afterEach(cleanup);

it('IR-6 W9 changing the Always policy does not reconnect the root load', async () => {
  const ref = createRef<FormHandle>();
  const schema = { type: 'string' } as const;
  const validator = { compile: () => () => [], compileGuard: () => () => true };
  render(
    <Form
      ref={ref}
      jsonSchema={schema}
      validatorFactory={validator}
      errorVisibility={ErrorVisibility.Never}
    />,
  );
  await settleValidation(() => ref.current?.node);
  const root = requireRuntimeFieldNode(ref.current!.node!);
  const before = [...(root.runtime.listeners?.get(root) ?? [])];
  expect(before.length).toBeGreaterThan(0);
  act(() => ref.current!.revealErrors());
  const after = [...(root.runtime.listeners?.get(root) ?? [])];
  expect(after).toEqual(before);
});
