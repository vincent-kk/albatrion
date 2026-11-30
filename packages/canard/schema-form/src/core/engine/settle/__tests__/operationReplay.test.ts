import { expect, it } from 'vitest';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { blueprint } from '../../blueprint';
import { WriteOption } from '../../types/value';
import { settle } from '../settle';
import { SettlementRecord } from '../utils/operation/SettlementRecord';
import { callerWrite } from '../utils/operation/callerWrite';
import { createSettlementState } from '../utils/operation/createSettlementState';
import { readFormState } from '../utils/operation/readFormState';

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
    const analysis = blueprint(schema, {
      bindUnionChildren: true,
      deferRecursiveShape: true,
    });
    const options = { disableAutomaticWrites: false, unsetOnInactive: false };
    const left = createSettlementState(analysis, options);
    const right = createSettlementState(analysis, options);
    const leftRoot = createTestTree(schema).root;
    const rightRoot = createTestTree(schema).root;
    leftRoot.runtime.settlementState = new SettlementRecord(left);
    rightRoot.runtime.settlementState = new SettlementRecord(right);
    const load = {
      kind: 'load',
      scope: 'mount',
      value: {},
      option: WriteOption.None,
    } as const;
    settle(left, load);
    settle(right, load);
    settle(left, {
      kind: 'write',
      write: callerWrite({ path: ['note'] }, 'left', WriteOption.None),
    });
    settle(right, {
      kind: 'write',
      write: callerWrite({ path: ['note'] }, 'right', WriteOption.None),
    });
    const clear = {
      kind: 'write',
      write: callerWrite({ path: ['note'] }, undefined, WriteOption.None),
    } as const;
    settle(left, clear);
    settle(right, clear);
    expect(readFormState(leftRoot), String(seed)).toEqual(
      readFormState(rightRoot),
    );
    const next = {
      kind: 'write',
      write: callerWrite({ path: ['amount'] }, seed + 1, WriteOption.None),
    } as const;
    expect(settle(left, next), String(seed)).toEqual(settle(right, next));
    expect(readFormState(leftRoot), String(seed)).toEqual(
      readFormState(rightRoot),
    );
  }
});
