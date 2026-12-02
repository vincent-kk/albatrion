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
