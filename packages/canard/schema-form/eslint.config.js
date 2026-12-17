
import path from 'path';
import { fileURLToPath } from 'url';

import { createESLintConfig } from '../../../eslint.config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** Keep bare call-site comparisons in the default ESM: esbuild 0.25 observations show that top-level constants in ESM files with imports are not inlined. Node/CJS outputs replace them at build time and read NODE_ENV once at load; later changes are not reflected, and hosts without define or process fail at load. Build verification checks output shape; separate experiments check folding (200C-01, decision 61). */
const ENVIRONMENT_TOKEN =
  "[object.object.name='process'][object.property.name='env'][property.name='NODE_ENV']";
const environmentTokenRules = [
  {
    selector: `:not(BinaryExpression) > MemberExpression${ENVIRONMENT_TOKEN}`,
    message:
      "Compare process.env.NODE_ENV to 'production' at the use site; no constant, destructuring, assignment or bare read (200C-01).",
  },
  {
    selector:
      "BinaryExpression[left.object.object.name='process'][left.object.property.name='env'][left.property.name='NODE_ENV']:not([operator='!=='][right.value='production']):not([operator='==='][right.value='production'])",
    message:
      "process.env.NODE_ENV is compared only with !== 'production' or === 'production' (200C-01).",
  },
  {
    selector: `BinaryExpression > MemberExpression.right${ENVIRONMENT_TOKEN}`,
    message:
      "Write the comparison as process.env.NODE_ENV !== 'production' with the token on the left (200C-01).",
  },
  {
    selector:
      "VariableDeclarator[id.type='ObjectPattern'][init.object.name='process'][init.property.name='env']",
    message:
      'Do not destructure process.env; compare process.env.NODE_ENV at the use site (200C-01).',
  },
  {
    selector:
      "MemberExpression[computed=true][object.object.name='process'][object.property.name='env']",
    message:
      'Read process.env.NODE_ENV with dot access so consumer bundlers can fold it; no computed access (200C-01).',
  },
];

/** Product defaults share one frozen value; identity sentinels keep private references. */
const emptyValueRules = [
  {
    selector:
      "CallExpression[callee.object.name='Object'][callee.property.name='freeze'][arguments.length=1] > :matches(ArrayExpression[elements.length=0], ObjectExpression[properties.length=0])",
    message:
      'Use EMPTY_ARRAY/EMPTY_OBJECT from @winglet/common-utils/constant for shared empty values; keep identity sentinels private.',
  },
];

