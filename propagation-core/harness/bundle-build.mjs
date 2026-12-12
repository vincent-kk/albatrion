import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { rolldown } = await import(`${PKG}/../../../node_modules/rolldown/dist/index.mjs`);
const { getBundleBuildOptions } = await import(`${PKG}/../../aileron/script/build/rolldown.bundle.mjs`);

// Delegate to the copy's actual Node hook, including its original-importer mapping.
// The adapter supplies Rolldown resolution where the hook normally calls nextResolve.
export async function buildBundle(copy, output) {
  const { resolve: resolveHook } = await import(pathToFileURL(`${copy}/harness/hook-direct.mjs`).href);
  const { bundleBuildOptions } = getBundleBuildOptions(pathToFileURL(`${PKG}/rolldown.config.mjs`).href);
  const options = await bundleBuildOptions({
    entry: './src/index.ts', format: 'esm', outFile: output,
    sourcemap: false, minify: false,
  });
  options.plugins.unshift({
    name: 'copy-engine-hook',
    async resolveId(source, importer, extra) {
      let resolved;
      const result = await resolveHook(source, {
        parentURL: importer ? pathToFileURL(importer).href : undefined,
      }, async (specifier, context) => {
        resolved = await this.resolve(specifier,
          context.parentURL ? fileURLToPath(context.parentURL) : undefined,
          { skipSelf: true, kind: extra.kind, isEntry: extra.isEntry });
        if (!resolved) throw new Error(`Cannot resolve ${specifier} from ${context.parentURL ?? '<entry>'}`);
        return { url: resolved.external ? resolved.id : pathToFileURL(resolved.id).href };
      });
      return resolved.external ? resolved : { ...resolved, id: fileURLToPath(result.url) };
    },
  });
  const version = JSON.parse(readFileSync(`${PKG}/../../../node_modules/rolldown/package.json`, 'utf8')).version;
  console.log(`Rolldown ${version}: esm, neutral, es2020, minify=false; output=${output}`);
  const bundle = await rolldown(options);
  try {
    await bundle.write(options.output);
  } finally {
    await bundle.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv[2] === '--copy') {
    const [, , , copy, output] = process.argv;
    if (!copy || !output) throw new Error('Usage: bundle-build.mjs --copy <copy> <output>');
    await buildBundle(copy, output);
  } else {
    const copy = dirname(dirname(fileURLToPath(import.meta.url)));
    const label = process.argv[2];
    if (!label || !/^[A-Za-z0-9_-]+$/.test(label)) throw new Error('Usage: bundle-build.mjs <label>');
    await buildBundle(copy, `${copy}/out/bundle-${label}/index.mjs`);
  }
}
