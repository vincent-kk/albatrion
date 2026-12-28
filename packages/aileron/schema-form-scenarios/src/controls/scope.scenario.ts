import type { FormScenario } from '../types';

/** The parent can hide both children without changing their local state. */
const children = {
  '/p/a': { isVisible: true, isPresent: true, isReadOnly: false },
  '/p/x': { isVisible: true, isPresent: true, isReadOnly: false },
};

/** CONTROLS-077 assigns the fragment's visibility and lock to its host. */
const fragmentScopeScenario = {
  name: 'controls.fragment-scope',
  schema: { type: 'object', properties: {
    hidden: { type: 'boolean' },
    p: { type: 'object', properties: { a: { type: 'string' } }, allOf: [{
      controls: { visible: '/hidden === false', readOnly: true },
      properties: { x: { type: 'string' } },
    }] },
  } },
  initialValue: { hidden: false, p: { a: 'O', x: 'I' } },
  steps: [
    { action: 'setValue', path: '/p/a', value: 'edited',
      expect: { states: {
        '/p': { isVisible: true, isPresent: true, isReadOnly: true },
        ...children,
      }, outputValue: { hidden: false, p: { a: 'edited', x: 'I' } } } },
    { action: 'setValue', path: '/hidden', value: true,
      expect: { states: {
        '/p': { isVisible: false, isPresent: false, isReadOnly: true },
        ...children,
      }, outputValue: { hidden: true, p: { a: 'edited', x: 'I' } } } },
  ],
} satisfies FormScenario;

/** The root's local state keys do not pass to child nodes. */
const rootLocalScenario = {
  name: 'controls.root-keys-do-not-inherit',
  schema: { type: 'object', readOnly: true,
    controls: { disabled: true, visible: false }, properties: {
      child: { type: 'string' },
    } },
  initialValue: { child: 'C' },
  steps: [{ action: 'setValue', path: '/child', value: 'edited',
    expect: { states: {
      '': { isReadOnly: true, isDisabled: true, isVisible: false, isPresent: false },
      '/child': { isReadOnly: false, isDisabled: false, isVisible: true, isPresent: true },
    }, outputValue: { child: 'edited' } } }],
} satisfies FormScenario;

/** The later property declaration supplies the selected default. */
const childrenValueLayerScenario = {
  name: 'controls.fields-value-layer',
  schema: { type: 'object', controls: { fields: [
    { targets: ['field'], controls: { default: 'item' } },
  ] }, properties: { field: { type: 'string', default: 'ordinary' } } },
  initialValue: {},
  steps: [{ action: 'reset', expect: { values: { '/field': 'ordinary' },
    outputValue: { field: 'ordinary' } } }],
} satisfies FormScenario;

export const scopeScenarios: readonly FormScenario[] = [
  fragmentScopeScenario, rootLocalScenario, childrenValueLayerScenario,
];
