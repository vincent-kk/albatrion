// CLI entry: render a validated JSON run as a summary TSV.
import { pathToFileURL } from 'node:url';

import { digest, readJson } from './io.mjs';
import { validateRecord } from './validate.mjs';
import { publishFile } from './writeRecord.mjs';

const columns = [
  'operation',
  'width',
  'status',
  'base_ms/op',
  'present_ms/op',
  'ratio',
  'Q1',
  'Q3',
  'refusal_or_reason',
];

/** Escape whitespace that would introduce another TSV row or column. */
function field(value) {
  return String(value ?? '').replace(/[\t\r\n]+/g, ' ');
}

/** Keep comparable ratios and provenance in a small, line-oriented record. */
export function writeSummary(path, record) {
  const metadata = {
    format: 'schema-form-speed-summary/1',
    date: record.endedUtc,
    present: record.arms.candidate.input.commit,
    base: record.arms.base.input.commit,
    mode: record.mode,
    node: record.environment.node,
    machine: [
      record.environment.model,
      record.environment.cpu,
      record.environment.arch,
    ]
      .filter(Boolean)
      .join(', '),
    noise_bound: record.controls.epsilon,
    wall_seconds: (record.wallMs / 1000).toFixed(3),
    compared: record.totals.paired,
    single_side: record.totals.standalone,
    refused: record.cells.filter(
      ({ base, candidate }) => base.refusal || candidate.refusal,
    ).length,
    incomparable: record.totals.incomparable,
    valid: record.isValid,
    noisy_controls: record.controls.noisy.join(','),
    series: record.protocol.series,
    scenario_version: record.protocol.catalogVersion,
    ...Object.fromEntries(
      Object.entries({
        denominator: record.arms.base,
        protocol: record.protocol,
        harness: record.harness,
        environment: record.environment,
      }).map(([name, value]) => [
        name + '_sha256',
        digest(JSON.stringify(value)),
      ]),
    ),
  };
  const rows = record.cells
    .toSorted(
      (left, right) =>
        left.id.localeCompare(right.id, 'en') || left.width - right.width,
    )
    .map((cell) => {
      const detail = [
        cell.base.refusal && 'base: ' + cell.base.refusal,
        cell.candidate.refusal && 'present: ' + cell.candidate.refusal,
        cell.reason,
      ]
        .filter(Boolean)
        .join(' | ');
      return [
        cell.id,
        cell.width,
        cell.verdict,
        cell.base.time?.median.toPrecision(8),
        cell.candidate.time?.median.toPrecision(8),
        cell.ratio?.median.toPrecision(8),
        cell.ratio?.q1.toPrecision(8),
        cell.ratio?.q3.toPrecision(8),
        detail,
      ]
        .map(field)
        .join('\t');
    });
  const header = Object.entries(metadata).map(
    ([name, value]) => '# ' + name + '\t' + field(value),
  );
  publishFile(path, [...header, columns.join('\t'), ...rows, ''].join('\n'));
}

/** Check the TSV shape and expose its ratio rows to the existing comparator. */
export function parseSummary(source) {
  const lines = source.trimEnd().split(/\r?\n/);
  const headings = lines.findIndex((line) => !line.startsWith('# '));
  if (headings < 0 || lines[headings] !== columns.join('\t'))
    throw new Error('Invalid summary columns');
  const header = Object.fromEntries(
    lines.slice(0, headings).map((line) => line.slice(2).split('\t')),
  );
  if (
    header.format !== 'schema-form-speed-summary/1' ||
    !['true', 'false'].includes(header.valid) ||
    !Number.isFinite(Number(header.noise_bound)) ||
    Number(header.noise_bound) <= 0 ||
    !['denominator', 'protocol', 'harness', 'environment'].every((name) =>
      /^[a-f0-9]{64}$/.test(header[name + '_sha256']),
    )
  )
    throw new Error('Invalid summary metadata');
  const cells = lines.slice(headings + 1).map((line) => {
    const [id, size, verdict, base, present, median, q1, q3, detail = ''] =
      line.split('\t');
    const width = Number(size);
    if (
      !id ||
      !Number.isInteger(width) ||
      width <= 0 ||
      ![
        'paired',
        'unpaired',
        'incomparable',
        'invalid',
        'notMeasured',
      ].includes(verdict) ||
      (verdict === 'paired' &&
        ![median, q1, q3].every(
          (value) => Number.isFinite(Number(value)) && Number(value) > 0,
        )) ||
      (verdict !== 'paired' && (median || q1 || q3))
    )
      throw new Error('Invalid summary cell: ' + line);
    const refusal = (prefix) =>
      detail
        .split(' | ')
        .find((part) => part.startsWith(prefix))
        ?.slice(prefix.length);
    const role = (value, prefix) => {
      const name = refusal(prefix);
      return {
        status: value ? 'ok' : name ? 'refused' : verdict,
        refusal: name,
      };
    };
    return {
      id,
      width,
      verdict,
      series: header.series,
      scenarioVersion: Number(header.scenario_version),
      base: role(base, 'base: '),
      candidate: role(present, 'present: '),
      ratio: median
        ? { median: Number(median), q1: Number(q1), q3: Number(q3) }
        : null,
    };
  });
  if (
    !cells.length ||
    cells.filter(({ ratio }) => ratio).length !== Number(header.compared)
  )
    throw new Error('Summary compared count does not match its rows');
  return {
    arms: { base: header.denominator_sha256 },
    protocol: header.protocol_sha256,
    harness: header.harness_sha256,
    environment: header.environment_sha256,
    controls: {
      epsilon: Number(header.noise_bound),
      noisy: header.noisy_controls ? header.noisy_controls.split(',') : [],
    },
    cells,
    isValid: header.valid === 'true',
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const record = readJson(process.argv[2]);
  validateRecord(record);
  writeSummary(process.argv[3], record);
}
