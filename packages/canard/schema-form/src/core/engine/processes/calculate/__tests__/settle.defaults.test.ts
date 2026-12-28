import { describe, expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';

describe('settled default sources', () => {
  // CONTROLS-077: a fragment controls its host. A child rule belongs on the child.
  it('CONTROLS-077 a fragment default belongs to its host alone', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        outside: { type: 'string' },
      },
      allOf: [
        {
          controls: { default: 'fragment' },
          properties: {
            inside: { type: 'string' },
          },
        },
      ],
    });
    loadFieldNodeAtMount(root, {});
    expect(root.__schema__.schema).toHaveProperty('controls.default', 'fragment');
    expect(root.__childrenByName__?.inside?.source).toBeUndefined();
    expect(root.__childrenByName__?.outside?.source).toBeUndefined();
  });

  it('CONTROLS-073 takes the last selected default in declaration order', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [
          { targets: ['own', 'item'], controls: { default: 'item-first' } },
          { targets: ['own', 'item'], controls: { default: 'item-last' } },
        ],
      },
      allOf: [
        {
          controls: { default: 'fragment' },
          properties: {
            own: {
              type: 'string',
              default: 'standard',
              controls: { default: 'own' },
            },
            item: { type: 'string', default: 'standard' },
            fragment: { type: 'string', default: 'standard' },
          },
        },
      ],
      properties: { standard: { type: 'string', default: 'standard' } },
    });
    loadFieldNodeAtMount(root, {});
    expect(root.__childrenByName__?.own?.source).toBe('own');
    expect(root.__childrenByName__?.item?.source).toBe('standard');
    expect(root.__childrenByName__?.fragment?.source).toBe('standard');
    expect(root.__childrenByName__?.standard?.source).toBe('standard');
  });

  it('CONTROLS-077 later fragment default wins within its layer', () => {
    const { root } = createTestTree({
      type: 'object',
      allOf: [
        {
          controls: { default: 'first' },
          properties: {
            field: { type: 'string' },
          },
        },
        {
          controls: { default: 'later' },
          properties: {
            field: { type: 'string' },
          },
        },
      ],
    });
    loadFieldNodeAtMount(root, {});
    expect(root.__schema__.schema).toHaveProperty('controls.default', 'later');
    expect(root.__childrenByName__?.field?.source).toBeUndefined();
  });
});
