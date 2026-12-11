// Dump a generator's schema and initial value through the harvest hook: dump-gen.mts <script> <args...>
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1';
const [script, ...args] = process.argv.slice(2);
process.argv = [process.argv[0], `${P}/${script}`, ...args];
(globalThis as any).__harvest = (schema: any, initial: unknown) => console.log(JSON.stringify({ schema, initial }));
try { await import(`${P}/${script}`); } catch (e) { if (!String(e).includes('harvested')) throw e; }
