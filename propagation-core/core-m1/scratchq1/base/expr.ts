// Tiny expression compiler for `controls.derived`, `controls.visible`, `controls.active` and branch gates.
// Grammar (a JavaScript subset): numbers, string literals, true/false/null/undefined, JSON pointers (relative
// `.`/`..`, absolute `/`, or a context key `@.key`; the caller's `locate` resolves them), unary - + ! typeof,
// binary * / % + - < <= > >= === !== == != && ||, the conditional ?:, and parentheses. A pointer token runs
// until whitespace or a parenthesis (the library's rule: a path is separated from operators by whitespace or
// parentheses). A `/` after a value is division. Anything else throws "unsupported".

type Token = { t: 'num' | 'str' | 'ptr' | 'id' | 'op'; v: string };

const OPS = ['===', '!==', '==', '!=', '<=', '>=', '&&', '||', '<', '>', '+', '-', '*', '/', '%', '!', '?', ':', '(', ')', '[', ']'];
const WORDS = new Set(['true', 'false', 'null', 'undefined', 'typeof']);

/** A `/` after a value is division; elsewhere it starts an absolute pointer. */
function afterValue(out: Token[]): boolean {
  const last = out[out.length - 1];
  return !!last && (last.t !== 'op' || last.v === ')' || last.v === ']') && !(last.t === 'id' && last.v === 'typeof');
}

function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\n') {
      i++;
      continue;
    }
    if (c === "'" || c === '"') {
      const j = src.indexOf(c, i + 1);
      if (j < 0 || src.slice(i + 1, j).includes('\\')) throw new Error(`unsupported string literal in ${src}`);
      out.push({ t: 'str', v: src.slice(i + 1, j) });
      i = j + 1;
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      let j = i;
      while (j < src.length && /[0-9.eE]/.test(src[j])) j++;
      out.push({ t: 'num', v: src.slice(i, j) });
      i = j;
      continue;
    }
    if (c === '.' || c === '@' || (c === '/' && !afterValue(out))) {
      let j = i;
      while (j < src.length && !/[\s()]/.test(src[j])) j++;
      out.push({ t: 'ptr', v: src.slice(i, j) });
      i = j;
      continue;
    }
    if (/[a-z]/i.test(c)) {
      let j = i;
      while (j < src.length && /[a-z]/i.test(src[j])) j++;
      const word = src.slice(i, j);
      if (!WORDS.has(word)) throw new Error(`unsupported identifier ${word} in ${src}`);
      out.push({ t: 'id', v: word });
      i = j;
      continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) throw new Error(`unsupported expression character ${c} in ${src}`);
    out.push({ t: 'op', v: op });
    i += op.length;
  }
  return out;
}

/** Binary precedence levels, loosest first. */
const LEVELS = [['||'], ['&&'], ['===', '!==', '==', '!='], ['<', '<=', '>', '>='], ['+', '-'], ['*', '/', '%']];

/** Parse and emit JavaScript in one pass; `pointer` maps a pointer token to its emitted read. */
function emit(src: string, pointer: (ptr: string) => string, access: () => void = () => {}): string {
  const tokens = tokenize(src);
  let p = 0;
  const isOp = (v: string) => tokens[p]?.t === 'op' && tokens[p].v === v;
  const conditional = (): string => {
    const test = binary(0);
    if (!isOp('?')) return test;
    p++;
    const yes = conditional();
    if (!isOp(':')) throw new Error(`unsupported expression (missing :): ${src}`);
    p++;
    return `(${test} ? ${yes} : ${conditional()})`;
  };
  const binary = (level: number): string => {
    if (level === LEVELS.length) return unary();
    let a = binary(level + 1);
    while (tokens[p]?.t === 'op' && LEVELS[level].includes(tokens[p].v)) {
      const op = tokens[p++].v;
      a = `(${a} ${op} ${binary(level + 1)})`;
    }
    return a;
  };
  const unary = (): string => {
    const t = tokens[p];
    if (t?.t === 'op' && (t.v === '-' || t.v === '+' || t.v === '!')) {
      p++;
      return `(${t.v}${unary()})`;
    }
    if (t?.t === 'id' && t.v === 'typeof') {
      p++;
      return `(typeof ${unary()})`;
    }
    return postfix();
  };
  /** Member access `(value)[index]`: reads a key or position of a container value (plain JavaScript semantics). */
  const postfix = (): string => {
    let a = primary();
    while (isOp('[')) {
      p++;
      const index = conditional();
      if (!isOp(']')) throw new Error(`unsupported expression (missing ]): ${src}`);
      p++;
      access();
      a = `(${a}[${index}])`;
    }
    return a;
  };
  const primary = (): string => {
    const t = tokens[p++];
    if (!t) throw new Error(`unsupported expression (unexpected end): ${src}`);
    if (t.t === 'num') {
      const v = Number(t.v);
      if (Number.isNaN(v)) throw new Error(`unsupported number ${t.v}`);
      return `(${v})`;
    }
    if (t.t === 'str') return JSON.stringify(t.v);
    if (t.t === 'id') return `(${t.v})`;
    if (t.t === 'ptr') return pointer(t.v);
    if (t.v === '(') {
      const a = conditional();
      if (!isOp(')')) throw new Error(`unsupported expression (missing paren): ${src}`);
      p++;
      return a;
    }
    throw new Error(`unsupported expression token ${t.v}: ${src}`);
  };
  const out = conditional();
  if (p !== tokens.length) throw new Error(`unsupported expression (trailing tokens): ${src}`);
  return out;
}

/** Resolve a pointer against a base pointer; `..` leaves the base, then its parents. */
export function resolvePointer(base: string, ptr: string): string {
  if (ptr.startsWith('/')) return ptr;
  const segs = base === '' ? [] : base.slice(1).split('/');
  for (const s of ptr.split('/')) {
    if (s === '..') {
      if (!segs.length) throw new Error(`unsupported pointer above root: ${ptr}`);
      segs.pop();
    } else if (s !== '.' && s !== '') segs.push(s);
  }
  return segs.length ? '/' + segs.join('/') : '';
}

/**
 * Compile one expression into a function of the read-view array.
 * @param src - Expression text
 * @param locate - Maps a pointer token to the occurrence id it reads; throws "unsupported" when unknown
 * @returns The evaluator and the distinct occurrence ids it reads
 */
export function compileExpression(
  src: string,
  locate: (ptr: string) => number,
): { evaluate: (values: unknown[]) => unknown; reads: number[]; canThrow: boolean } {
  const reads: number[] = [];
  let canThrow = false;
  const body = emit(src, (ptr) => {
    const id = locate(ptr);
    if (!reads.includes(id)) reads.push(id);
    return `v[${id}]`;
  }, () => (canThrow = true));
  // The body holds only literals, operators and integer indices produced above.
  const evaluate = new Function('v', `return ${body};`) as (values: unknown[]) => unknown;
  return { evaluate, reads, canThrow };
}
