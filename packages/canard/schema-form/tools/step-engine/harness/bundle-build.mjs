import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { packageRoot as PKG } from '../paths.mjs';
const { rolldown } = await import('rolldown');
const { getBundleBuildOptions } = await import(`${PKG}/../../aileron/script/build/rolldown.bundle.mjs`);

/**
 * Build the selected copy over one package host and write an ESM bundle.
 * The copy provides the resolver hook. The host provides the product entry and build config.
 */
export async function buildBundle(copy, output, hostPackage = PKG, baseline = false) {
  const { bundleBuildOptions } = getBundleBuildOptions(pathToFileURL(`${hostPackage}/rolldown.config.mjs`).href);
  const options = await bundleBuildOptions({
    entry: './src/index.ts', format: 'esm', outFile: output,
    sourcemap: false, minify: false,
  });
  if (baseline) {
    if (hostPackage === PKG) throw new Error('Set STEP_ENGINE_BASELINE_PACKAGE_ROOT to a separate historical package');
    process.env.STEP_ENGINE_PACKAGE_ROOT = hostPackage;
    const { resolve: resolveHook } = await import(pathToFileURL(`${copy}/harness/hook-direct.mjs`).href);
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
      return resolved?.external ? resolved : { ...resolved, id: fileURLToPath(result.url) };
    },
    });
  }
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
  if (process.argv[2] === '--copy' || process.argv[2] === '--baseline') {
    const [, , , copy, output] = process.argv;
    if (!copy || !output) throw new Error('Usage: bundle-build.mjs --copy|--baseline <copy> <output>');
    await buildBundle(copy, output, process.argv[2] === '--baseline'
      ? process.env.STEP_ENGINE_BASELINE_PACKAGE_ROOT
      : undefined, process.argv[2] === '--baseline');
  } else {
    const copy = dirname(dirname(fileURLToPath(import.meta.url)));
    const label = process.argv[2];
    if (!label || !/^[A-Za-z0-9_-]+$/.test(label)) throw new Error('Usage: bundle-build.mjs <label>');
    await buildBundle(copy, `${copy}/out/bundle-${label}/index.mjs`);
  }
}
