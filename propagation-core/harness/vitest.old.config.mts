import { makeConfig } from './makeConfig.mts';
process.env.P1_ARM = 'old';
export default await makeConfig('core', 'old');
