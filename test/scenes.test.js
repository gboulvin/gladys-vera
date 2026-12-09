import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createHub } from '../src/hub.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { fakeHub } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);
const declared = (key) => manifest.scene_actions.find((a) => a.key === key);

const setup = () => {
  const gladys = createFakeGladys();
  const { fetchImpl, calls, data } = fakeHub();
  const hub = createHub(gladys, { fetchImpl });
  hub.configure({ host: '192.168.1.50' });
  return { gladys, hub, calls, data };
};

test('run_scene runs the scene and returns only declared outputs', async () => {
  const { hub, calls } = setup();
  const outputs = await SCENE_ACTIONS.run_scene(hub, { fields: { scene: 'Good night' } });
  assert.deepEqual(outputs, { scene_name: 'Good night' });
  assert.equal(calls.at(-1).searchParams.get('SceneNum'), '11');
  for (const key of Object.keys(outputs)) {
    assert.ok(keysOf(declared('run_scene').outputs).includes(key));
  }
});

test('run_scene fails on an unknown scene', async () => {
  const { hub } = setup();
  await assert.rejects(() => SCENE_ACTIONS.run_scene(hub, { fields: { scene: 'zzz' } }));
});

test('refresh re-reads the hub, publishes the devices and counts them', async () => {
  const { gladys, hub, data } = setup();
  await SCENE_ACTIONS.refresh(hub);
  data.devices.push({ id: 20, name: 'New plug', category: 3, status: '0' });
  const outputs = await SCENE_ACTIONS.refresh(hub);
  assert.deepEqual(outputs, { device_count: 10 });
  assert.ok(keysOf(declared('refresh').outputs).includes('device_count'));
  assert.ok(gladys.fake.discoveredDevices.some((d) => d.name === 'New plug'));
});

test('the triggers fire data the manifest declares', async () => {
  const { gladys, hub, data } = setup();
  await hub.sync();
  data.devices[2].tripped = '1';
  data.devices[5].locked = '0';
  await hub.sync();
  assert.equal(gladys.fake.sceneEvents.length, 2);
  for (const { key, data: payload } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((t) => t.key === key);
    const allowed = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [name, value] of Object.entries(payload)) {
      assert.ok(allowed.includes(name), `data.${name} is not declared, the core would drop it`);
      assert.ok(value === null || typeof value !== 'object');
    }
  }
});
