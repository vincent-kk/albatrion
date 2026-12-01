import { expect, it } from 'vitest';

import {
  tupleMoveData,
  tupleMoveSchema,
  tupleMoveTemplate,
  tupleTemplateMoves,
} from './fixtures/tupleTemplateMoves';
import { step } from './step';

it.each(tupleTemplateMoves)(
  'moves the source, instance and comparison key by template after $name',
  ({ operation, origins, values }) => {
    const evaluations: string[] = [];
    const context = {
      first: () => {
        evaluations.push('first');
      },
      second: () => {
        evaluations.push('second');
      },
      tail: () => {
        evaluations.push('tail');
      },
    };
    const loaded = step(tupleMoveSchema, undefined, {
      kind: 'load',
      value: tupleMoveData.initial,
      context,
    });
    const written = step(tupleMoveSchema, loaded.state, {
      path: '',
      value: tupleMoveData.changed,
    });
    evaluations.length = 0;
    const edited = step(tupleMoveSchema, written.state, operation);
    expect(edited.readings.get('')?.output).toEqual(values);
    const expectedEvaluations: string[] = [];
    const newInstances: number[] = [];
    const oldInstances = tupleMoveData.initial.map(
      (_, index) => written.readings.get('/' + index)?.instance,
    );
    for (const [index, from] of origins.entries()) {
      const name = String(index);
      const field = edited.readings.get('/' + name);
      const slot = edited.state.sources.children.get(name);
      if (!field || !slot) throw new Error('Expected live array item');
      const template = tupleMoveTemplate(index);
      const retained =
        from !== undefined && tupleMoveTemplate(from) === template;
      expect(field.value).toBe(values[index]);
      if (retained) {
        expect(field.instance).toBe(oldInstances[from]);
        const previousSlot = written.state.sources.children.get(String(from));
        if (!previousSlot) throw new Error('Expected original item slot');
        expect(edited.state.memory.keys.get(slot.id)).toEqual(
          written.state.memory.keys.get(previousSlot.id),
        );
      } else {
        expect(oldInstances).not.toContain(field.instance);
        expectedEvaluations.push(template);
        newInstances.push(field.instance);
      }
    }
    expect(evaluations.sort()).toEqual(expectedEvaluations.sort());
    expect(edited.interactionResets ?? []).toEqual(newInstances);

    const snapshot = origins.map((from) =>
      from === undefined ? '80' : tupleMoveData.initial[from],
    );
    expect(edited.state.loadSnapshot).toEqual(tupleMoveData.initial);
    let current = edited;
    for (const [index, instance] of oldInstances.slice(0, 2).entries()) {
      if (instance === undefined)
        throw new Error('Expected held prefix instance');
      const before = current.readings.get('')?.output;
      current = step(tupleMoveSchema, current.state, {
        kind: 'setHeld',
        instance,
        value: '91',
      });
      const destination = origins.indexOf(index);
      if (
        destination >= 0 &&
        tupleMoveTemplate(destination) === tupleMoveTemplate(index)
      ) {
        expect(current.readings.get('/' + destination)?.value).toBe(
          destination === 1 ? 91 : '91',
        );
      } else {
        expect(current.readings.get('')?.output).toEqual(before);
        expect(current.warnings).toEqual(['detached-write']);
      }
    }
    for (const [index, source] of snapshot.entries()) {
      const path = '/' + index;
      current = step(tupleMoveSchema, current.state, { kind: 'reset', path });
      expect(current.readings.get(path)?.value).toBe(
        index === 1 ? Number(source) : String(source),
      );
    }
  },
);
