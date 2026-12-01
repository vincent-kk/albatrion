import { collectFieldNodes } from '../../../../__tests__/boundary-scenes/fixtures/utils/collectFieldNodes';
import { isTerminalNode } from '../../../../surface';
import type { FieldNode } from '../../../../surface';

/** The observation of one node. */
export interface OracleNodeReading {
  path: string;
  /** Whether the node is absent from the output and may be absent after a fresh load. */
  isOmitted: boolean;
  /** Path, liveness, selected schema, value and output value, as one comparable line. */
  line: string;
}

/**
 * Compare terminal readings directly. Branch values repeat their children, so compare their outputs.
 * @param root - The form root
 * @returns One reading per node, parents before children
 */
export const observeOracleNodes = (
  root: FieldNode,
): OracleNodeReading[] =>
  collectFieldNodes(root).map((node) => {
    const isOmitted = node.outputValue === undefined;
    const value =
      isOmitted || !isTerminalNode(node)
        ? '(omitted)'
        : JSON.stringify(node.value);
    return {
      path: node.path,
      isOmitted,
      line: [
        node.path,
        node.isActive ? 'active' : 'inactive',
        JSON.stringify(node.jsonSchema),
        value,
        JSON.stringify(node.outputValue),
      ].join(' '),
    };
  });