export default [
  ...createESLintConfig(path.resolve(__dirname, './tsconfig.json')),
  {
    files: [
      'src/core/engine/structures/record/**/*.ts',
      'src/core/engine/processes/calculate/**/*.ts',
      'src/core/engine/foundations/utils/compute/**/*.ts',
      'src/core/engine/foundations/utils/paths/**/*.ts',
      'src/core/engine/foundations/utils/controls/**/*.ts',
      'src/core/engine/foundations/utils/parse/**/*.ts',
      'src/core/engine/foundations/utils/projection/**/*.ts',
      'src/core/engine/processes/dispatch/**',
      'src/core/engine/processes/validate/**',
      'src/core/surface/**/*.ts',
    ],
    ignores: ['**/__tests__/**'],
    rules: {
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'never' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: [
      'src/core/engine/processes/compile/**/*.ts',
      'src/core/engine/structures/blueprint/**/*.ts',
      'src/core/engine/foundations/constants/declarationEvidence.ts',
    ],
    ignores: ['**/__tests__/**'],
    rules: {
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'never' },
      ],
    },
  },
  {
    files: ['src/core/surface/runtime/FieldNode.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...environmentTokenRules,
        ...emptyValueRules,
        {
          selector: "PropertyDefinition[key.type='PrivateIdentifier']",
          message: 'ES # private fields are forbidden in FieldNode (NODE-010).',
        },
        {
          selector: "MethodDefinition[key.type='PrivateIdentifier']",
          message:
            'ES # private methods are forbidden in FieldNode (NODE-010).',
        },
        {
          selector: 'PropertyDefinition[value!=null]',
          message:
            'FieldNode fields are assigned only by the constructor (NODE-010).',
        },
        {
          selector:
            "MethodDefinition[kind='method'][value.body.body.length!=1]",
          message:
            'FieldNode methods contain one delegation statement (NODE-010).',
        },
        {
          selector:
            "MethodDefinition[kind='get'][value.body.body.length!=1], MethodDefinition[kind='set'][value.body.body.length!=1]",
          message:
            'FieldNode accessors contain one storage statement (NODE-010).',
        },
        {
          selector:
            "MethodDefinition[kind='constructor'] BlockStatement > :not(ExpressionStatement)",
          message:
            'FieldNode construction consists only of assignments (NODE-010).',
        },
        {
          selector:
            "MethodDefinition[kind='constructor'] BlockStatement > ExpressionStatement > :not(AssignmentExpression)",
          message:
            'FieldNode construction consists only of assignments (NODE-010).',
        },
        {
          selector:
            "MethodDefinition[kind='constructor'] BlockStatement > ExpressionStatement > AssignmentExpression[left.object.type!='ThisExpression']",
          message:
            'FieldNode construction assigns only its own fields (NODE-010).',
        },
        {
          selector:
            "MethodDefinition[kind='constructor'] :matches(NewExpression, ObjectExpression, ArrayExpression, ArrowFunctionExpression)",
          message:
            'FieldNode construction only assigns precomputed fields (NODE-010).',
        },
        {
          selector:
            'IfStatement, SwitchStatement, ForStatement, ForOfStatement, WhileStatement',
          message:
            'FieldNode branching belongs to its owner modules (NODE-010).',
        },
      ],
    },
  },
  {
    // Restates the base private-member entries because per-rule overrides replace, not merge.
    files: [
      'src/core/**/*.{ts,tsx}',
      'src/app/**/*.{ts,tsx}',
      'src/constants/**/*.{ts,tsx}',
      'src/types/**/*.{ts,tsx}',
      'src/errors/**/*.{ts,tsx}',
      'src/index.ts',
    ],
    ignores: ['src/core/surface/runtime/FieldNode.ts', '**/__tests__/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...environmentTokenRules,
        ...emptyValueRules,
        {
          selector: "PropertyDefinition[key.type='PrivateIdentifier']",
          message:
            "ES private fields (#) are not allowed. Use 'private __fieldName__' convention instead for ECMA 2022 compatibility.",
        },
        {
          selector: "MethodDefinition[key.type='PrivateIdentifier']",
          message:
            "ES private methods (#) are not allowed. Use 'private __methodName__()' convention instead for ECMA 2022 compatibility.",
        },
      ],
    },
  },
  {
    files: ['src/core/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/schema-form/app/plugin',
                '@/schema-form/app/plugin/**',
                '**/app/plugin',
                '**/app/plugin/**',
              ],
              message:
                'Core engine modules receive validators as inputs and must not import app/plugin (CONTROLS-075).',
            },
          ],
        },
      ],
    },
  },
  // Friend-zone boundary for internal node members.
  // `__member__` APIs on nodes are `public @internal` (stripped from public
  // d.ts via stripInternal) so the strategy/manager friend zone (src/core,
  // src/app, src/constants) can call them with full type checking. Everything else must use
  // the public node API — this rule restores, mechanically, the enforcement
  // that the `protected` modifier used to imply for those members.
  {
    files: [
      'src/components/**/*.{ts,tsx}',
      'src/providers/**/*.{ts,tsx}',
      'src/hooks/**/*.{ts,tsx}',
      'src/fieldInputs/**/*.{ts,tsx}',
      'src/helpers/**/*.{ts,tsx}',
    ],
    ignores: ['**/__tests__/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...environmentTokenRules,
        ...emptyValueRules,
        // Keep the base-config entries (per-rule overrides replace, not merge).
        {
          selector: "PropertyDefinition[key.type='PrivateIdentifier']",
          message:
            "ES private fields (#) are not allowed. Use 'private __fieldName__' convention instead for ECMA 2022 compatibility.",
        },
        {
          selector: "MethodDefinition[key.type='PrivateIdentifier']",
          message:
            "ES private methods (#) are not allowed. Use 'private __methodName__()' convention instead for ECMA 2022 compatibility.",
        },
        {
          selector:
            'MemberExpression[computed=false][property.name=/^__[a-zA-Z0-9]+__$/]',
          message:
            'Internal `__member__` access is restricted to the core friend zone (src/core, src/app, src/constants). Use the public node API instead.',
        },
        {
          selector:
            'MemberExpression[computed=true][property.value=/^__[a-zA-Z0-9]+__$/]',
          message:
            'Internal `__member__` access is restricted to the core friend zone (src/core, src/app, src/constants). Use the public node API instead.',
        },
      ],
    },
  },
  {
    files: ['src/**/__benchmarks__/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...environmentTokenRules,
        {
          selector: "PropertyDefinition[key.type='PrivateIdentifier']",
          message:
            "ES private fields (#) are not allowed. Use 'private __fieldName__' convention instead for ECMA 2022 compatibility.",
        },
        {
          selector: "MethodDefinition[key.type='PrivateIdentifier']",
          message:
            "ES private methods (#) are not allowed. Use 'private __methodName__()' convention instead for ECMA 2022 compatibility.",
        },
      ],
    },
  },
  {
    // Tests and benchmarks run under Vitest and tsx, never Vite HMR: the component and
    // value export mix that react-refresh flags is no fast-refresh hazard there.
    files: ['src/**/__tests__/**/*.tsx', 'src/**/__benchmarks__/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    files: ['src/__tests__/fixtures/nodeFromJSONSchema.ts'],
    rules: {
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'never' },
      ],
    },
  },
];
