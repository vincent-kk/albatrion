const { referenceEngine: R } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-4/scratch/refEngine.mts');
const tup = { type: 'object', properties: { t: { type: 'array', prefixItems: [{ type: 'number' }, { type: 'string', default: 'd' }] } } };
const root = R.create(tup, { t: [5, 'a'] });
const show = (label: string) => console.log(label, JSON.stringify(root.value), 'find /t/1:', root.find('/t/1') === null ? 'null' : JSON.stringify(root.find('/t/1').value));
show('load');
root.find('/t').remove(0); show('remove 0');
root.find('/t').push(9); show('push 9');
root.find('/t').remove(1); show('remove 1');
root.find('/t').setValue([1]); show('whole [1]');
