import { expect, it, vi } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { engineModes } from '../../utils/cache/engineModes';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import * as traversal from '../utils/compute/dirtyChildren';
import { getDependencyIndex } from '../utils/dependencies/getDependencyIndex';
import * as registration from '../utils/dependencies/registerRecalculation';
import { writeFieldNode } from '../utils/write/writeFieldNode';
import { gateTableCases } from './fixtures/gate-table/gateTableCases';

it('keeps registration owners and dirtyChildren sweeps constant at N=5 and N=80', () => {
  const mode = engineModes.gateSelection;
  const wheel = engineModes.gateWheel;
  const rows: {
    count: number;
    mode: string;
    owners: number[];
    sweeps: number;
    dormant: number;
  }[] = [];
  try {
    engineModes.setMode('gateWheel', 'skip');
    for (const count of [5, 80])
      for (const selection of ['off', 'table'] as const) {
        engineModes.setMode('gateSelection', selection);
        const { root, blueprint } = createTestTree(
          gateTableCases[count === 5 ? 0 : 1].schema,
        );
        loadFieldNodeAtMount(root, { kind: 'kind_0' }, WriteOption.Overwrite);
        const index = getDependencyIndex(blueprint);
        const affectedOwners = index.affectedOwners;
        const split = index.registerAffectedOwners;
        const register = registration.registerRecalculation;
        const dirty = traversal.dirtyChildren;
        const row = {
          count,
          mode: selection,
          owners: [] as number[],
          sweeps: 0,
          dormant: 0,
        };
        let visited = 0;
        vi.spyOn(index, 'affectedOwners').mockImplementation((...args) => {
          const owners = affectedOwners.apply(index, args);
          visited += owners.length;
          return owners;
        });
        vi.spyOn(index, 'registerAffectedOwners').mockImplementation(
          (changed, node, sink) =>
            split.call(index, changed, node, {
              ...sink,
              registerOwner: (...args) => {
                visited++;
                sink.registerOwner(...args);
              },
            }),
        );
        vi.spyOn(registration, 'registerRecalculation').mockImplementation(
          (context) => {
            visited = 0;
            register(context);
            row.owners.push(visited);
            if (row.owners.length === 1)
              row.dormant = [...context.dirtyPaths].filter(
                (path) =>
                  path.startsWith('/payload_') &&
                  !root.__childrenByName__?.[path.slice(1)],
              ).length;
          },
        );
        vi.spyOn(traversal, 'dirtyChildren').mockImplementation(
          (node, context) => {
            row.sweeps +=
              context.dirtyChildrenByParent.get(node.path)?.size ?? 0;
            return dirty(node, context);
          },
        );
        try {
          writeFieldNode(
            root.__childrenByName__!.kind,
            `kind_${count - 1}`,
            FieldNodeWriteKind.Input,
            WriteOption.Overwrite,
          );
        } finally {
          vi.restoreAllMocks();
        }
        rows.push(row);
      }
    console.log('SPLIT_REGISTRATION_COUNTS', JSON.stringify(rows));
    expect(rows[2].owners).toEqual([241, 241]);
    expect(rows[2].dormant).toBe(237);
    expect(rows[2].sweeps).toBe(1429);
    // Four unique paths produce five events: the host is also a plain owner.
    expect(rows[3].owners).toEqual([5, 5]);
    expect(rows[3].dormant).toBe(0);
    expect(rows[3].sweeps).toBe(rows[1].sweeps);
  } finally {
    engineModes.setMode('gateSelection', mode);
    engineModes.setMode('gateWheel', wheel);
    vi.restoreAllMocks();
  }
});
