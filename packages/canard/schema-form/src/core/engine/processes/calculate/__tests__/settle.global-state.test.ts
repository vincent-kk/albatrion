import { describe, expect, it } from 'vitest';

import { FieldNodeState } from '@/schema-form/core/engine/foundations/types/state';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-write-global-state
describe('EVENT-062 43C-01 settlement shape counts', () => {
  it('adds a true key on entry, removes it on exit, and adds it on re-entry', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        target: { type: 'string', controls: { active: '../flag' } },
      },
    });
    const createNode = root.runtime.nodeFactory;
    root.runtime.nodeFactory = (entry, parent, runtime, ...rest) => {
      const node = createNode(entry, parent, runtime, ...rest);
      if ('name' in entry && entry.name === 'target')
        node.__state__ = { [FieldNodeState.Edited]: true };
      return node;
    };
    writeFieldNode(
      root,
      { flag: true, target: 'value' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.runtime.globalState).toEqual({ [FieldNodeState.Edited]: true });
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.runtime.globalState).toEqual({});
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.runtime.globalState).toEqual({ [FieldNodeState.Edited]: true });
  });
});
