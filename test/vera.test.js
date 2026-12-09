import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { VeraClient, VeraError, buildDevice, parseHub, readStates } from '../src/vera.js';
import { normalizeConfig } from '../src/config.js';
import { SDATA, fakeHub } from './fixtures.js';

const gladys = createFakeGladys();
const config = normalizeConfig({ host: '192.168.1.50', temperature_unit: 'fahrenheit' });
const entities = parseHub(SDATA);
const entity = (name) => entities.find((e) => e.name === name);

test('the controller is skipped, scenes and supported devices are kept', () => {
  assert.equal(entities.length, 11);
  assert.ok(!entities.some((e) => e.name === 'The controller'));
  assert.equal(entity('Hall motion').type, 'motion');
  assert.equal(entity('Front door').type, 'opening');
});

test('external ids embed the hub serial and are unique', () => {
  const ids = entities.map((e) => gladys.externalIds(e.type, e.platformId).device);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(entity('Front lock').platformId.startsWith('45001234-'));
});

test('every feature of every device carries name, min, max, read_only and has_feedback', () => {
  for (const e of entities) {
    for (const feature of buildDevice(gladys, e).features) {
      for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
        assert.notEqual(feature[key], undefined, `${e.name}/${feature.external_id}: ${key}`);
      }
    }
  }
});

test('optional features only exist when the hub reports them', () => {
  const keys = (name) =>
    buildDevice(gladys, entity(name)).features.map((f) => f.external_id.split(':').pop());
  assert.deepEqual(keys('Hallway light'), ['on-off', 'brightness', 'power']);
  assert.deepEqual(keys('Hall motion'), ['tripped', 'battery']);
  assert.deepEqual(keys('Front door'), ['tripped']);
});

test('the discovery payload is accepted by the fake Gladys', async () => {
  const fake = createFakeGladys();
  await fake.publishDiscoveredDevices(entities.map((e) => buildDevice(fake, e)));
  assert.equal(fake.fake.discoveredDevices.length, 11);
});

test('states are read from the hub and temperatures converted to Celsius', () => {
  const states = Object.fromEntries(
    readStates(gladys, entity('Living thermostat'), config).map((s) => [
      s.device_feature_external_id.split(':').pop(),
      s.state,
    ]),
  );
  assert.equal(states.temperature, 20);
  assert.equal(states.setpoint, 21.1);
  const lock = readStates(gladys, entity('Front lock'), config);
  assert.equal(lock.find((s) => s.device_feature_external_id.endsWith(':locked')).state, 1);
});

test('the client builds Luup requests on the local address', async () => {
  const { calls, fetchImpl } = fakeHub();
  const client = new VeraClient({ host: '192.168.1.50', port: 3480, fetchImpl });
  await client.sdata();
  await client.action(6, 'urn:micasaverde-com:serviceId:DoorLock1', 'SetTarget', {
    newTargetValue: '0',
  });
  await client.runScene(11);
  assert.equal(calls[0].origin, 'http://192.168.1.50:3480');
  assert.equal(calls[0].searchParams.get('id'), 'sdata');
  assert.equal(calls[1].searchParams.get('DeviceNum'), '6');
  assert.equal(calls[1].searchParams.get('newTargetValue'), '0');
  assert.equal(calls[2].searchParams.get('action'), 'RunScene');
  assert.equal(calls[2].searchParams.get('SceneNum'), '11');
});

test('a hub error becomes a VeraError', async () => {
  const down = new VeraClient({
    host: 'x',
    fetchImpl: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  await assert.rejects(() => down.sdata(), VeraError);
  const bad = new VeraClient({ host: 'x', fetchImpl: async () => ({ ok: false, status: 500 }) });
  await assert.rejects(() => bad.sdata(), /HTTP 500/);
  const weird = new VeraClient({
    host: 'x',
    fetchImpl: async () => ({ ok: true, json: async () => ({}) }),
  });
  await assert.rejects(() => weird.sdata(), /unexpected/);
});
