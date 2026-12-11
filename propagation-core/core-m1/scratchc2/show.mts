// Print selected corpus schemas (functions shown by their source).
const B = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/fixtures/requirements';
const { REQUIREMENT_FAMILIES } = await import(`${B}/requirementFamilies.ts`);
const { lateWriterEntries } = await import(`${B}/lateWriters.ts`);
const { budgetErrorEntries } = await import(`${B}/budgetErrors.ts`);
const show = (name: string, e: any) => console.log(name, JSON.stringify(e.scene, (_k, v) => (typeof v === 'function' ? String(v).replace(/\s+/g, ' ') : v)).slice(0, 900));
show('termination[10]', REQUIREMENT_FAMILIES.termination[10]);
show('lateWriters[1]', lateWriterEntries[1]);
show('budgetErrors[0]', budgetErrorEntries[0]);
