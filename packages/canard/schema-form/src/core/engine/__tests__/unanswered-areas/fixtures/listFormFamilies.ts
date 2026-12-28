import { resolve } from 'node:path';

import {
  readModelAnswers,
  readOpeningAnswers,
} from '../../fixtures/modelAnswers';
import type { Form } from './playForm';

const BOUNDARY_TABLE = resolve(
  __dirname,
  '../../../../../../tools/model-scenes/boundary-answers.jsonl',
);
/** The most forms of one family, and of all families of one origin. */
const FAMILY_LIMIT = 2;
const ORIGIN_LIMIT = 12;

/**
 * List the first forms of the families of both answer tables, without the answers. An origin is the generator or the
 * review the forms were written for, the first part of their names; a family shares the second part as well.
 * @returns The forms whose root is an object with properties. A form added to a family that has enough changes nothing.
 */
export function listFormFamilies(): Form[] {
  const counts = new Map<string, number>();
  /** Take one more of a group unless it has enough. */
  const count = (group: string) => (counts.get(group) ?? 0) + 1;
  return [...readOpeningAnswers(), ...readModelAnswers(BOUNDARY_TABLE)]
    .filter(({ name, schema }) => {
      if (schema.type !== 'object' || !schema.properties) return false;
      const [origin = '', second = ''] = String(name)
        .replace(/\d+/g, 'N')
        .split(/[/ ]/, 2);
      const family = [origin, second].join('/');
      if (count(family) > FAMILY_LIMIT || count(origin) > ORIGIN_LIMIT)
        return false;
      counts.set(family, count(family));
      counts.set(origin, count(origin));
      return true;
    })
    .map(({ reads: _reads, ...form }) => form);
}
