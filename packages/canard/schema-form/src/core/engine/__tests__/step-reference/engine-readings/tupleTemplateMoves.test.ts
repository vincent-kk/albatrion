import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FieldNodeState } from '@/schema-form/core/engine/foundations/types/state';
import { isArrayNode } from '@/schema-form/core/surface';
import { FormWarningCode } from '@/schema-form/errors';

import {
  tupleMoveData,
  tupleMoveSchema,
  tupleMoveTemplate,
  tupleTemplateMoves,
} from '../fixtures/tupleTemplateMoves';

it.each(tupleTemplateMoves)(
  'reads every resulting value, lifetime and snapshot after $name',
  ({ operation, origins, values }) => {
    const evaluations: string[] = [];
    const { root, reports, thrownErrors } = startSceneRun(
      {
        schema: tupleMoveSchema,
        context: {
          first: () => {
            evaluations.push('first');
          },
          second: () => {
            evaluations.push('second');
          },
          tail: () => {
            evaluations.push('tail');
          },
        },
      },
      tupleMoveData.initial,
    );
    if (!isArrayNode(root)) throw new Error('Expected tuple root');
    root.setValue(tupleMoveData.changed);
    const old = [...(root.children ?? [])];
    expect(old).toHaveLength(4);
    for (const row of old)
      row.setState({
        [FieldNodeState.Edited]: true,
        [FieldNodeState.Touched]: true,
      });
    evaluations.length = 0;
    if (operation.kind === 'insert')
      expect(root.insert(operation.index, operation.value)).toBe(values.length);
    else if (operation.kind === 'remove')
      expect(root.remove(operation.index)).toBe(
        ['11', 21, '31'][operation.index],
      );
    else throw new Error('Expected a prefix or boundary edit');

    expect(thrownErrors).toEqual([]);
    expect(root.outputValue).toEqual(values);
    const expectedEvaluations: string[] = [];
    for (const [index, from] of origins.entries()) {
      const node = root.find('/' + index);
      if (!node) throw new Error('Expected live item at ' + index);
      const template = tupleMoveTemplate(index);
      const retained =
        from !== undefined && tupleMoveTemplate(from) === template;
      if (retained) expect(node).toBe(old[from]);
      else {
        expect(old).not.toContain(node);
        expectedEvaluations.push(template);
      }
      expect([node.path, node.value, node.isEdited, node.isTouched]).toEqual([
        '/' + index,
        values[index],
        retained,
        retained,
      ]);
      expect(node.defaultValue).toBe(
        from === undefined ? '80' : tupleMoveData.initial[from],
      );
    }
    expect(evaluations.sort()).toEqual(expectedEvaluations.sort());

    for (const [index, held] of old.slice(0, 2).entries()) {
      const destination = origins.indexOf(index);
      if (
        destination >= 0 &&
        tupleMoveTemplate(destination) === tupleMoveTemplate(index)
      ) {
        held.setValue('91');
        expect(root.find('/' + destination)?.value).toBe(
          destination === 1 ? 91 : '91',
        );
      } else {
        const before = root.outputValue;
        held.setValue('91');
        expect(root.outputValue).toEqual(before);
        expect(reports.at(-1)).toMatchObject({
          code: FormWarningCode.DetachedNodeWrite,
        });
      }
    }
    for (const [index, from] of origins.entries()) {
      const node = root.find('/' + index);
      if (!node) throw new Error('Expected live item at ' + index);
      node.resetSubtree();
      const snapshot = from === undefined ? '80' : tupleMoveData.initial[from];
      expect(node.value).toBe(
        index === 1 ? Number(snapshot) : String(snapshot),
      );
    }
  },
);
