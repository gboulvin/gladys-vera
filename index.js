// -----------------------------------------------------------------------------
// Entry point: wires the SDK to the Vera hub runtime (src/hub.js). It holds no
// hub logic of its own. Handlers are registered BEFORE connect().
//
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the environment by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createHub } from './src/hub.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS } from './src/widgets.js';

const gladys = new GladysIntegration();
const hub = createHub(gladys);

// Discovery: read the hub and publish every device and scene it knows.
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> reading the Vera hub');
  await hub.sync({ discover: true });
});

// Command: the user acts on a controllable feature. A throw is acked as failed.
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await hub.setValue(device, feature, value);
});

// Configuration screen button: check the connection to the hub.
gladys.onAction('test_connection', async () => {
  const entities = await hub.sync();
  const count = entities.filter((e) => e.type !== 'scene').length;
  const scenes = entities.length - count;
  return {
    en: `Vera hub reached: ${count} devices and ${scenes} scenes found.`,
    fr: `Box Vera joignable : ${count} appareils et ${scenes} scènes trouvés.`,
    de: `Vera-Hub erreicht: ${count} Geräte und ${scenes} Szenen gefunden.`,
    es: `Hub Vera alcanzado: ${count} dispositivos y ${scenes} escenas encontrados.`,
  };
});

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(hub, { fields }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(hub, request));
  gladys.onWidgetAction(widgetKey, (actionKey, params) =>
    widget.action(hub, { actionKey, params }),
  );
}

// New configuration: reconnect to the (possibly new) hub and republish.
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  hub.configure(newConfig);
  hub.start();
  await hub
    .sync({ discover: true })
    .catch((err) => logger.warn(`Vera read failed: ${err.message}`));
});

gladys.on('connected', async () => {
  try {
    hub.configure(await gladys.getConfig());
    hub.start();
    await hub
      .sync({ discover: true })
      .catch((err) => logger.warn(`Vera read failed: ${err.message}`));
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
});

gladys.on('disconnected', () => hub.stop());

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  hub.stop();
});

logger.info('Starting the Vera integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
