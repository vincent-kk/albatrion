/** Exact product anchors for class 2 blueprint nodes and the class 4 context stand-in. */
const sites: Readonly<Record<string, readonly [string, string]>> = {
  'core/engine/blueprint/buildNodes/buildNodes.ts': [
    'context.nodes.push(node);',
    "context.nodes.push(recordReplayBoundaryIdentity('blueprint node', node));",
  ],
  'core/engine/blueprint/buildNodes/utils/children/populateVirtualNodes.ts': [
    'context.nodes.push(node);',
    "context.nodes.push(recordReplayBoundaryIdentity('blueprint node', node));",
  ],
  'core/engine/blueprint/buildNodes/utils/nodeTypes/installDeclarationRows.ts': [
    '.set(id, Object.freeze(variant));',
    ".set(id, recordReplayBoundaryIdentity('blueprint node', Object.freeze(variant)));",
  ],
  'core/surface/utils/fieldNodeFactory.ts': [
    'context: runtimeSeed.context ?? {},',
    "context: runtimeSeed.context ?? recordReplayBoundaryIdentity('empty context', {}),",
  ],
};

/**
 * Attach taint observations at the producers of approved class 2 and 4 identities.
 * @param code - Source from the current or frozen product graph
 * @param path - Source-root-relative path of the module
 * @param observer - Absolute path of the test recorder
 * @returns Original source or source with its single producer observation
 */
export function transformReplayBoundaryIdentities(code: string, path: string, observer: string): string {
  const site = sites[path];
  if (!site) return code;
  const [anchor, tap] = site;
  if (code.split(anchor).length !== 2)
    throw new Error('Missing or ambiguous replay boundary identity producer: ' + path);
  return 'import { recordReplayBoundaryIdentity } from ' + JSON.stringify(observer) + ';\n' +
    code.replace(anchor, tap);
}
