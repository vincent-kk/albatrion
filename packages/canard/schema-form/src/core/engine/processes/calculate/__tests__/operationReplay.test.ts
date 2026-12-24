import { expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { FieldNodeState } from '../../../foundations/types/state';
import { dispatchMount, dispatchSetState, dispatchSetValue } from '../../dispatch';
import { readFormState } from './fixtures/readFormState';

it('equal form states behave equally', () => {
  for (let seed = 0; seed < 200; seed++) {
    const schema = {
      type: 'object',
      properties: {
        amount: { type: 'number', default: seed },
        fee: { type: 'number', controls: { derived: '../amount * 2' } },
        note: { type: 'string', controls: { active: '../amount >= 0' } },
      },
    };
    // One blueprint for both, because a reading carries the compiled functions of its declarations.
    const options = { cache: new WeakMap() };
    const left = createTestTree(schema, undefined, options).root;
    const right = createTestTree(schema, undefined, options).root;
    dispatchMount(left, {});
    dispatchMount(right, {});
    const leftNote = left.__childrenByName__?.note;
    const rightNote = right.__childrenByName__?.note;
    const leftAmount = left.__childrenByName__?.amount;
    const rightAmount = right.__childrenByName__?.amount;
    if (!leftNote || !rightNote || !leftAmount || !rightAmount)
      throw Error('Expected both fields on each mounted form');
    dispatchSetValue(leftNote, 'left');
    dispatchSetValue(rightNote, 'right');
    dispatchSetValue(leftNote, undefined);
    dispatchSetValue(rightNote, undefined);
    dispatchSetState(leftNote, { [FieldNodeState.Touched]: true });
    expect(readFormState(left), String(seed)).not.toEqual(readFormState(right));
    dispatchSetState(rightNote, { [FieldNodeState.Touched]: true });
    expect(readFormState(left), String(seed)).toEqual(readFormState(right));
    dispatchSetValue(leftAmount, seed + 1);
    dispatchSetValue(rightAmount, seed + 1);
    expect(left.__outputValue__, String(seed)).toEqual(right.__outputValue__);
    expect(readFormState(left), String(seed)).toEqual(readFormState(right));
  }
});
