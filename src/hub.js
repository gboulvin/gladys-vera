// -----------------------------------------------------------------------------
// Runtime of the integration: keeps the Vera hub and Gladys in sync.
//
// One timer reads the hub (a single `sdata` request lists every device), then
// publishes the states that changed and fires the scene triggers. Gladys-side
// polling is not used: one request per device would hammer the hub.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import {
  VeraClient,
  VeraError,
  buildDevice,
  featuresOf,
  parseHub,
  readStates,
  sendCommand,
} from './vera.js';

const logger = createLogger({ name: 'hub' });

// Keys of the manifest `scene_triggers` this module fires.
export const TRIGGERS = { SENSOR_TRIPPED: 'sensor_tripped', LOCK_CHANGED: 'lock_changed' };

// Gladys accepts at most 100 states per publishStates request.
const MAX_STATES_PER_REQUEST = 100;

const text = (en, fr, de, es) => ({ en, fr, de, es });

export const MESSAGES = {
  noHost: text(
    'Enter the address of your Vera hub in the configuration.',
    'Indiquez l’adresse de votre box Vera dans la configuration.',
    'Geben Sie die Adresse Ihres Vera-Hubs in der Konfiguration ein.',
    'Indique la dirección de su hub Vera en la configuración.',
  ),
  unreachable: text(
    'The Vera hub does not answer, check its address and the network.',
    'La box Vera ne répond pas, vérifiez son adresse et le réseau.',
    'Der Vera-Hub antwortet nicht, prüfen Sie Adresse und Netzwerk.',
    'El hub Vera no responde, compruebe su dirección y la red.',
  ),
};

export function createHub(gladys, { fetchImpl } = {}) {
  let config = normalizeConfig();
  let client = null;
  let entities = [];
  let byDevice = new Map();
  // Last value seen per feature: publish only changes, detect transitions.
  let previous = new Map();
  let timer = null;
  let syncing = null;
  let reachable = null;
  let hubName = null;

  const hub = {
    get config() {
      return config;
    },
    get entities() {
      return entities;
    },
    get reachable() {
      return reachable;
    },

    configure(raw) {
      config = normalizeConfig(raw);
      client = config.host
        ? new VeraClient({ host: config.host, port: config.port, fetchImpl })
        : null;
      previous = new Map();
      reachable = null;
    },

    async reportStatus(ok, message) {
      if (reachable === ok) {
        return;
      }
      reachable = ok;
      await gladys.setConnectionStatus(ok, ok ? undefined : message).catch(() => {});
      gladys.requestWidgetRefresh('hub_status');
    },

    /** Read the hub, publish what changed, fire the triggers. */
    sync({ discover = false } = {}) {
      // Share one request between concurrent callers (timer, widget, scene).
      syncing ??= hub.doSync(discover).finally(() => {
        syncing = null;
      });
      return syncing;
    },

    async doSync(discover) {
      if (!client) {
        await hub.reportStatus(false, MESSAGES.noHost);
        throw new VeraError('No Vera hub address configured');
      }
      let sdata;
      try {
        sdata = await client.sdata();
      } catch (err) {
        await hub.reportStatus(false, MESSAGES.unreachable);
        throw err;
      }
      hubName = sdata.model ?? null;
      entities = parseHub(sdata);
      byDevice = new Map(entities.map((e) => [gladys.externalIds(e.type, e.platformId).device, e]));
      if (discover) {
        await gladys.publishDiscoveredDevices(entities.map((e) => buildDevice(gladys, e)));
      }
      await hub.publishChanges();
      await hub.reportStatus(true);
      return entities;
    },

    async publishChanges() {
      const changed = [];
      for (const entity of entities) {
        const ids = gladys.externalIds(entity.type, entity.platformId);
        for (const state of readStates(gladys, entity, config)) {
          const before = previous.get(state.device_feature_external_id);
          if (before === state.state) {
            continue;
          }
          previous.set(state.device_feature_external_id, state.state);
          changed.push(state);
          if (before !== undefined) {
            await hub.fireTriggers(entity, ids, state);
          }
        }
      }
      for (let i = 0; i < changed.length; i += MAX_STATES_PER_REQUEST) {
        await gladys.publishStates(changed.slice(i, i + MAX_STATES_PER_REQUEST));
      }
    },

    // Only transitions fire: the first read after a start is never an event.
    async fireTriggers(entity, ids, { device_feature_external_id: featureId, state }) {
      const isTrip =
        (entity.type === 'motion' || entity.type === 'opening') &&
        featureId === ids.feature('tripped') &&
        state === 1;
      const isLock = entity.type === 'lock' && featureId === ids.feature('locked');
      try {
        if (isTrip) {
          await gladys.publishSceneEvent(TRIGGERS.SENSOR_TRIPPED, {
            device: ids.device,
            name: String(entity.name),
            kind: entity.type,
          });
        } else if (isLock) {
          await gladys.publishSceneEvent(TRIGGERS.LOCK_CHANGED, {
            device: ids.device,
            name: String(entity.name),
            state: state === 1 ? 'locked' : 'unlocked',
          });
        }
      } catch (err) {
        logger.error('Publishing a scene event failed', err);
      }
    },

    async setValue(device, feature, value) {
      if (!client) {
        throw new VeraError('No Vera hub address configured');
      }
      const entity = byDevice.get(device.external_id);
      if (!entity) {
        throw new VeraError(`Unknown device ${device.external_id}`);
      }
      const ids = gladys.externalIds(entity.type, entity.platformId);
      const spec = featuresOf(entity).find((f) => ids.feature(f.key) === feature.external_id);
      if (!spec) {
        throw new VeraError(`Unknown feature ${feature.external_id}`);
      }
      await sendCommand(client, entity, spec.key, value, config);
      // The hub confirms on its next read: reflect the command right now. A
      // scene is momentary, its switch falls back to off.
      const shown = entity.type === 'scene' ? 0 : value;
      previous.set(feature.external_id, shown);
      await gladys.publishState(feature.external_id, shown);
    },

    /** Run a hub scene designated by its number or its name. */
    async runScene(reference) {
      if (!client) {
        throw new VeraError('No Vera hub address configured');
      }
      if (entities.length === 0) {
        await hub.sync();
      }
      const wanted = String(reference).trim().toLowerCase();
      const scene = entities.find(
        (e) =>
          e.type === 'scene' &&
          (String(e.id) === wanted || String(e.name).toLowerCase() === wanted),
      );
      if (!scene) {
        throw new VeraError(`Unknown scene "${reference}"`);
      }
      await client.runScene(scene.id);
      return scene;
    },

    summary() {
      const ofType = (...types) => entities.filter((e) => types.includes(e.type));
      const on = (e) => Number(e.raw.status) === 1;
      return {
        model: hubName,
        devices: entities.filter((e) => e.type !== 'scene').length,
        scenes: ofType('scene'),
        lightsOn: ofType('dimmer', 'switch').filter(on).length,
        locksLocked: ofType('lock').filter((e) => Number(e.raw.locked) === 1).length,
        locks: ofType('lock').length,
        sensorsTripped: ofType('motion', 'opening').filter((e) => Number(e.raw.tripped) === 1)
          .length,
      };
    },

    start() {
      hub.stop();
      timer = setInterval(() => {
        hub.sync().catch((err) => logger.warn(`Vera read failed: ${err.message}`));
      }, config.poll_frequency * 1000);
      timer.unref?.();
    },

    stop() {
      clearInterval(timer);
      timer = null;
    },
  };
  return hub;
}
