import { expect, it } from 'vitest';

import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_ROLE_DECLARATION,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { SupplierFacts } from '../types/supplierFacts';
import { selectSuppliers } from '../utils/declarations/selectSuppliers';

it('reads each declaration of an address once', () => {
  const facts = {
    role: DECLARATION_ROLE_DECLARATION,
    context: DECLARATION_CONTEXT_CONJUNCTION,
    scope: DECLARATION_SCOPE_NODE,
  } as SupplierFacts;
  const branch = { ...facts, context: DECLARATION_CONTEXT_DECLARATION } as SupplierFacts;
  for (const count of [16, 64, 256]) {
    let reads = 0;
    const read = (declaration: SupplierFacts) => {
      reads++;
      return declaration;
    };
    const branches = Array.from({ length: count }, () => branch);
    expect(selectSuppliers([facts, ...branches], read)).toEqual([facts]);
    expect(reads).toBe(count + 1);
  }
});
