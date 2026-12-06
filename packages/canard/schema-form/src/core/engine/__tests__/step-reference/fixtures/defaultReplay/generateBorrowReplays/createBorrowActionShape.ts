import type { BorrowChoice, BorrowFeature, BorrowPart } from './composition';

/**
 * Add an optional control, validator, layout or virtual grouping at a fresh record address.
 * @param feature - Supported mechanism chosen for this record
 * @param path - Live record address of the feature
 * @param pick - Replay-local bounded sampler
 * @returns An authored subtree and valid operations on its live fields
 */
export function createBorrowActionShape(feature: BorrowFeature, path: string, pick: BorrowChoice): BorrowPart {
  const amount = 1 + pick(31);
  switch (feature) {
    case 'inactive and invisible fields':
    case 'onInactive': {
      // MODEL Derivation: visible preserves liveness; surface.onInactive.test.ts registers a resolver on a live node.
      const listener = feature === 'onInactive';
      return {
        schema: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean' },
            shown: { type: 'number', controls: { visible: '@.show' } },
            parked: { type: 'number', controls: { active: '../enabled' } },
          },
        },
        value: { enabled: true, parked: amount, shown: -amount },
        features: listener ? [feature, 'inactive and invisible fields'] : [feature],
        actions: [() => [
          { kind: 'write', path: path + '/enabled', value: true },
          ...(listener ? [{ kind: 'onInactive' as const, path: path + '/parked', value: -1 - pick(31) }] : []),
          { kind: 'write', path: path + '/enabled', value: false },
        ]],
      };
    }
    case 'validator':
      // reachedViewReplays.guardExit supplies a compileGuard-backed if/then fragment.
      return {
        schema: {
          type: 'object', properties: { valid: { type: 'boolean' } },
          if: { properties: { valid: { const: true } } },
          then: { properties: { checked: { type: 'number', default: amount } } },
        },
        value: { valid: true }, features: [feature],
        actions: [() => [{ kind: 'write', path: path + '/valid', value: pick(2) === 0 }]],
      };
    case 'split layout':
      // borrowedContentReplayScenes covers an object/array box with split storage.
      return {
        schema: { type: ['object', 'array'], properties: { n: { type: 'number' } }, items: { type: 'number' } },
        value: pick(2) ? [amount] : { n: amount }, features: [feature],
        actions: [() => [{ kind: 'write', path, value: pick(2) ? [amount, pick(9)] : { n: -amount } }]],
      };
    case 'virtual group':
      // MODEL Virtual groups exposes a source-less tuple over authored sibling members.
      return {
        schema: {
          type: 'object', properties: { a: { type: 'number' }, b: { type: 'string' } },
          options: { virtual: { group: { fields: pick(2) ? ['a', 'b'] : ['b', 'a'] } } },
        },
        value: { a: amount, b: 'member' }, features: [feature],
        actions: [() => [{ kind: 'write', path: path + '/a', value: -1 - pick(31) }]],
      };
    case 'injections':
      // MODEL Reactions: a change at an attached source may write a sibling.
      return {
        schema: {
          type: 'object', properties: {
            source: { type: 'number', controls: { injectTo: (value: unknown) => ({ '../target': String(value) }) } },
            target: { type: 'string' },
          },
        },
        value: { source: amount }, features: [feature],
        actions: [() => [{ kind: 'write', path: path + '/source', value: -1 - pick(31) }]],
      };
    default: {
      // MODEL Derivation resolves a field's formula reads relative to that field.
      const subjects = Array.from({ length: 2 + pick(3) }, (_, index) => 'n' + index);
      const source = subjects[pick(subjects.length)];
      const properties: Record<string, BorrowPart['schema']> = Object.fromEntries(subjects.map((name) => [name, { type: 'number' }]));
      return {
        schema: {
          type: 'object', properties: {
            ...properties,
            result: { type: 'number', controls: { derived: `((n) => n + ${amount})(../${source})` } },
          },
        },
        value: Object.fromEntries(subjects.map((name) => [name, pick(31)])),
        features: ['sibling formulas'],
        actions: [() => [{ kind: 'write', path: path + '/' + source, value: -1 - pick(31) }]],
      };
    }
  }
}
