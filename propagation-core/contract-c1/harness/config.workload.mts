// Conformance unit 1 harness, the workload group of the same projects: config.mts with SCHEMA_FORM_TEST_GROUP=workload.
process.env.C1_GROUP = 'workload';
process.env.C1_LOG = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/contract-c1/out/run.workload.jsonl';
export default (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/contract-c1/harness/config.mts')).default;
