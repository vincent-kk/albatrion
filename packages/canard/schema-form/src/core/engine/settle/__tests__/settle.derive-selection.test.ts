import { describe, expect, it, vi } from 'vitest';

import type { BlueprintSchema } from '@/schema-form/core/engine/blueprint';
import { FieldNodeState } from '@/schema-form/core/engine/types/state';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount';
import { writeFieldNode } from '../utils/write/writeFieldNode';

// filid:contract settle-derive-selection
describe('active derive declarations', () => {
  it('FRAGMENT-050 a nested if attaches derived to a shared node immediately', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        H: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean' },
            s: { type: 'string' },
            x: { type: 'string' },
          },
          if: {
            properties: { enabled: { const: true } },
            required: ['enabled'],
          },
          then: {
            controls: { derived: './s' },
            properties: {
              x: { type: 'string' },
            },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { H: { enabled: false, s: 'S1', x: 'own' } },
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.H?.__childrenByName__?.x?.source).toBe(
      'own',
    );
    writeFieldNode(
      root.__childrenByName__!.H.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.H?.__childrenByName__?.x?.source).toBe(
      'S1',
    );
  });

  it('FRAGMENT-050 shared node baseline only for resetInteraction', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        H: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean' },
            x: { type: 'string' },
          },
          if: {
            properties: { enabled: { const: true } },
            required: ['enabled'],
          },
          then: {
            controls: { resetInteraction: 'true' },
            properties: { x: { type: 'string' } },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { H: { enabled: false, x: 'own' } },
      WriteOption.Overwrite,
    );
    const target = root.__childrenByName__!.H.__childrenByName__!.x;
    target.__state__ = {
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    };
    writeFieldNode(
      root.__childrenByName__!.H.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(target.__state__[FieldNodeState.Edited]).toBe(true);
    expect(target.__state__[FieldNodeState.Touched]).toBe(true);
  });

  it('FRAGMENT-050 a deeply nested if attaches derived to a shared node immediately', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        G: {
          type: 'object',
          properties: {
            H: {
              type: 'object',
              properties: {
                enabled: { type: 'boolean' },
                s: { type: 'string' },
                x: { type: 'string' },
              },
              if: {
                properties: { enabled: { const: true } },
                required: ['enabled'],
              },
              then: {
                controls: { derived: './s' },
                properties: {
                  x: { type: 'string' },
                },
              },
            },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { G: { H: { enabled: false, s: 'S1', x: 'own' } } },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.G.__childrenByName__!.H.__childrenByName__!
        .enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.G?.__childrenByName__?.H?.__childrenByName__?.x
        ?.source,
    ).toBe('S1');
  });

  it('SETTLE-003 non-root effective schema and selection match a fresh load on both flips', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        H: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean' },
            s: { type: 'string' },
            x: { type: 'string' },
          },
          if: {
            properties: { enabled: { const: true } },
            required: ['enabled'],
          },
          then: {
            controls: { derived: './s' },
            properties: {
              x: { type: 'string', minLength: 3 },
              extra: { type: 'string' },
            },
          },
        },
      },
    };
    const { root } = createTestTree(schema);
    loadFieldNodeAtMount(
      root,
      { H: { enabled: false, s: 'S1', x: 'own' } },
      WriteOption.Overwrite,
    );
    const selectedKey = JSON.stringify(['/H', 'object']);
    for (const enabled of [true, false]) {
      writeFieldNode(
        root.__childrenByName__!.H.__childrenByName__!.enabled,
        enabled,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      const { root: fresh } = createTestTree(schema);
      loadFieldNodeAtMount(fresh, root.__outputValue__, WriteOption.Overwrite);
      expect(root.__childrenByName__?.H?.__schema__).toEqual(
        fresh.__childrenByName__?.H?.__schema__,
      );
      expect(root.runtime.committedDeclarationIds?.get(selectedKey)).toEqual(
        fresh.runtime.committedDeclarationIds?.get(selectedKey),
      );
      expect(
        Object.keys(root.__childrenByName__!.H.__childrenByName__!),
      ).toEqual(Object.keys(fresh.__childrenByName__!.H.__childrenByName__!));
    }
  });

  it('CONTROLS-077 nested fragment derived follows outer dependency after mount', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        t: { type: 'string' },
        H: {
          type: 'object',
          allOf: [
            {
              controls: { derived: '../t' },
              properties: { x: { type: 'string' } },
            },
          ],
        },
      },
    });
    loadFieldNodeAtMount(root, { t: 'T1' }, WriteOption.Overwrite);
    expect(root.__childrenByName__?.H?.__childrenByName__?.x?.source).toBe(
      'T1',
    );
    writeFieldNode(
      root.__childrenByName__!.t,
      'T2',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.H?.__childrenByName__?.x?.source).toBe(
      'T2',
    );
    writeFieldNode(
      root.__childrenByName__!.t,
      'T3',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.H?.__childrenByName__?.x?.source).toBe(
      'T3',
    );
  });

  it('CONTROLS-077 fragment unsetValue consumes a false-to-true dependency edge', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        c: { type: 'boolean' },
        H: {
          type: 'object',
          allOf: [
            {
              controls: { unsetValue: '../c' },
              properties: { x: { type: 'string' } },
            },
          ],
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { c: false, H: { x: 'v' } },
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.H?.__childrenByName__?.x?.source).toBe('v');
    writeFieldNode(
      root.__childrenByName__!.c,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.H?.__childrenByName__?.x?.source,
    ).toBeUndefined();
  });

  it('SETTLE-049 inactive ancestor fragment does not derive on a nested write', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        H: {
          type: 'object',
          properties: {
            P: {
              type: 'object',
              properties: {
                q: { type: 'string' },
                r: { type: 'string' },
              },
            },
          },
          allOf: [
            {
              controls: { active: '../flag' },
              properties: {
                P: { type: 'object', controls: { derived: '@.derive()' } },
              },
            },
          ],
        },
      },
    });
    const derive = vi.fn(() => ({ q: 'DQ', r: 'DR' }));
    root.runtime.context = { derive };
    loadFieldNodeAtMount(
      root,
      { flag: false, H: { P: { q: 'q0', r: 'r0' } } },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.H.__childrenByName__!.P.__childrenByName__!.q,
      'user',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.H?.__childrenByName__?.P?.__childrenByName__?.q
        ?.source,
    ).toBe('user');
    expect(
      root.__childrenByName__?.H?.__childrenByName__?.P?.__childrenByName__?.r
        ?.source,
    ).toBe('r0');
    expect(derive).not.toHaveBeenCalled();
  });

  it('SETTLE-049 inactive fragment does not reset interaction on a nested write', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        H: {
          type: 'object',
          properties: {
            P: { type: 'object', properties: { q: { type: 'string' } } },
          },
          allOf: [
            {
              controls: { active: '../flag' },
              properties: {
                P: { type: 'object', controls: { resetInteraction: 'true' } },
              },
            },
          ],
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { flag: false, H: { P: { q: 'q0' } } },
      WriteOption.Overwrite,
    );
    const target = root.__childrenByName__!.H.__childrenByName__!.P;
    target.__state__ = {
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    };
    writeFieldNode(
      target.__childrenByName__!.q,
      'user',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(target.__childrenByName__?.q?.source).toBe('user');
    expect(target.__state__[FieldNodeState.Edited]).toBe(true);
    expect(target.__state__[FieldNodeState.Touched]).toBe(true);
  });

  it('FRAGMENT-050 an attached formula replaces the manual value and its last value survives detachment', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        source: { type: 'string' },
        target: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: {
            target: { type: 'string', controls: { derived: '../source' } },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { flag: false, source: 'A', target: 'manual' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!['source'],
      'B',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('manual');
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('B');
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!['source'],
      'C',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('B');
  });

  it('FRAGMENT-050 allOf derived reacts when attached and when its source changes', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        source: { type: 'string' },
        target: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: {
            target: { type: 'string', controls: { derived: '../source' } },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { flag: false, source: 'A', target: 'manual' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('A');
    writeFieldNode(
      root.__childrenByName__!['source'],
      'B',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('B');
  });

  it('FRAGMENT-050 newly entered node fires for allOf derived', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        source: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: {
            target: { type: 'string', controls: { derived: '../source' } },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { flag: false, source: 'A', target: 'manual' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('A');
  });

  it('FRAGMENT-050 then derived reacts when attached and when its source changes', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        s: { type: 'string' },
        x: { type: 'string' },
      },
      if: { properties: { enabled: { const: true } }, required: ['enabled'] },
      then: {
        controls: { derived: './s' },
        properties: {
          x: { type: 'string' },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { enabled: false, s: 'S1', x: 'own' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBe('S1');
    writeFieldNode(
      root.__childrenByName__!.s,
      'S2',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBe('S2');
  });

  it('FRAGMENT-050 newly entered node fires for then derived', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        s: { type: 'string' },
      },
      if: { properties: { enabled: { const: true } }, required: ['enabled'] },
      then: {
        controls: { derived: './s' },
        properties: {
          x: { type: 'string' },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { enabled: false, s: 'S1', x: 'own' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBe('S1');
  });

  it('FRAGMENT-050 shared node baseline only for unsetValue, then false-to-true fires', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        clear: { type: 'boolean' },
        target: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: {
            target: { type: 'string', controls: { unsetValue: '../clear' } },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { flag: false, clear: true, target: 'held' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('held');
    writeFieldNode(
      root.__childrenByName__!.clear,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('held');
    writeFieldNode(
      root.__childrenByName__!.clear,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBeUndefined();
  });

  it('FRAGMENT-050 injectTo reacts on attachment to shared and newly entered sources', () => {
    const injectTo = vi.fn((value: unknown) => ({
      '../output': `from-${value}`,
    }));
    const shared = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        source: { type: 'string' },
        output: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: {
            source: { type: 'string', controls: { injectTo } },
          },
        },
      ],
    }).root;
    loadFieldNodeAtMount(
      shared,
      { flag: false, source: 'A', output: 'manual' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      shared.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(shared.__childrenByName__?.output?.source).toBe('from-A');
    expect(injectTo).toHaveBeenCalledExactlyOnceWith('A', expect.any(Object));
    writeFieldNode(
      shared.__childrenByName__!['source'],
      'B',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(injectTo).toHaveBeenCalledWith('B', expect.any(Object));
    expect(shared.__childrenByName__?.output?.source).toBe('from-B');

    injectTo.mockClear();
    const entered = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        output: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: {
            source: { type: 'string', controls: { injectTo } },
          },
        },
      ],
    }).root;
    loadFieldNodeAtMount(
      entered,
      { flag: false, source: 'A' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      entered.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(entered.__childrenByName__?.['source']?.source).toBe('A');
    expect(injectTo).toHaveBeenCalledWith('A', expect.any(Object));
    expect(entered.__childrenByName__?.output?.source).toBe('from-A');
  });
});

describe('newly selected declaration baselines', () => {
  it('FRAGMENT-050 switching branches applies the newly selected formula', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        s: { type: 'string' },
        t: { type: 'string' },
        x: { type: 'string' },
      },
      if: { properties: { enabled: { const: true } }, required: ['enabled'] },
      then: {
        properties: {
          x: { type: 'string', controls: { derived: '../s' } },
        },
      },
      else: {
        properties: {
          x: { type: 'string', controls: { derived: '../t' } },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { enabled: false, s: 'S1', t: 'T1', x: '' },
      WriteOption.Overwrite,
    );
    const key = JSON.stringify(['/x', 'string']);
    const before = root.runtime.committedDeclarationIds?.get(key);
    writeFieldNode(
      root.__childrenByName__!.x,
      'm',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const after = root.runtime.committedDeclarationIds?.get(key);
    expect(after?.length).toBe(before?.length);
    expect(after).not.toEqual(before);
    expect(root.__childrenByName__?.x?.source).toBe('S1');
    writeFieldNode(
      root.__childrenByName__!.s,
      'S2',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBe('S2');
  });

  it('FRAGMENT-050 root if/then derived reacts on attachment and source changes', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        s: { type: 'string' },
        x: { type: 'string' },
      },
      if: { properties: { enabled: { const: true } }, required: ['enabled'] },
      then: {
        properties: {
          x: { type: 'string', controls: { derived: '../s' } },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { enabled: false, s: 'S1', x: 'own' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBe('S1');
    writeFieldNode(
      root.__childrenByName__!.s,
      'S2',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBe('S2');
    writeFieldNode(
      root.__childrenByName__!.s,
      'S3',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBe('S3');
  });

  it('FRAGMENT-050 nested if/then derived reacts on attachment and source changes', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        H: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean' },
            s: { type: 'string' },
            x: { type: 'string' },
          },
          if: {
            properties: { enabled: { const: true } },
            required: ['enabled'],
          },
          then: {
            properties: {
              x: { type: 'string', controls: { derived: '../s' } },
            },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { H: { enabled: false, s: 'S1', x: 'own' } },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.H.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.H?.__childrenByName__?.x?.source).toBe(
      'S1',
    );
    writeFieldNode(
      root.__childrenByName__!.H.__childrenByName__!.s,
      'S2',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.H?.__childrenByName__?.x?.source).toBe(
      'S2',
    );
  });

  it('FRAGMENT-050 allOf if/then derived reacts on attachment and source changes', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        s: { type: 'string' },
        x: { type: 'string' },
      },
      allOf: [
        {
          if: {
            properties: { enabled: { const: true } },
            required: ['enabled'],
          },
          then: {
            properties: {
              x: { type: 'string', controls: { derived: '../s' } },
            },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { enabled: false, s: 'S1', x: 'own' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBe('S1');
    writeFieldNode(
      root.__childrenByName__!.s,
      'S2',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBe('S2');
  });

  it('FRAGMENT-050 discriminator shared derived fires after switching branch', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        discriminator: 'kind',
      },
      properties: {
        kind: { type: 'string' },
        s: { type: 'string' },
        x: { type: 'string' },
      },
      oneOf: [
        {
          properties: {
            kind: { type: 'string', const: 'a' },
            x: { type: 'string', controls: { derived: '../s' } },
          },
        },
        { properties: { kind: { type: 'string', const: 'b' } } },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { kind: 'b', s: 'S1', x: 'own' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.kind,
      'a',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBe('S1');
    writeFieldNode(
      root.__childrenByName__!.s,
      'S2',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBe('S2');
  });

  it('FRAGMENT-050 if/then shared unsetValue fires on its next false-to-true edge', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        c: { type: 'boolean' },
        x: { type: 'string' },
      },
      if: { properties: { enabled: { const: true } }, required: ['enabled'] },
      then: {
        properties: {
          x: { type: 'string', controls: { unsetValue: '../c' } },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { enabled: false, c: false, x: 'keep' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBe('keep');
    writeFieldNode(
      root.__childrenByName__!.c,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.x?.source).toBeUndefined();
  });

  it('FRAGMENT-050 if/then shared resetInteraction fires on its next edge', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        c: { type: 'boolean' },
        x: { type: 'string' },
      },
      if: { properties: { enabled: { const: true } }, required: ['enabled'] },
      then: {
        properties: {
          x: { type: 'string', controls: { resetInteraction: '../c' } },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { enabled: false, c: false, x: 'keep' },
      WriteOption.Overwrite,
    );
    const target = root.__childrenByName__!.x;
    target.__state__ = {
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    };
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(target.__state__[FieldNodeState.Edited]).toBe(true);
    writeFieldNode(
      root.__childrenByName__!.c,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(target.__state__[FieldNodeState.Edited]).toBe(false);
    expect(target.__state__[FieldNodeState.Touched]).toBe(false);
  });

  it('FRAGMENT-050 if/then injectTo reacts on attachment and source changes', () => {
    const injectTo = vi.fn((value: unknown) => ({ '../out': `from-${value}` }));
    const { root } = createTestTree({
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        src: { type: 'string' },
        out: { type: 'string' },
      },
      if: { properties: { enabled: { const: true } }, required: ['enabled'] },
      then: {
        properties: {
          src: { type: 'string', controls: { injectTo } },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { enabled: false, src: 'A', out: 'manual' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.out?.source).toBe('from-A');
    expect(injectTo).toHaveBeenCalledExactlyOnceWith('A', expect.any(Object));
    writeFieldNode(
      root.__childrenByName__!.src,
      'B',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(injectTo).toHaveBeenCalledWith('B', expect.any(Object));
    expect(root.__childrenByName__?.out?.source).toBe('from-B');
  });
});
