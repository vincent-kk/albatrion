import { plugin as ajv8 } from '@canard/schema-form-ajv8-plugin';
import { describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import {
  adoptFieldNodeChain,
  dispatchLoadValidation,
  dispatchMount,
  dispatchValidate,
} from '@/schema-form/core/engine/processes/dispatch';
import { FormErrorCode } from '@/schema-form/errors';
import type { JSONSchema } from '@/schema-form/types';

import type { Validator } from '../types/validator';
import { compileValidationEntry } from '../utils/cache/compileValidationEntry';
import { readValidationEntry } from '../utils/cache/readValidationEntry';
import { releaseValidationRoot } from '../utils/lifetime/releaseValidationRoot';
import { retainValidationRoot } from '../utils/lifetime/retainValidationRoot';
import { assertValidationRootReady } from '../utils/run/assertValidationRootReady';

// filid:contract validation-lifetime
describe('same schema id trees', () => {
  it('VALIDATE-045 releases an unmounted same-id root before compiling its replacement', () => {
    const first = { $id: 'urn:replaced', type: 'string' };
    const second = { $id: 'urn:replaced', type: 'number' };
    const compile = vi.fn((_copy: BlueprintSchema) => () => null);
    const release = vi.fn((_root: BlueprintSchema) => undefined);
    const validator: Validator = {
      compile,
      compileGuard: () => () => true,
      release,
    };
    retainValidationRoot(validator, first);
    compileValidationEntry(
      validator,
      first,
      readValidationEntry(validator, first),
    );
    releaseValidationRoot(validator, first);
    expect(release).not.toHaveBeenCalled();

    retainValidationRoot(validator, second);
    compileValidationEntry(
      validator,
      second,
      readValidationEntry(validator, second),
    );
    expect(release).toHaveBeenCalledExactlyOnceWith(compile.mock.calls[0][0]);
    expect(release.mock.calls[0][0]).not.toBe(first);
    expect(compile).toHaveBeenCalledTimes(2);
    expect(release.mock.invocationCallOrder[0]).toBeLessThan(
      compile.mock.invocationCallOrder[1],
    );
  });

  it('VALIDATE-046 ERROR-201 keeps the older tree when a new root fails compilation', async () => {
    const first = { $id: 'urn:shared', type: 'string' };
    const second = { $id: 'urn:shared', type: 'number' };
    const validator: Validator = {
      compile: (copy) => {
        if (typeof copy === 'object' && copy !== null && copy.type === 'number')
          throw new Error('schema with key already exists');
        return () => null;
      },
      compileGuard: () => () => true,
    };
    const oldTree = createDispatchTree(first, undefined, validator);
    dispatchMount(oldTree.root, 'kept');
    retainValidationRoot(validator, first);
    compileValidationEntry(
      validator,
      first,
      readValidationEntry(validator, first),
    );
    const newTree = createDispatchTree(second, undefined, validator);
    dispatchMount(newTree.root, 42);
    await expect(dispatchValidate(newTree.root)).rejects.toMatchObject({
      details: { reason: 'duplicateSchemaId', $id: 'urn:shared' },
    });
    expect(oldTree.root.__outputValue__).toBe('kept');
    expect(await dispatchValidate(oldTree.root)).toEqual([]);
  });

  it('31C-03 does not call an unrelated compile exception a duplicate-id collision', async () => {
    const first = { $id: 'urn:shared-other', type: 'string' };
    const second = { $id: 'urn:shared-other', type: 'number' };
    const validator: Validator = {
      compile: (copy) => {
        if (typeof copy === 'object' && copy !== null && copy.type === 'number')
          throw new Error('unsupported keyword');
        return () => null;
      },
      compileGuard: () => () => true,
    };
    retainValidationRoot(validator, first);
    compileValidationEntry(
      validator,
      first,
      readValidationEntry(validator, first),
    );
    const { root } = createDispatchTree(second, undefined, validator);
    await expect(dispatchValidate(root)).rejects.toMatchObject({
      details: { error: expect.any(Error) },
    });
    try {
      await dispatchValidate(root);
    } catch (failure) {
      expect(failure).not.toHaveProperty('details.reason');
    }
  });

  it('VALIDATE-046 (iii) adopts without compiling and reports duplicate failure at the load entry', () => {
    const first = { $id: 'urn:atomic', type: 'string' };
    const second = { $id: 'urn:atomic', type: 'number' };
    const validator: Validator = {
      compile: (copy) => {
        if (typeof copy === 'object' && copy !== null && copy.type === 'number')
          throw new Error('schema with key already exists');
        return () => null;
      },
      compileGuard: () => () => true,
    };
    const previous = createDispatchTree(first, undefined, validator);
    dispatchMount(previous.root, 'retained');
    retainValidationRoot(validator, first);
    compileValidationEntry(
      validator,
      first,
      readValidationEntry(validator, first),
    );
    const next = createDispatchTree(second, undefined, validator);
    previous.runtime.entryDepth = 1;
    expect(() => adoptFieldNodeChain(previous.root, next.root)).not.toThrow();
    expect(previous.runtime.adoptedRoot).toBe(next.root);
    const report = vi.fn();
    next.runtime.reportValidationFailure = report;
    expect(dispatchLoadValidation(next.root)).toBe(false);
    expect(report).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        details: expect.objectContaining({ reason: 'duplicateSchemaId' }),
      }),
    );
  });

  it('VALIDATE-046 (iii) adopts a separately compiled same-id replacement', async () => {
    const first = { $id: 'urn:atomic-success', type: 'string' };
    const second = { $id: 'urn:atomic-success', type: 'number' };
    const validator: Validator = {
      compile: (copy) => (value) =>
        typeof copy === 'object' && copy !== null && copy.type === typeof value
          ? null
          : [{ dataPath: '', message: 'wrong tree' }],
      compileGuard: () => () => true,
    };
    const previous = createDispatchTree(first, undefined, validator);
    dispatchMount(previous.root, 'old');
    retainValidationRoot(validator, first);
    compileValidationEntry(
      validator,
      first,
      readValidationEntry(validator, first),
    );
    const next = createDispatchTree(second, undefined, validator);
    dispatchMount(next.root, 5);
    previous.runtime.entryDepth = 1;
    adoptFieldNodeChain(previous.root, next.root);
    expect(previous.runtime.adoptedRoot).toBe(next.root);
    expect(await dispatchValidate(previous.root)).toEqual([]);
    expect(await dispatchValidate(next.root)).toEqual([]);
  });
  it('B2 preserves duplicateSchemaId after a failed retry once the competing root is released', async () => {
    const first = { $id: 'urn:compile-time', type: 'string' };
    const second = { $id: 'urn:compile-time', type: 'number' };
    const validator: Validator = {
      compile: (schema) => {
        if (
          typeof schema === 'object' &&
          schema !== null &&
          schema.type === 'number'
        )
          throw new Error('schema with key already exists');
        return () => [];
      },
      compileGuard: () => () => true,
    };
    retainValidationRoot(validator, first);
    compileValidationEntry(
      validator,
      first,
      readValidationEntry(validator, first),
    );
    compileValidationEntry(
      validator,
      second,
      readValidationEntry(validator, second),
    );
    releaseValidationRoot(validator, first);
    const tree = createDispatchTree(second, undefined, validator);
    await expect(dispatchValidate(tree.root)).rejects.toMatchObject({
      details: { reason: 'duplicateSchemaId' },
    });
  });
  it.each([
    [
      'key collision',
      'schema with key or id "urn:later-retain" already exists',
    ],
    [
      'reference collision',
      'reference "urn:later-retain" resolves to more than one schema',
    ],
  ])(
    'round b a later retained root does not relabel a cached %s failure compiled without a competing root',
    async (_name, message) => {
      const first = { $id: 'urn:later-retain', type: 'string' };
      const later = { $id: 'urn:later-retain', type: 'number' };
      const validator: Validator = {
        compile: () => {
          throw new Error(message);
        },
        compileGuard: () => () => true,
      };
      compileValidationEntry(
        validator,
        first,
        readValidationEntry(validator, first),
      );
      retainValidationRoot(validator, later);
      const tree = createDispatchTree(first, undefined, validator);
      const failure = await dispatchValidate(tree.root).catch(
        (error: unknown) => error,
      );
      expect(failure).toMatchObject({
        code: FormErrorCode.ValidatorCompileFailed,
      });
      expect(failure).not.toHaveProperty('details.reason');
      releaseValidationRoot(validator, later);
    },
  );
  it.each([
    ['required', { required: ['a', 'a'] }],
    ['enum', { enum: [1, 1] }],
  ] as const)(
    'VALIDATE-046 ERROR-201 leaves a meta-schema violation (%s) beside a retained same-id root unclassified',
    (name, violation) => {
      const shipped = ajv8.validator;
      const compile = vi.fn((copy: JSONSchema) => shipped.compile(copy));
      const compileGuard = shipped.compileGuard;
      if (!compileGuard) throw new Error('Shipped plugin omitted compileGuard');
      const validator: Validator = {
        compile,
        compileGuard,
        release: shipped.release,
      };
      const valid = { $id: `urn:meta-violation:${name}`, type: 'object' };
      const invalid = { ...valid, ...violation };
      retainValidationRoot(validator, valid);
      compileValidationEntry(
        validator,
        valid,
        readValidationEntry(validator, valid),
      );
      const entry = readValidationEntry(validator, invalid);
      compileValidationEntry(validator, invalid, entry);
      expect(entry.failure).toBeInstanceOf(Error);
      expect(entry.failure).toMatchObject({
        message: expect.stringContaining('must NOT have duplicate items'),
      });
      expect(entry.isDuplicate).not.toBe(true);
      releaseValidationRoot(validator, valid);
      const tree = createDispatchTree(invalid, undefined, validator);
      const calls = compile.mock.calls.length;
      let failure: unknown;
      try {
        assertValidationRootReady(tree.root);
      } catch (error) {
        failure = error;
      }
      expect(failure).toMatchObject({
        code: FormErrorCode.ValidatorCompileFailed,
      });
      expect(failure).not.toHaveProperty('details.reason');
      expect(compile).toHaveBeenCalledTimes(calls);
    },
  );
});
