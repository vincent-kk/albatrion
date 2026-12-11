// Aggregate a harness log: files, schemas, forms, solves, fields compared, disagreements by cause.
import { readFileSync } from 'node:fs';
const [log, vitestJson] = process.argv.slice(2);
const lines = readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line));
const files = lines.filter((line) => line.kind === 'file');
const sum = (key) => files.reduce((total, file) => total + (file[key] ?? 0), 0);
const byCause = {};
for (const file of files) for (const [cause, count] of Object.entries(file.byCause)) byCause[cause] = (byCause[cause] ?? 0) + count;
const withForms = files.filter((file) => file.forms > 0);
const withSchemas = files.filter((file) => file.schemas + file.booleanSchemas > 0);
console.log(JSON.stringify({
  files: files.length, filesWithSchemas: withSchemas.length, filesWithForms: withForms.length,
  schemas: sum('schemas'), booleanSchemas: sum('booleanSchemas'), blueprints: sum('blueprints'), forms: sum('forms'), solves: sum('solves'),
  fieldsCompared: sum('fieldsCompared'), undecidedGateLookups: sum('undecided'), multiCandidateFields: sum('multiCandidate'), conflictFields: sum('conflicts'), schemaCompared: sum('schemaCompared'), schemaDiffs: sum('schemaDiffs'), disagreements: sum('disagreements'), byCause,
}, null, 1));
const disagreementFiles = {};
for (const file of files) if (file.disagreements) disagreementFiles[file.file.replace(/.*schema-form\//, '')] = file.byCause;
console.log(JSON.stringify(disagreementFiles, null, 1));
if (vitestJson) {
  const result = JSON.parse(readFileSync(vitestJson, 'utf8'));
  console.log(JSON.stringify({ testFiles: result.numTotalTestSuites, tests: result.numTotalTests, passed: result.numPassedTests, failed: result.numFailedTests, pending: result.numPendingTests }));
}
