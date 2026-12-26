/**
 * Who installs a value. The caller's `input` starts every row it writes over and leaves a value for a hidden address with
 * its object. A `rule` only proposes: a value for a hidden address is void unless its field appears with nothing. At an
 * `entry`, a field that appears brings its rows as their originals.
 */
export type Writer = 'input' | 'rule' | 'entry';
