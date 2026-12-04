import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '../../../../../__tests__/fixtures/nodeFromJSONSchema';
import * as objectRoutes from '../utils/projection/assembleFieldProjection/objectRoutes';

it('does not index named routes for an object observed only as a whole', () => {
  const index = vi.spyOn(objectRoutes, 'indexObjectRoutes');
  try {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { 'a/b': { type: 'number' }, b: { type: 'number' } },
      },
      defaultValue: { 'a/b': 1, b: 2 },
    });
    root.find('/a~1b')?.setValue(3);
    expect(root.value).toEqual({ 'a/b': 3, b: 2 });
    expect(index).not.toHaveBeenCalled();
  } finally {
    index.mockRestore();
  }
});
