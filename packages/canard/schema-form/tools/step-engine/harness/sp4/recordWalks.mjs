const keys = Object.keys;
let counts;
let stacks;

/** Clear the attribution record before the measured operation. */
export function startWalks() {
  counts = Object.create(null);
  stacks = Object.create(null);
}

/** Return observed work, then stop attributing setup and restore. */
export function stopWalks() {
  const result = counts;
  counts = undefined;
  return result;
}

/** Return the call site of each wide native walk. */
export function readWalkStacks() { return stacks; }

function add(site, units) {
  if (!counts) return;
  counts[site] = (counts[site] ?? 0) + units;
  if (units >= 48 && !stacks[site]) stacks[site] = new Error().stack.split('\n').slice(3);
}

function input(site, value) {
  if (counts && value != null) {
    if (Array.isArray(value)) add(site, value.length);
    else if (value instanceof Map || value instanceof Set) add(site, value.size);
    else if (typeof value === 'object' || typeof value === 'string') add(site, keys(value).length);
  }
  return value;
}

function output(site, value) {
  if (counts) add(site, value.length ?? keys(value).length);
  return value;
}

function receiver(site, value, method) {
  if (counts) {
    if (Array.isArray(value)) {
      if (['indexOf', 'includes', 'splice', 'slice'].includes(method)) {
        return new Proxy(value, { get(target, key) {
          if (key !== method) return Reflect.get(target, key);
          return (...args) => {
            const length = target.length;
            const result = Reflect.apply(target[key], target, args);
            const from = Number(args[method === 'indexOf' || method === 'includes' ? 1 : 0] ?? 0);
            const start = from < 0 ? Math.max(length + from, 0) : Math.min(from, length);
            if (method === 'indexOf') add(site, (result < 0 ? length : result + 1) - start);
            else if (method === 'splice') {
              const removed = result.length, inserted = Math.max(0, args.length - 2);
              add(site, removed + inserted + (inserted === removed ? 0 : length - start - removed));
            } else if (method === 'slice') add(site, result.length);
            else add(site, length - start);
            return result;
          };
        } });
      }
      add(site, value.length);
    }
    else if (value instanceof Map || value instanceof Set) add(site, value.size);
  }
  return value;
}

globalThis.__sp4Walks = { add, input, output, receiver };
