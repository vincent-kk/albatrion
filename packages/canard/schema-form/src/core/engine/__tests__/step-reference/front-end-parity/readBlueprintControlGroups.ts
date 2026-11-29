import type { PropertyDeclaration } from '../../../blueprint/types/node';
import { append } from '../append';
import { isRecord } from '../isRecord';
import type { Schema } from '../types';

/** One child-directed group reconstructed from blueprint schema data. */
export interface BlueprintControlGroup {
  /** Authored owner providing order and inherited gates. */
  owner: PropertyDeclaration;
  /** Direct child receiving the group's settings. */
  targetName: string;
  /** Authored location of the controls. */
  source: string;
  /** Authored settings, including an optional local active condition. */
  controls: Schema;
}

/**
 * Enumerate groups from a declaration in authored collection order.
 * @param owner - Blueprint declaration whose schema owns the group.
 * @returns Groups at their explicit direct-child addresses.
 */
export function readBlueprintControlGroups(
  owner: PropertyDeclaration,
): BlueprintControlGroup[] {
  const { schema, schemaPath, scope } = owner;
  if (!isRecord(schema) || !isRecord(schema.controls)) return [];
  const source = append(schemaPath, 'controls');
  if (scope === 'fragment') {
    const { active, ...controls } = schema.controls;
    return Object.keys(controls).length && isRecord(schema.properties)
      ? Object.keys(schema.properties).map((targetName) => ({
          owner,
          targetName,
          source,
          controls,
        }))
      : [];
  }

  const fields = schema.controls.fields;
  if (!Array.isArray(fields)) return [];
  const groups: BlueprintControlGroup[] = [];
  for (const [index, entry] of fields.entries()) {
    if (!isRecord(entry) || !Array.isArray(entry.targets)) continue;
    const controls = isRecord(entry.controls) ? entry.controls : {};
    for (const targetName of entry.targets) {
      if (typeof targetName !== 'string') continue;
      groups.push({
        owner,
        targetName,
        source: append(
          append(append(source, 'fields'), String(index)),
          'controls',
        ),
        controls,
      });
    }
  }
  return groups;
}
