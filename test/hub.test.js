import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { TRIGGERS, createHub } from '../src/hub.js';
import { fakeHub } from './fixtures.js';

const setup = (configOverrides = {}) => {
  const gladys = createFakeGladys();
  const hubData = fakeHub();
  const hub = createHub(gladys, { fetchImpl: hubData.fetchImpl });
  hub.configure({ host: '192.168.1.50', ...configOverrides });
  return { gladys, hub, ...hubData };
};
const device = (gladys, type, platformId) => ({
  external_id: gladys.externalIds(type, platformId).device,
});

test('the first sync discovers the devices, publishes the states and reports connected', async () => {
  const { gladys, hub } = setup();
  await hub.sync({ discover: true });
  assert.equal(gladys.fake.discoveredDevices.length, 11);
  assert.ok(gladys.fake.states.length > 10);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first read fires no event');
});

test('only changed states are published again', async () => {
  const { gladys, hub, data } = setup();
  await hub.sync();
  const before = gladys.fake.states.length;
  await hub.sync();
  assert.equal(gladys.fake.states.length, before, 'nothing changed');
  data.devices[0].level = '80';
  await hub.sync();
  assert.equal(gladys.fake.states.length, before + 1);
  assert.equal(gladys.fake.states.at(-1).state, 80);
});

test('a tripped sensor fires sensor_tripped, a cleared one fires nothing', async () => {
  const { gladys, hub, data } = setup();
  await hub.sync();
  data.devices[2].tripped = '1';
  await hub.sync();
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, TRIGGERS.SENSOR_TRIPPED);
  assert.deepEqual(event.data, {
    device: gladys.externalIds('motion', '45001234-3').device,
    name: 'Hall motion',
    kind: 'motion',
  });
  data.devices[2].tripped = '0';
  await hub.sync();
  assert.equal(gladys.fake.sceneEvents.length, 1);
});

test('a lock change fires lock_changed with the new state', async () => {
  const { gladys, hub, data } = setup();
  await hub.sync();
  data.devices[5].locked = '0';
  await hub.sync();
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, TRIGGERS.LOCK_CHANGED);
  assert.equal(event.data.state, 'unlocked');
});

test('a user command is sent to the hub and its state published', async () => {
  const { gladys, hub, calls } = setup();
  await hub.sync();
  const ids = gladys.externalIds('dimmer', '45001234-1');
  await hub.setValue(
    device(gladys, 'dimmer', '45001234-1'),
    { external_id: ids.feature('brightness') },
    35,
  );
  const call = calls.at(-1);
  assert.equal(call.searchParams.get('action'), 'SetLoadLevelTarget');
  assert.equal(call.searchParams.get('newLoadlevelTarget'), '35');
  assert.equal(gladys.fake.lastState(ids.feature('brightness')), 35);
});

test('the thermostat setpoint is converted back to the hub unit', async () => {
  const { gladys, hub, calls } = setup({ temperature_unit: 'fahrenheit' });
  await hub.sync();
  const ids = gladys.externalIds('thermostat', '45001234-5');
  await hub.setValue(
    device(gladys, 'thermostat', '45001234-5'),
    { external_id: ids.feature('setpoint') },
    22,
  );
  assert.equal(calls.at(-1).searchParams.get('NewCurrentSetpoint'), '72');
});

test('commands on unknown devices or features are refused', async () => {
  const { gladys, hub } = setup();
  await hub.sync();
  await assert.rejects(
    () => hub.setValue({ external_id: 'nope' }, { external_id: 'x' }, 1),
    /Unknown device/,
  );
  const ids = gladys.externalIds('motion', '45001234-3');
  await assert.rejects(
    () =>
      hub.setValue(
        device(gladys, 'motion', '45001234-3'),
        { external_id: ids.feature('tripped') },
        1,
      ),
    /cannot be controlled/,
  );
});

test('turning a scene device on runs the scene and falls back to off', async () => {
  const { gladys, hub, calls } = setup();
  await hub.sync();
  const ids = gladys.externalIds('scene', '45001234-scene-11');
  await hub.setValue(
    device(gladys, 'scene', '45001234-scene-11'),
    { external_id: ids.feature('active') },
    1,
  );
  assert.equal(calls.at(-1).searchParams.get('SceneNum'), '11');
  assert.equal(gladys.fake.lastState(ids.feature('active')), 0);
});

test('runScene finds a scene by name or number and refuses unknown ones', async () => {
  const { hub, calls } = setup();
  assert.equal((await hub.runScene('movie')).id, 12);
  assert.equal((await hub.runScene('11')).name, 'Good night');
  assert.equal(calls.at(-1).searchParams.get('SceneNum'), '11');
  await assert.rejects(() => hub.runScene('nothing'), /Unknown scene/);
});

test('without an address nothing is contacted and the status says so', async () => {
  const gladys = createFakeGladys();
  const { fetchImpl, calls } = fakeHub();
  const hub = createHub(gladys, { fetchImpl });
  hub.configure({});
  await assert.rejects(() => hub.sync(), /No Vera hub address/);
  assert.equal(calls.length, 0);
  assert.equal(gladys.fake.connectionStatus.connected, false);
});

test('an unreachable hub is reported as disconnected', async () => {
  const gladys = createFakeGladys();
  const hub = createHub(gladys, {
    fetchImpl: async () => {
      throw new Error('timeout');
    },
  });
  hub.configure({ host: '10.0.0.1' });
  await assert.rejects(() => hub.sync());
  assert.equal(gladys.fake.connectionStatus.connected, false);
});
