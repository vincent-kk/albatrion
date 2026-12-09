import Ajv from 'ajv';

import type { ConditionProvider } from './compileCondition';
import { isRecord } from './isRecord';

/**
 * Supply synchronous AJV predicates to the independent reference compiler.
 * @returns An isolated provider for one test or suite.
 */
export function ajvConditionProvider(): ConditionProvider {
  const ajv = new Ajv({ strict: false, validateSchema: false });
  return (condition) => {
    if (typeof condition !== 'boolean' && !isRecord(condition))
      return undefined;
    const validate = ajv.compile(condition);
    return (view) => validate(view) === true;
  };
}
