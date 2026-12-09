// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of the manifest (the SDK fetches it and notifies changes).
// This module only provides defaults and normalizes the received object.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in
// the `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Empty until the user types the hub address: nothing is contacted before.
  host: '',
  port: 3480, // Port of the Luup HTTP API on every Vera hub.
  temperature_unit: 'celsius', // Unit the hub reports in: 'celsius' | 'fahrenheit'
  poll_frequency: 30, // Seconds between two reads of the hub.
};

// Only a hostname or an IP address is accepted: the value ends up in a URL.
const HOST_PATTERN = /^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$/;

/**
 * Merge the user config with the defaults and force the types (a form may
 * deliver numbers as strings).
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const host = String(raw.host ?? DEFAULT_CONFIG.host)
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/[/:].*$/, '');
  const port = Number(raw.port ?? DEFAULT_CONFIG.port);
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    host: HOST_PATTERN.test(host) ? host : '',
    port: Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_CONFIG.port,
    temperature_unit: raw.temperature_unit === 'fahrenheit' ? 'fahrenheit' : 'celsius',
    poll_frequency: Number.isFinite(frequency) && frequency >= 5 ? Math.min(frequency, 3600) : 30,
  };
}
