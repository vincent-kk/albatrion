import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';

import { createRandom } from '@/schema-form/core/engine/__tests__/fixtures/createRandom';

import { collectUnionHosts } from './collectUnionHosts';

/** Definition names equal to keywords whose last location step can place one child schema. */
export const KEYWORD_DEFINITION_NAMES = [
  'properties',
  'patternProperties',
  'items',
  'additionalProperties',
  'dependencies',
];

/** Share of seeds that receive the definition. */
const SHARE = 0.15;

/** Offset of this addition's random stream from the generator's, so the generator's own draws stay as they are. */
const STREAM_OFFSET = 0x3c6ef372;

/**
 * Add, for some seeds, a root definition named like a child keyword that holds `false` or a
 * leaf schema, and reference it from one string member of a discriminated union host and from
 * one branch of that host. A validator plugin that reads the definition name as a keyword moves
 * the member's issue to the host, where only the branch applies the definition.
 * @param seed - The generator's seed; it decides whether and where the definition is added.
 * @param schema - Fresh generated schema; changed in place.
 * @param defsKey - Root keyword holding the generated definitions, `$defs` or `definitions`.
 */
export const addKeywordNamedDefinition = (
  seed: number,
  schema: Dictionary<unknown>,
  defsKey: string,
): void => {
  const random = createRandom(seed + STREAM_OFFSET);
  if (random.next() >= SHARE) return;
  const hosts = collectUnionHosts(schema).filter(
    (host) =>
      isPlainObject(host.properties) &&
      Object.keys(host.properties).some(isStringMember(host.properties)),
  );
  if (!hosts.length) return;
  const host = random.pick(hosts);
  const properties = host.properties;
  const branches = host.oneOf ?? host.anyOf;
  if (!isPlainObject(properties) || !isArray(branches)) return;
  const name = random.pick(KEYWORD_DEFINITION_NAMES);
  const reference = { $ref: `#/${defsKey}/${name}` };
  const member = random.pick(
    Object.keys(properties).filter(isStringMember(properties)),
  );
  properties[member] = { type: 'string', allOf: [reference] };
  const branch = random.pick(branches);
  if (isPlainObject(branch))
    branch.allOf = [...(isArray(branch.allOf) ? branch.allOf : []), reference];
  const defs = isPlainObject(schema[defsKey]) ? schema[defsKey] : {};
  defs[name] = random.next() < 0.5 ? false : { minLength: 3 };
  schema[defsKey] = defs;
};

/**
 * Make a test of whether a host property is a plain string member other than `kind`.
 * @param properties - The host's `properties`.
 * @returns A predicate over property names.
 */
const isStringMember =
  (properties: Dictionary<unknown>) =>
  (name: string): boolean => {
    const value = properties[name];
    return (
      name !== 'kind' &&
      isPlainObject(value) &&
      value.type === 'string' &&
      Object.keys(value).length === 1
    );
  };
