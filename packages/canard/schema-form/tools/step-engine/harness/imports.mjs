// Payment 1: probe modules-1's script with 'engine' added as a child fractal that composes 'graph' and 'operation' through their index files.
// Usage: node imports.mjs <propagation dir> -- prints the import edges between the computing part's groups and fails
// (exit 1) on a cycle between groups or on an import the layering forbids. Groups: graph, solve, react, commit,
// operation (child fractals), utils/<topic>, constants, types (the parent's organs). Also lists file-level cycles.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const root = resolve(process.argv[2]);
const CHILDREN = ['graph', 'solve', 'react', 'commit', 'operation', 'engine'];
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith('.ts')) files.push(path);
  }
};
walk(root);
const groupOf = (file) => {
  const parts = relative(root, file).split(sep);
  if (CHILDREN.includes(parts[0])) return parts[0];
  if (parts[0] === 'utils') return `utils/${parts[1]}`;
  if (parts.length === 1) return 'index';
  return parts[0];
};
const fileEdges = new Map();
const groupEdges = new Map();
const violations = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const from = groupOf(file);
  const targets = new Set();
  for (const match of text.matchAll(/from '(\.[^']*)'/g)) {
    let target = resolve(dirname(file), match[1]);
    if (!target.endsWith('.ts')) target = statSync(target, { throwIfNoEntry: false })?.isDirectory() ? join(target, 'index.ts') : `${target}.ts`;
    targets.add(target);
    const to = groupOf(target);
    if (from === to) continue;
    const key = `${from} -> ${to}`;
    groupEdges.set(key, (groupEdges.get(key) ?? 0) + 1);
    const fromChild = CHILDREN.includes(from);
    const toChild = CHILDREN.includes(to);
    if (toChild && from !== 'operation' && from !== 'engine' && from !== 'index') violations.push(`${relative(root, file)}: ${from} imports ${to}`);
    if (toChild && !target.endsWith(`${to}${sep}index.ts`)) violations.push(`${relative(root, file)}: reaches ${relative(root, target)} past ${to}/index.ts`);
    if (!fromChild && from !== 'index' && toChild) violations.push(`${relative(root, file)}: an organ imports ${to}`);
  }
  fileEdges.set(file, targets);
}
for (const [key, count] of [...groupEdges].sort()) console.log(`${key} (${count})`);
// Cycles between groups.
const adjacency = new Map();
for (const key of groupEdges.keys()) {
  const [a, b] = key.split(' -> ');
  if (!adjacency.has(a)) adjacency.set(a, []);
  adjacency.get(a).push(b);
}
const state = new Map();
const cycles = [];
const visit = (node, stack) => {
  state.set(node, 1);
  for (const next of adjacency.get(node) ?? []) {
    if (state.get(next) === 1) cycles.push([...stack.slice(stack.indexOf(next)), next].join(' -> '));
    else if (!state.has(next)) visit(next, [...stack, next]);
  }
  state.set(node, 2);
};
for (const node of adjacency.keys()) if (!state.has(node)) visit(node, [node]);
// File-level cycles (reported, not failed: mutual recursion inside one topic).
const fileState = new Map();
const fileCycles = [];
const visitFile = (file, stack) => {
  fileState.set(file, 1);
  for (const next of fileEdges.get(file) ?? []) {
    if (fileState.get(next) === 1) fileCycles.push([...stack.slice(stack.indexOf(next)), next].map((f) => relative(root, f)).join(' -> '));
    else if (!fileState.has(next)) visitFile(next, [...stack, next]);
  }
  fileState.set(file, 2);
};
for (const file of files) if (!fileState.has(file)) visitFile(file, [file]);
console.log(`files ${files.length}, group edges ${groupEdges.size}, group cycles ${cycles.length}, violations ${violations.length}, file cycles ${fileCycles.length}`);
for (const c of cycles) console.log(`CYCLE ${c}`);
for (const v of violations) console.log(`VIOLATION ${v}`);
for (const c of fileCycles) console.log(`FILE CYCLE ${c}`);
process.exit(cycles.length || violations.length ? 1 : 0);
