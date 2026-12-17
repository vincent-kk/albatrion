import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';

import { appendSegment, JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import {
  NODE_STRATEGY_BRANCH,
} from '@/schema-form/constants/fieldNodeStrategies';
import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import {
  NODE_PROPERTY_STRATEGY_CAPABILITY,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/nodeProperties';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';

import { FormErrorCode } from '../../../../../../../errors';
import type {
  AnalysisContext,
  MutableNode,
  SchemaInput,
} from '../../../types/analysis';
import type {
  BlueprintChildEntry,
  PropertyDeclaration,
} from '../../../../../structures/blueprint';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { createChildEntry } from '../../../../../structures/blueprint';
import { descendGateHosts } from '../../../utils/children/descendGateHosts';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';
import { collectDeclarations } from '../declarations/collectDeclarations';
import { copyBlueprintDeclarations } from '../declarations/copyBlueprintDeclarations';
import { validateIntrinsicTerminalOptions } from '../nodeTypes/validateIntrinsicTerminalOptions';

/** Declarations of one virtual group name across the host's declarations. */
type VirtualGroup = {
  /** Member names shared by every declaration of the group. */
  fields: readonly string[];
  /** Group declarations in authored order. */
  declarations: PropertyDeclaration[];
};

/**
 * Bind virtual tuples to real sibling templates without rewriting schema keywords.
 * Virtual bindings own their containers; authored fields remain borrowed inputs, so only
 * the owned containers are frozen in development.
 * @param context - Construction state owning virtual nodes and declarations
 * @param host - Completed real-property host whose virtual groups are being bound
 * @returns Nothing; appends stable virtual child edges to the host
 */
export const populateVirtualNodes = (
  context: AnalysisContext,
  host: MutableNode,
): void => {
  const groups = new Map<string, VirtualGroup>();
  for (const declaration of host.declarations) {
    const options = readSchemaObject(declaration.schema).options;
    const virtual = isPlainObject(options) ? options.virtual : undefined;
    if (virtual === undefined) continue;
    for (const [name, value] of Object.entries(virtual)) {
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- Virtual entries are authored values read before shape validation; callables and primitives reach the fields check, so a guard would narrow what is accepted.
      const schema = readSchemaObject(value as Dictionary<unknown>);
      const schemaPath = appendSegment(
        appendSegment(
          appendSegment(declaration.schemaPath, SCHEMA_GROUP.options),
          NODE_TYPE_VIRTUAL,
        ),
        name,
      );
      const fields = schema.fields;
      let hasInvalidFieldNames = !isArray(fields);
      if (!hasInvalidFieldNames) {
        for (let index = 0, count = fields.length; index < count; index++) {
          if (!(index in fields)) {
            continue;
          }

          const field = fields[index];

          if (typeof field !== 'string') {
            hasInvalidFieldNames = true;
            break;
          }
        }
      }
      let hasInvalidVirtualFields = hasInvalidFieldNames;
      if (!hasInvalidVirtualFields) {
        for (let index = 0, count = fields.length; index < count; index++) {
          if (!(index in fields)) {
            continue;
          }

          const field = fields[index];

          if (fields.indexOf(field) !== index) {
            hasInvalidVirtualFields = true;
            break;
          }
        }
      }
      if (hasInvalidVirtualFields) {
        throwBlueprintError(
          FormErrorCode.VirtualFieldsNotValid,
          schemaPath,
          { fields },
          context.options,
        );
      }
      for (const field of fields) {
        let hasRealProperty = false;
        for (const edge of host.childEntries) {
          if (edge.name === field && edge.node.kind !== NODE_TYPE_VIRTUAL) {
            hasRealProperty = true;
            break;
          }
        }
        if (!hasRealProperty) {
          throwBlueprintError(
            FormErrorCode.VirtualFieldsNotInProperties,
            schemaPath,
            { field },
            context.options,
          );
        }
      }
      for (const edge of host.childEntries) {
        if (edge.name !== name || edge.node.kind === NODE_TYPE_VIRTUAL) continue;
        throwBlueprintError(
          FormErrorCode.VirtualNameConflict,
          schemaPath,
          {
            name,
            path: host.path,
            guidance: `Virtual group "${name}" has the name of a real property of the object at ${host.path || $.Separator}; rename the group.`,
          },
          context.options,
        );
      }
      const controls = schema.controls;
      if (
        isPlainObject(controls) &&
        controls.default !== undefined &&
        (!isArray(controls.default) ||
          controls.default.length !== fields.length)
      )
        throwBlueprintError(
          FormErrorCode.InvalidControlShape,
          appendSegment(appendSegment(schemaPath, SCHEMA_GROUP.controls), CONTROL_KEY.default),
          {
            group: SCHEMA_GROUP.controls,
            key: CONTROL_KEY.default,
            expected: `array of ${fields.length}`,
          },
          context.options,
        );
      const group = groups.get(name);
      if (group) {
        let mismatched = group.fields.length !== fields.length;
        if (!mismatched)
          for (let index = 0; index < group.fields.length; index++)
            if (group.fields[index] !== fields[index]) {
              mismatched = true;
              break;
            }
        if (mismatched)
          throwBlueprintError(
            FormErrorCode.VirtualFieldsMismatch,
            schemaPath,
            { name, fields, previous: group.fields },
            context.options,
          );
      }
      const input: SchemaInput = {
        schema,
        schemaPath,
        context: declaration.context,
        gates: descendGateHosts(declaration.gates, NODE_TYPE_VIRTUAL),
        order: [
          ...declaration.order,
          0,
          host.childEntries.length + groups.size,
        ],
        role: DECLARATION_ROLE_DECLARATION,
        fragment: context.fragments[declaration.fragmentId],
      };
      const declarations = collectDeclarations(
        context,
        input,
        appendSegment(host.path, name),
      );
      const owner: VirtualGroup = group ?? {
        fields:
          process.env.NODE_ENV !== 'production'
            ? Object.freeze([...fields])
            : [...fields],
        declarations: [],
      };
      if (process.env.NODE_ENV !== 'production')
        for (const declaration of declarations) Object.freeze(declaration);
      owner.declarations.push(...declarations);
      if (!group) groups.set(name, owner);
    }
  }
  for (const [name, group] of groups) {
    const childEntries: BlueprintChildEntry[] = [];
    for (let field = 0; field < group.fields.length; field++) {
      for (let index = 0; index < host.childEntries.length; index++) {
        const edge = host.childEntries[index];
        if (edge.name !== group.fields[field]) continue;
        const copy = {
          ...edge,
          declarations: copyBlueprintDeclarations(edge.declarations),
        };
        childEntries.push(
          process.env.NODE_ENV !== 'production' ? Object.freeze(copy) : copy,
        );
      }
    }
    validateIntrinsicTerminalOptions(context, NODE_TYPE_VIRTUAL, group.declarations);
    const node: MutableNode = {
      id: context.nodes.length,
      path: appendSegment(host.path, name),
      schemaPath: group.declarations[0].schemaPath,
      kind: NODE_TYPE_VIRTUAL,
      schemaType: undefined,
      isNullable: false,
      strategyCapability: { kind: NODE_STRATEGY_BRANCH },
      declarations:
        process.env.NODE_ENV !== 'production'
          ? Object.freeze(group.declarations)
          : group.declarations,
      childEntries,
      fields: group.fields,
    };
    Object.defineProperty(node, NODE_PROPERTY_STRATEGY_CAPABILITY, {
      enumerable: false,
    });
    context.nodes.push(node);
    host.childEntries.push(
      createChildEntry(node, name, node.path, node.schemaPath),
    );
  }
};
