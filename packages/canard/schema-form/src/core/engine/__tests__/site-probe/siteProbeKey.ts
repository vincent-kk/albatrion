/**
 * `Symbol.for` key under which installSiteProbe.ts puts the stand-ins on `globalThis`; the code the
 * probe's transform writes into product modules reads them there, so it needs no import.
 */
export const SITE_PROBE_KEY = 'schema-form.verification-site-probe.stand-ins';
