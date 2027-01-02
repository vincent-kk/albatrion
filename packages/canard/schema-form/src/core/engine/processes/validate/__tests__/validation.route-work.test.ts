import { expect, it, vi } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { ValidationMode } from '@/schema-form/core/engine/foundations/types/state';
import * as pointer from '@/schema-form/helpers/jsonPointer';

import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { requestFieldNodeValidation } from '../utils/run/requestFieldNodeValidation';
import { createRoutingTree } from './fixtures/createRoutingTree';

it('builds active IDs and resolves each issue once for one merged validation run', async () => {
  const properties = Object.fromEntries(
    Array.from({ length: 6 }, (_, index): [string, BlueprintSchema] => [
      'p' + index,
      { type: 'string', controls: { active: 'true' } },
    ]),
  );
  const issues = Object.keys(properties).map((name) => ({
    dataPath: '/' + name,
    message: name,
  }));
  const root = createRoutingTree({
    jsonSchema: { type: 'object', properties },
    defaultValue: Object.fromEntries(
      Object.keys(properties).map((name) => [name, 'a']),
    ),
    validationMode: ValidationMode.OnChange,
    validator: { compile: () => () => issues, compileGuard: () => () => true },
  });
  for (const target of root.children ?? [])
    requestFieldNodeValidation(target, () => {});
  root.runtime.validationCadence?.cancel();
  const paths = vi.spyOn(pointer, 'parsePointer');
  try {
    expect(root.runtime.runValidation?.()).toBe(true);
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(root.runtime.isValidationPending).toBe(false);
    expect(
      (root.children ?? []).every(
        (child) => readFieldNodeErrors(child).length === 1,
      ),
    ).toBe(true);
    expect(paths.mock.calls.length).toBeLessThanOrEqual(issues.length);
  } finally {
    vi.restoreAllMocks();
  }
});
