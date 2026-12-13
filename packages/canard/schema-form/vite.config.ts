import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'path';
import { defineConfig } from 'vitest/config';

import { verificationSiteProbe } from './src/core/engine/__tests__/site-probe/verificationSiteProbe';
import { solveTwinGraph } from './src/core/engine/__tests__/solve-twin/solveTwinGraph';
import { bundleTests, renderTests } from './vitest.projectFiles';
import { selectTestGroup } from './vitest.testGroups';

const __dirname = dirname(fileURLToPath(import.meta.url));

const resolvePackage = createRequire(import.meta.url).resolve;

/**
 * Set up in the unit and render projects when SCHEMA_FORM_FIELD_COUNT_LOG names a file: records the
 * largest field count of each test file and test (see the file's head).
 */
const FIELD_COUNT_SETUP =
  'src/core/engine/__tests__/field-count/installFieldCount.ts';

/** The test group the package.json test:<group> scripts select; unset runs every group. */
const TEST_GROUP = process.env.SCHEMA_FORM_TEST_GROUP;

const react18Aliases = [
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
  'react-dom/client',
  'react-dom/server',
  'react-dom/test-utils',
  'react',
  'react-dom',
].map((name) => ({
  find: new RegExp(`^${name.replace('.', '\\.')}$`),
  replacement:
    name === 'react-dom/server'
      ? 'react-dom18/server.browser'
      : name
          .replace(/^react-dom/, 'react-dom18')
          .replace(/^react\//, 'react18/')
          .replace(/^react$/, 'react18'),
}));

export default defineConfig({
  resolve: {
    alias: {
      '@/schema-form': resolve(__dirname, './src'),
    },
  },
  test: {
    globals: true,
    projects: [
      {
        extends: true,
        // SCHEMA_FORM_SOLVE_TWIN=observe compares every Solve with the same Solve computed with
        // nothing kept; see src/core/engine/__tests__/solve-twin/installSolveTwin.ts.
        // SCHEMA_FORM_SITE_PROBE=count counts and forces the reuse decisions listed in
        // src/core/engine/__tests__/site-probe/verificationSites.ts.
        ...((process.env.SCHEMA_FORM_SOLVE_TWIN ||
          process.env.SCHEMA_FORM_SITE_PROBE) && {
          plugins: [
            ...(process.env.SCHEMA_FORM_SOLVE_TWIN
              ? [solveTwinGraph(resolve(__dirname, 'src'))]
              : []),
            ...(process.env.SCHEMA_FORM_SITE_PROBE
              ? [verificationSiteProbe(resolve(__dirname, 'src'))]
              : []),
          ],
        }),
        test: {
          name: 'unit',
          environment: 'node',
          ...selectTestGroup(TEST_GROUP, {
            include: [
              'src/**/*.{spec,test}.ts',
              'stories/components/panels/utils/__tests__/*.test.ts',
            ],
            exclude: [...renderTests, ...bundleTests],
          }),
          ...((process.env.SCHEMA_FORM_SOLVE_TWIN ||
            process.env.SCHEMA_FORM_SITE_PROBE ||
            process.env.SCHEMA_FORM_FIELD_COUNT_LOG) && {
            setupFiles: [
              ...(process.env.SCHEMA_FORM_SITE_PROBE
                ? ['src/core/engine/__tests__/site-probe/installSiteProbe.ts']
                : []),
              ...(process.env.SCHEMA_FORM_SOLVE_TWIN
                ? ['src/core/engine/__tests__/solve-twin/installSolveTwin.ts']
                : []),
              ...(process.env.SCHEMA_FORM_FIELD_COUNT_LOG
                ? [FIELD_COUNT_SETUP]
                : []),
            ],
          }),
        },
      },
      {
        extends: true,
        test: {
          name: 'render',
          environment: 'jsdom',
          ...selectTestGroup(TEST_GROUP, { include: renderTests }),
          provide: { reactMajor: '19' },
          ...(process.env.SCHEMA_FORM_FIELD_COUNT_LOG && {
            setupFiles: [FIELD_COUNT_SETUP],
          }),
        },
      },
      {
        extends: true,
        resolve: {
          alias: react18Aliases,
          dedupe: ['react', 'react-dom'],
        },
        optimizeDeps: {
          esbuildOptions: {
            plugins: [
              {
                name: 'react18-commonjs-aliases',
                setup(build) {
                  build.onResolve(
                    { filter: /^react(?:-dom)?(?:\/.*)?$/ },
                    ({ path }) => ({
                      path: resolvePackage(
                        path
                          .replace(/^react-dom/, 'react-dom18')
                          .replace(/^react\//, 'react18/')
                          .replace(/^react$/, 'react18'),
                      ),
                    }),
                  );
                },
              },
            ],
          },
        },
        test: {
          name: 'react18',
          environment: 'jsdom',
          ...selectTestGroup(TEST_GROUP, { include: renderTests }),
          provide: { reactMajor: '18' },
          server: {
            deps: {
              inline: [
                /react18/,
                /react-dom18/,
                /@testing-library\/(react|dom|user-event)/,
                // Native imports of optimized chunks drop the ?v= query and load a second React.
                /\/node_modules\/\.vite\/vitest\//,
              ],
            },
          },
          // Bundle CommonJS requires through the aliases, including testing-library's React imports.
          deps: {
            optimizer: {
              client: {
                enabled: true,
                include: [
                  'react18',
                  'react-dom18',
                  'react-dom18/client',
                  'react-dom18/server.browser',
                  'react-dom18/test-utils',
                  '@testing-library/react',
                  '@testing-library/dom',
                  '@testing-library/user-event',
                  '@canard/schema-form-antd5-plugin > antd',
                ],
              },
            },
          },
        },
      },
      {
        extends: true,
        esbuild: { jsxDev: false },
        test: {
          name: 'production',
          environment: 'jsdom',
          ...selectTestGroup(TEST_GROUP, {
            include: [
              'src/core/engine/blueprint/**/__tests__/*.owned-inline*.test.{ts,tsx}',
              ...bundleTests,
            ],
          }),
          provide: { reactMajor: '19' },
        },
      },
      // Stories are behavior tests: a named group leaves the storybook project out.
      ...(TEST_GROUP && TEST_GROUP !== 'behavior'
        ? []
        : [
            {
              extends: true,
              plugins: [
                storybookTest({ configDir: resolve(__dirname, '.storybook') }),
              ],
              test: {
                name: 'storybook',
                browser: {
                  enabled: true,
                  headless: true,
                  provider: playwright(),
                  instances: [{ browser: 'chromium' }],
                },
                setupFiles: ['.storybook/vitest.setup.ts'],
              },
            },
          ]),
    ],
    coverage: {
      reporter: ['text', 'json', 'html'],
    },
  },
});
