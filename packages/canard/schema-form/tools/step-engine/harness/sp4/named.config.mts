// The package retains the group selector used by these explicit named cohorts.
import { fileURLToPath } from 'node:url';
import { packageRoot } from '../../paths.mjs';

const root = process.env.BR9_ENGINE_ROOT;
process.env.SCHEMA_FORM_TEST_GROUP = process.env.BR9_TEST_GROUP;
process.env.P6_LOG = process.env.BR9_ROUTE_LOG;
await import(packageRoot + '/vite.config.ts');
const { default: config } = await import(root + '/harness/vitest.' + process.env.BR9_ARM + '.config.mts');
config.cacheDir = fileURLToPath(new URL('../../out/vite-cache', import.meta.url));
config.test.env.P6_LOG = process.env.BR9_ROUTE_LOG;
if (process.env.BR9_WITNESS_TITLES === '1')
  config.test.chaiConfig = { ...config.test.chaiConfig, truncateThreshold: 0 };
export default config;
