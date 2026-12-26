import { expect, it } from 'vitest';

import { step } from '../step';
import type { Result } from '../types';
import { staticAddressKindWitnesses } from './fixtures/staticAddressKindWitnesses';

it.each(staticAddressKindWitnesses)(
  '$name',
  ({ schema, path, load, writes, readings }) => {
    let result: Result | undefined;
    let instance: number | undefined;
    const operations = [
      { kind: 'load' as const, value: load },
      ...(writes ?? []),
    ];
    operations.forEach((operation, index) => {
      result = step(schema, result?.state, operation);
      const reading = result.readings.get(path);
      expect(reading?.isLive).toBe(true);
      expect([reading?.types, reading?.nodeType, reading?.value]).toEqual(
        readings[index],
      );
      expect(reading?.isMisfit).toBeUndefined();
      instance ??= reading?.instance;
      expect(reading?.instance).toBe(instance);
    });
  },
);
