import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { append } from '../append';
import { pointer } from '../pointer';
import { templateAtPath } from '../templateAtPath';
import type { Reading, Template, Write } from '../types';

/**
 * Translate a virtual target into ordered writes of its real members.
 * @param template - Compiled form containing the tuple definitions.
 * @param write - Proposed write including merge mode and reaction metadata.
 * @param readings - Current selection at mixed container addresses.
 * @returns Ordinary writes for each member, or the unchanged concrete write.
 * @throws SchemaFormError when the supplied tuple cannot address every member.
 */
export function expandVirtualWrite<T extends Write>(
  template: Template,
  write: T,
  readings?: ReadonlyMap<string, Reading>,
): T[] {
  const path = pointer('', write.path);
  const members = templateAtPath(template, path, readings)?.virtualMembers;
  if (!members) return [write];
  const { value } = write;
  if (
    value !== undefined &&
    (!Array.isArray(value) || value.length !== members.length)
  )
    throw new SchemaFormError(
      FormErrorCode.InvalidVirtualNodeValues,
      'Invalid virtual node values at ' + path,
      { path, expected: members.length, received: value },
    );
  const owner = path.slice(0, path.lastIndexOf('/'));
  return members.map((name, index) => ({
    ...write,
    path: append(owner, name),
    value: value?.[index],
  }));
}
