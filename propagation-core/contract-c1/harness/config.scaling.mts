// Conformance unit 1 harness, the scaling group of the same projects: config.mts with SCHEMA_FORM_TEST_GROUP=scaling.
process.env.C1_GROUP = 'scaling';
process.env.C1_LOG = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/contract-c1/out/run.scaling.jsonl';
export default (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/contract-c1/harness/config.mts')).default;
