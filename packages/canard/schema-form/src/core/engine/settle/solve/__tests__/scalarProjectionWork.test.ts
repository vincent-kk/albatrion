import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '../../../../../__tests__/fixtures/nodeFromJSONSchema';
import * as branchAssembly from '../utils/projection/assembleFieldProjection';

it('projects a childless scalar without assembling a branch', () => {
  const assemble = vi.spyOn(branchAssembly, 'assembleFieldProjection');
  try {
    const node = nodeFromJSONSchema({
      jsonSchema: { type: 'string', options: { omitEmpty: true } },
      defaultValue: '',
    });
    expect(node.value).toBe('');
    expect(node.outputValue).toBeUndefined();
    expect(assemble).not.toHaveBeenCalled();
  } finally {
    assemble.mockRestore();
  }
});
