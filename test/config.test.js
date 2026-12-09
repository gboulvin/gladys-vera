import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, normalizeConfig } from '../src/config.js';

test('defaults apply and no host means nothing is contacted', () => {
  const config = normalizeConfig();
  assert.equal(config.host, '');
  assert.equal(config.port, DEFAULT_CONFIG.port);
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
});

test('the host is cleaned and anything that is not an address is dropped', () => {
  assert.equal(normalizeConfig({ host: ' http://192.168.1.50:3480/ ' }).host, '192.168.1.50');
  assert.equal(normalizeConfig({ host: 'vera.local' }).host, 'vera.local');
  assert.equal(normalizeConfig({ host: 'evil host?x=1' }).host, '');
});

test('numbers arriving as strings are coerced and bounded', () => {
  const config = normalizeConfig({
    port: '8080',
    poll_frequency: '1',
    temperature_unit: 'fahrenheit',
  });
  assert.equal(config.port, 8080);
  assert.equal(config.poll_frequency, 30, 'below the minimum falls back to the default');
  assert.equal(config.temperature_unit, 'fahrenheit');
  assert.equal(normalizeConfig({ port: 'abc' }).port, 3480);
  assert.equal(normalizeConfig({ temperature_unit: 'kelvin' }).temperature_unit, 'celsius');
});
