import { makeConfig } from './makeConfig.mts';
process.env.P1_ARM = 'new';
export default await makeConfig('core', 'new');
