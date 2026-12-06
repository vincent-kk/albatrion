/**
 * Exact ordered mismatch operands at the known-red sites. The virtual and
 * physical choices at one pointer differ from the frozen run (including in a
 * cold bundle). The taint judge reports a terminal model value through its
 * terminal-source map and into node and listener channels.
 */
export const knownGeneratedReplayDifferences: Readonly<Record<string, string>> = {
  'cold-0':
    '840eb0d77e0e0940b63f7ce77b8c01ec2e7d9014dee5d01b7e1e9072758009d9',
  'warm-0':
    '93b83187634ed6a4a34a5c13862f1fd223bd3cfb44b9d6743fb79488e09d4335',
  'warm-10':
    '7564738a49a420d48d40a3c03ee4c9c5a435922f156f0407cc4cba28c8e33c90',
  'warm-15':
    '296b2fbf2bbe61a5560090e766f0d24592799616bf051b050b397e3254ab8281',
  'warm-19':
    'b25918c70ae209839ddc294a3cd601e4a7d3c197d925a21afa853006d3260c42',
  'warm-20':
    '5470970e6ab921c53295e59b2bd287fdbb182ac44edc1d4c9543b393774cfe3d',
  'warm-5':
    '296b2fbf2bbe61a5560090e766f0d24592799616bf051b050b397e3254ab8281',
  'warm-9':
    'b25918c70ae209839ddc294a3cd601e4a7d3c197d925a21afa853006d3260c42',
};
