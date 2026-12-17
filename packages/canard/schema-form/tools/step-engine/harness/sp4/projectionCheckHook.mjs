import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

const project = new URL('../../../../src/core/engine/processes/calculate/processes/', import.meta.url);
for (const target of [
  'settle/operate/utils/operate.ts',
  'reflect/utils/outcome/steps/linkOutcomeChildren.ts',
  'settle/commit/utils/refreshTwin/patchTwin.ts',
  'settle/utils/lifetimes/patchChildRefs.ts',
  'reflect/utils/record/patchRecordChildren/updateLookupOrder.ts',
  'reflect/utils/record/patchRecordChildren/copyChildLookup.ts',
])
  assert.ok(existsSync(new URL(target, project)), `Projection check lost its target ${target}`);
const check = new URL('./checkFullProjections.mts', import.meta.url).href;
const mutation = process.env.SP4_MUTATION;

function replace(source, pattern, replacement) {
  assert.match(source, pattern, 'Projection check could not find its source anchor');
  return source.replace(pattern, replacement);
}

export async function load(url, context, next) {
  const result = await next(url, context);
  if (!url.startsWith(project.href) || result.format !== 'module' || !result.source) return result;
  const source = typeof result.source === 'string' ? result.source : Buffer.from(result.source).toString();
  if (url.endsWith('/operate.ts')) {
    const hooked = replace(source, /const outcome=collectOutcome\(engineState,engineState\.state,scope\);/,
      'globalThis.sp4CheckFullOutput(engineState,engineState.state);$&globalThis.sp4CheckFullChildRefs(engineState,engineState.state);');
    return { ...result, source: `import ${JSON.stringify(check)};\n${hooked}` };
  }
  if (url.endsWith('/linkOutcomeChildren.ts')) {
    return { ...result, source: replace(source, /function linkOutcomeChildren\(scope\)\{([\s\S]*?)\}__name\(linkOutcomeChildren/,
      'function linkOutcomeChildren(scope){try{$1}finally{globalThis.sp4CheckRecordLinks(scope)}}__name(linkOutcomeChildren') };
  }
  if (mutation === 'append-returning-key' && url.endsWith('/patchTwin.ts'))
    return { ...result, source: replace(source, /Object\.defineProperty\(twin,key,\{value,[^}]*\}\)/, '(value!==undefined&&delete twin[key],$&)') };
  if (mutation === 'drop-child-edits' && url.endsWith('/patchChildRefs.ts'))
    return { ...result, source: replace(source, /function patchChildRefs\([^)]*\)\{/, '$&return previous;') };
  if (mutation === 'forget-child-lookup-order' && url.endsWith('/updateLookupOrder.ts'))
    return { ...result, source: replace(source, /listOwnKeys\(target\.keys,target\.virtual\)/, 'listOwnKeys([...target.positions.keys()],target.virtual)') };
  if (mutation === 'reuse-child-lookup-values' && url.endsWith('/copyChildLookup.ts'))
    return { ...result, source: replace(source, /values:snapshot\.values\.slice\(\)/, 'values:snapshot.values') };
  if (mutation === 'reuse-child-lookup-keys' && url.endsWith('/copyChildLookup.ts'))
    return { ...result, source: replace(source, /keys:snapshot\.keys\.slice\(\)/, 'keys:snapshot.keys') };
  return result;
}
