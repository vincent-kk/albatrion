// Same-ajv path comparison: form validation versus direct Ajv on the authored schema.
// The cross-implementation oracle (TEST-001) awaits a non-ajv validator plugin.
import Ajv from 'ajv';
import type { AnySchema } from 'ajv';
import { describe, expect, it } from 'vitest';

import { validationScenarios } from '@aileron/schema-form-scenarios';

import {
  type TestFieldNode,
  isTestFieldNode,
} from '@/schema-form/core/__tests__/fixtures/testFieldNode';
import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import type { BlueprintSchema } from '@/schema-form/core/engine/blueprint';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '@/schema-form/core/engine/settle';
import { ValidationMode } from '@/schema-form/core/engine/types/state';
import { SetValueOption } from '@/schema-form/core/surface';

const uniquePaths = (paths: string[]): string[] =>
  paths.filter((path, index) => paths.indexOf(path) === index).sort();

// filid:contract scenario-differential
describe('same-ajv path comparison on the core node tree', () => {
  it.each(validationScenarios)('$name', async (scenario) => {
    const direct = new Ajv({
      strict: false,
      allErrors: true,
      validateSchema: false,
    });
    const validateDirect = direct.compile(scenario.schema as AnySchema);
    const { root, runtime } = makeFieldNodeTree(
      scenario.schema as BlueprintSchema,
    );
    Reflect.set(runtime, 'validationMode', ValidationMode.OnRequest);
    if (!isTestFieldNode(root)) throw new Error('Expected a runtime FieldNode');
    const record: TestFieldNode = root;
    loadFieldNodeAtMount(
      record,
      scenario.initialValue,
      SetValueOption.Overwrite,
    );

    for (const step of scenario.steps) {
      if (step.action !== 'setValue')
        throw new Error(`Unsupported path comparison step: ${step.action}`);
      const node = root.find(step.path);
      if (!node) throw new Error(`Missing scenario node: ${step.path}`);
      node.setValue(step.value);
      const issues = await root.validate();
      const emitted = JSON.parse(JSON.stringify(root.outputValue));
      const directValid = validateDirect(emitted);

      expect(issues.length === 0).toBe(directValid);
      expect(directValid).toBe(
        scenario.name === 'validation.union-type-error-on-node',
      );
      expect(uniquePaths(issues.map((issue) => issue.dataPath))).toEqual(
        uniquePaths(
          (validateDirect.errors ?? []).map((error) => error.instancePath),
        ),
      );
      if (step.expect?.outputValue !== undefined)
        expect(emitted).toEqual(step.expect.outputValue);
      if (scenario.name === 'validation.if-only-oneof-invalid')
        expect(issues.map((issue) => issue.keyword)).toContain('oneOf');
      if (scenario.name === 'validation.union-type-error-on-node') {
        expect(root.find('/choice')?.errors).toEqual([]);
        expect(root.find('/choice')?.isMisfit).toBe(true);
      }
    }
  });
});
