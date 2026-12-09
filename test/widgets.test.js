import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createHub } from '../src/hub.js';
import { HUB_STATUS_WIDGET, WIDGETS } from '../src/widgets.js';
import { fakeHub } from './fixtures.js';

const widget = WIDGETS[HUB_STATUS_WIDGET];

const setup = (host = '192.168.1.50') => {
  const gladys = createFakeGladys();
  const { fetchImpl, calls } = fakeHub();
  const hub = createHub(gladys, { fetchImpl });
  hub.configure({ host });
  return { hub, calls };
};

test('the hub_status content is rendered exactly as sent', async () => {
  const { hub } = setup();
  const content = await widget.get(hub);
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.ok(status.items.length >= 4);
});

test('one button per scene, each declaring its own params', async () => {
  const { hub } = setup();
  const buttons = (await widget.get(hub)).components.filter((c) => c.type === 'button');
  assert.deepEqual(
    buttons.map((b) => b.action.params.scene),
    ['11', '12'],
  );
});

test('a button action runs the scene and answers a short toast', async () => {
  const { hub, calls } = setup();
  await widget.get(hub);
  const message = await widget.action(hub, { actionKey: 'run_scene_12', params: { scene: '12' } });
  assert.equal(calls.at(-1).searchParams.get('SceneNum'), '12');
  assert.match(message.en, /Movie/);
  await assert.rejects(() => widget.action(hub, { actionKey: 'nope', params: {} }));
});

test('an unreachable or unconfigured hub still renders a valid widget', async () => {
  const { hub } = setup('');
  const content = await widget.get(hub);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].items[0].color, 'danger');
});
