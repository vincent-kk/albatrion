import { expect, it } from 'vitest';

import { mountFieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { applyAction } from '../../differential-probe/engine/applyAction';
import { createEngine } from '../../differential-probe/engine/createEngine';
import {
  terminalMergeCases,
  terminalWholeValue,
} from '../fixtures/terminalMergeCases';
import { replayReferenceStrategy } from './fixtures/strategy/replayReferenceStrategy';

it.each(terminalMergeCases)(
  'matches the reference merge and whole write at $name',
  ({
    name,
    schema,
    data,
    merge,
    path,
    referenceOnly,
    whole = terminalWholeValue,
  }) => {
    const form = {
      name,
      schema,
      data,
      operations: [merge, { path, value: whole }],
      boundaries: 3,
    };
    const reference = replayReferenceStrategy(form, 'selected');
    expect(reference).toHaveLength(3);
    if (referenceOnly) {
      expect(() => createEngine(form, 'selected')).toThrow(
        expect.objectContaining({ code: FormErrorCode.UnknownJsonSchema }),
      );
      return;
    }
    const { root } = createEngine(form, 'selected');
    mountFieldNode(root, undefined, undefined, { deferValidation: true });

    for (const [index, { final }] of reference.entries()) {
      const operation = form.operations[index - 1];
      if (operation) applyAction(root, operation);
      const node = path === '' ? root : root.find(path);
      const reading = final.readings.get(path);

      expect(node).not.toBeNull();
      expect(reading?.strategy).toBe('terminal');
      expect(node?.strategy).toBe(reading?.strategy);
      expect(node?.value).toEqual(reading?.value);
      expect(node?.source).toEqual(reading?.keptSource);
      expect(root.outputValue).toEqual(final.readings.get('')?.output);
    }
  },
);

it.each(['/p', ''])(
  'merges a terminal array holding an unread object at %j',
  (path) => {
    const form = {
      name: 'terminal array holding an unread object',
      schema: {
        type: 'object' as const,
        properties: {
          p: {
            type: 'array' as const,
            options: { terminal: true },
            items: { type: 'number' as const },
          },
        },
      },
      data: { p: { k: 1 } },
      operations: [{ j: 2 }, { k: 3 }].map((patch) => ({
        path,
        value: path === '' ? { p: patch } : patch,
        merge: true as const,
      })),
      boundaries: 3,
    };
    const reference = replayReferenceStrategy(form, 'public');
    const { root } = createEngine(form, 'public');
    mountFieldNode(root, undefined, undefined, { deferValidation: true });

    expect(
      reference.map(({ final }) => final.readings.get('/p')?.keptSource),
    ).toEqual([{ k: 1 }, { j: 2 }, { k: 3 }]);
    for (const [index, { final }] of reference.entries()) {
      const operation = form.operations[index - 1];
      if (operation) applyAction(root, operation);
      expect(root.find('/p')?.source).toEqual(
        final.readings.get('/p')?.keptSource,
      );
    }
  },
);
