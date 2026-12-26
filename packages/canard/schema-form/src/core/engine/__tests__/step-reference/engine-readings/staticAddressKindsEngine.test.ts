import { expect, it } from 'vitest';

import { isArray } from '@winglet/common-utils/filter';

import { buildFieldNodeTree, mountFieldNode } from '../../../../surface';
import { restateTypeConflicts } from '../../fixtures/restateTypeConflicts';
import { step } from '../step';
import type { Result } from '../types';
import { staticAddressKindWitnesses } from './fixtures/staticAddressKindWitnesses';

it.each(staticAddressKindWitnesses)(
  '$name',
  ({ schema, path, load, writes, readings }) => {
    const root = buildFieldNodeTree({ jsonSchema: schema });
    const handle = () => root.find(path);
    let first: ReturnType<typeof handle>;
    let result: Result | undefined;
    let instance: number | undefined;
    const operations = [
      { kind: 'load' as const, value: load },
      ...(writes ?? []),
    ];
    operations.forEach((operation, index) => {
      result = step(schema, result?.state, operation);
      const reading = restateTypeConflicts(result.readings).get(path);
      const apply = () => {
        if ('kind' in operation) mountFieldNode(root, operation.value);
        else root.find(operation.path)?.setValue(operation.value);
      };
      if (reading?.hasTypeConflict)
        expect(apply).toThrow('Active declarations conflict at ' + path);
      else apply();
      expect(reading?.isLive).toBe(true);
      const [types, nodeType, value] = readings[index];
      // The step reference's own table reads the first declaration of a conflict.
      expect([reading?.types, reading?.nodeType, reading?.value]).toEqual([
        types,
        nodeType,
        reading?.hasTypeConflict ? undefined : value,
      ]);
      expect(reading?.isMisfit).toBe(reading?.hasTypeConflict);
      instance ??= reading?.instance;
      expect(reading?.instance).toBe(instance);
      const field = handle();
      if (!field) throw new Error('Expected the selected field');
      first ??= field;
      expect(field).toBe(first);
      expect(field.type).toBe(reading?.nodeType);
      expect(field.value).toEqual(reading?.value);
      expect(field.isMisfit).toBe(reading?.hasTypeConflict ?? false);
      const callback =
        result.state.committedCallbacks?.schemas.get(path)?.jsonSchema;
      const hint = field.jsonSchema;
      if (typeof hint === 'boolean') throw new Error('Expected a schema hint');
      if (field.type !== 'virtual') {
        const accepted = isArray(hint.type) ? [...hint.type] : [hint.type];
        if (hint.nullable && !accepted.includes('null')) accepted.push('null');
        expect(accepted).toEqual(reading?.types);
        if (!accepted.includes('null'))
          expect(hint).not.toHaveProperty('nullable');
      }
      if (path.endsWith('/tag') && reading?.value === '?') {
        expect(callback).not.toHaveProperty('title');
        expect(callback).not.toHaveProperty('default');
        expect(hint).not.toHaveProperty('title');
        expect(hint).not.toHaveProperty('const');
        expect(hint).not.toHaveProperty('default');
      }
    });
  },
);
