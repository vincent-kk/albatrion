// Conformance unit 1 harness, the limits group of the same projects: config.mts with SCHEMA_FORM_TEST_GROUP=limits.
process.env.C1_GROUP = 'limits';
process.env.C1_LOG = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/contract-c1/out/run.limits.jsonl';
export default (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/contract-c1/harness/config.mts')).default;
