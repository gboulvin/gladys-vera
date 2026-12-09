// -----------------------------------------------------------------------------
// Vera hub client and device model.
//
// A Vera (Z-Wave) hub runs Luup and exposes an HTTP API on the local network
// (port 3480): `sdata` lists every device and scene with its state, `action`
// runs a UPnP service action. No account, no cloud: the hub is reached on the
// LAN only.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORY,
  DEVICE_FEATURE_TYPES as TYPE,
  DEVICE_FEATURE_UNITS as UNIT,
} from '@gladysassistant/integration-sdk';

const REQUEST_TIMEOUT_MS = 8000;

// Luup service ids and actions.
const SERVICE = {
  SWITCH: 'urn:upnp-org:serviceId:SwitchPower1',
  DIMMING: 'urn:upnp-org:serviceId:Dimming1',
  LOCK: 'urn:micasaverde-com:serviceId:DoorLock1',
  SETPOINT: 'urn:upnp-org:serviceId:TemperatureSetpoint1',
  GATEWAY: 'urn:micasaverde-com:serviceId:HomeAutomationGateway1',
};

// Vera device categories we map to Gladys devices.
const VERA_CATEGORY = {
  DIMMER: 2,
  SWITCH: 3,
  SENSOR: 4,
  THERMOSTAT: 5,
  LOCK: 7,
  HUMIDITY: 16,
  TEMPERATURE: 17,
  LIGHT: 18,
};
// Subcategory of a category-4 sensor that is a motion detector.
const MOTION_SUBCATEGORY = 3;

export class VeraError extends Error {}

/** Minimal client of the Luup HTTP API. `fetchImpl` is injected in tests. */
export class VeraClient {
  constructor({ host, port = 3480, fetchImpl = globalThis.fetch }) {
    this.baseUrl = `http://${host}:${port}/data_request`;
    this.fetchImpl = fetchImpl;
  }

  async request(params, { json }) {
    const url = `${this.baseUrl}?${new URLSearchParams(params)}`;
    let response;
    try {
      response = await this.fetchImpl(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch (err) {
      throw new VeraError(`Vera hub unreachable: ${err.message}`);
    }
    if (!response.ok) {
      throw new VeraError(`Vera hub answered HTTP ${response.status}`);
    }
    if (!json) {
      return response.text();
    }
    try {
      return await response.json();
    } catch {
      throw new VeraError('Vera hub returned an invalid answer');
    }
  }

  /** Every device and scene of the hub, as the raw `sdata` document. */
  async sdata() {
    const data = await this.request({ id: 'sdata', output_format: 'json' }, { json: true });
    if (!data || !Array.isArray(data.devices)) {
      throw new VeraError('Vera hub returned an unexpected sdata document');
    }
    return data;
  }

  /** Run a Luup service action on a device. */
  action(deviceNum, serviceId, action, args = {}) {
    return this.request(
      { id: 'action', DeviceNum: String(deviceNum), serviceId, action, ...args },
      { json: false },
    );
  }

  /** Run a hub scene. */
  runScene(sceneNum) {
    return this.request(
      { id: 'action', serviceId: SERVICE.GATEWAY, action: 'RunScene', SceneNum: String(sceneNum) },
      { json: false },
    );
  }
}

const num = (value) => {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const toCelsius = (value, config) => {
  const parsed = num(value);
  if (parsed === null) {
    return null;
  }
  const celsius = config.temperature_unit === 'fahrenheit' ? ((parsed - 32) * 5) / 9 : parsed;
  return Math.round(celsius * 10) / 10;
};

const fromCelsius = (value, config) =>
  config.temperature_unit === 'fahrenheit' ? Math.round((value * 9) / 5 + 32) : value;

const clampPercent = (value) => Math.max(0, Math.min(100, Math.round(value)));

// Feature specs. `read(raw, config)` gives the number to publish (or null when
// the hub does not report it); `command(value, config)` gives the Luup action
// for a controllable feature.
const spec = (key, name, category, type, extra) => ({
  key,
  name,
  category,
  type,
  min: 0,
  max: 1,
  read_only: true,
  has_feedback: false,
  keep_history: true,
  ...extra,
});

const ON_OFF = spec('on-off', 'On/Off', CATEGORY.SWITCH, TYPE.SWITCH.BINARY, {
  read_only: false,
  has_feedback: true,
  read: (raw) => (num(raw.status) === null ? null : Number(num(raw.status) === 1)),
  command: (value) => ({
    serviceId: SERVICE.SWITCH,
    action: 'SetTarget',
    args: { newTargetValue: value ? '1' : '0' },
  }),
});

const LIGHT_ON_OFF = {
  ...ON_OFF,
  category: CATEGORY.LIGHT,
  type: TYPE.LIGHT.BINARY,
};

const BRIGHTNESS = spec('brightness', 'Brightness', CATEGORY.LIGHT, TYPE.LIGHT.BRIGHTNESS, {
  max: 100,
  unit: UNIT.PERCENT,
  read_only: false,
  has_feedback: true,
  read: (raw) => num(raw.level),
  command: (value) => ({
    serviceId: SERVICE.DIMMING,
    action: 'SetLoadLevelTarget',
    args: { newLoadlevelTarget: String(clampPercent(value)) },
  }),
});

const POWER = spec('power', 'Power', CATEGORY.ENERGY_SENSOR, TYPE.ENERGY_SENSOR.POWER, {
  optional: true,
  max: 10000,
  unit: UNIT.WATT,
  read: (raw) => num(raw.watts),
});

const ENERGY = spec('energy', 'Energy', CATEGORY.ENERGY_SENSOR, TYPE.ENERGY_SENSOR.ENERGY, {
  optional: true,
  max: 1000000,
  unit: UNIT.KILOWATT_HOUR,
  read: (raw) => num(raw.kwh),
});

const BATTERY = spec('battery', 'Battery', CATEGORY.BATTERY, TYPE.BATTERY.INTEGER, {
  optional: true,
  max: 100,
  unit: UNIT.PERCENT,
  read: (raw) => num(raw.batterylevel),
});

const TEMPERATURE = (read) =>
  spec('temperature', 'Temperature', CATEGORY.TEMPERATURE_SENSOR, TYPE.SENSOR.DECIMAL, {
    min: -50,
    max: 100,
    unit: UNIT.CELSIUS,
    read,
  });

const FEATURES_BY_KIND = {
  dimmer: [LIGHT_ON_OFF, BRIGHTNESS, POWER, BATTERY],
  light: [LIGHT_ON_OFF, POWER, BATTERY],
  switch: [ON_OFF, POWER, ENERGY, BATTERY],
  motion: [
    spec('tripped', 'Motion', CATEGORY.MOTION_SENSOR, TYPE.SENSOR.BINARY, {
      read: (raw) => (num(raw.tripped) === null ? null : Number(num(raw.tripped) === 1)),
    }),
    BATTERY,
  ],
  opening: [
    spec('tripped', 'Opening', CATEGORY.OPENING_SENSOR, TYPE.SENSOR.BINARY, {
      read: (raw) => (num(raw.tripped) === null ? null : Number(num(raw.tripped) === 1)),
    }),
    BATTERY,
  ],
  lock: [
    spec('locked', 'Lock', CATEGORY.LOCK, TYPE.LOCK.BINARY, {
      read_only: false,
      has_feedback: true,
      read: (raw) => (num(raw.locked) === null ? null : Number(num(raw.locked) === 1)),
      command: (value) => ({
        serviceId: SERVICE.LOCK,
        action: 'SetTarget',
        args: { newTargetValue: value ? '1' : '0' },
      }),
    }),
    BATTERY,
  ],
  thermostat: [
    TEMPERATURE((raw, config) => toCelsius(raw.temperature, config)),
    spec(
      'setpoint',
      'Target temperature',
      CATEGORY.THERMOSTAT,
      TYPE.THERMOSTAT.TARGET_TEMPERATURE,
      {
        min: 5,
        max: 35,
        unit: UNIT.CELSIUS,
        read_only: false,
        has_feedback: true,
        read: (raw, config) => toCelsius(raw.setpoint ?? raw.heatsp, config),
        command: (value, config) => ({
          serviceId: SERVICE.SETPOINT,
          action: 'SetCurrentSetpoint',
          args: { NewCurrentSetpoint: String(fromCelsius(value, config)) },
        }),
      },
    ),
    BATTERY,
  ],
  temperature: [TEMPERATURE((raw, config) => toCelsius(raw.temperature, config)), BATTERY],
  humidity: [
    spec('humidity', 'Humidity', CATEGORY.HUMIDITY_SENSOR, TYPE.SENSOR.INTEGER, {
      max: 100,
      unit: UNIT.PERCENT,
      read: (raw) => num(raw.humidity),
    }),
    BATTERY,
  ],
  light_sensor: [
    spec('light', 'Light level', CATEGORY.LIGHT_SENSOR, TYPE.SENSOR.DECIMAL, {
      max: 100,
      unit: UNIT.PERCENT,
      read: (raw) => num(raw.light),
    }),
    BATTERY,
  ],
};

// Scenes are exposed as a switch: turning it on runs the scene.
const SCENE_ON_OFF = spec('active', 'Run scene', CATEGORY.SWITCH, TYPE.SWITCH.BINARY, {
  read_only: false,
  has_feedback: true,
  keep_history: false,
  read: (raw) => Number(num(raw.active) === 1),
});

/** Gladys-side kind of a raw Vera device, or null when unsupported. */
export function kindOf(raw) {
  switch (Number(raw.category)) {
    case VERA_CATEGORY.DIMMER:
      return 'dimmer';
    case VERA_CATEGORY.SWITCH:
      return 'switch';
    case VERA_CATEGORY.SENSOR:
      return Number(raw.subcategory) === MOTION_SUBCATEGORY ? 'motion' : 'opening';
    case VERA_CATEGORY.THERMOSTAT:
      return 'thermostat';
    case VERA_CATEGORY.LOCK:
      return 'lock';
    case VERA_CATEGORY.HUMIDITY:
      return 'humidity';
    case VERA_CATEGORY.TEMPERATURE:
      return 'temperature';
    case VERA_CATEGORY.LIGHT:
      return 'light_sensor';
    default:
      return null;
  }
}

/**
 * Turn an sdata document into the entities this integration manages.
 * `platformId` embeds the hub serial: device numbers are only unique per hub.
 */
export function parseHub(sdata) {
  const hub = String(sdata.serial_number ?? 'vera');
  const entities = [];
  for (const raw of sdata.devices) {
    const kind = kindOf(raw);
    if (kind) {
      entities.push({
        type: kind,
        id: raw.id,
        name: raw.name,
        raw,
        platformId: `${hub}-${raw.id}`,
      });
    }
  }
  for (const raw of sdata.scenes ?? []) {
    entities.push({
      type: 'scene',
      id: raw.id,
      name: raw.name,
      raw,
      platformId: `${hub}-scene-${raw.id}`,
    });
  }
  return entities;
}

export const featuresOf = (entity) =>
  entity.type === 'scene' ? [SCENE_ON_OFF] : FEATURES_BY_KIND[entity.type];

const NO_CONFIG = { temperature_unit: 'celsius' };

const publicSpec = (feature) => {
  const copy = { ...feature };
  for (const internal of ['read', 'command', 'optional']) {
    delete copy[internal];
  }
  return copy;
};

/** Discovery payload of an entity. */
export function buildDevice(gladys, entity) {
  const ids = gladys.externalIds(entity.type, entity.platformId);
  return {
    name: String(entity.name ?? `Vera ${entity.id}`),
    external_id: ids.device,
    model: entity.type === 'scene' ? 'Vera scene' : `Vera ${entity.type}`,
    features: featuresOf(entity)
      // Optional features (power, battery...) only exist when the hub reports them.
      .filter((feature) => !feature.optional || feature.read(entity.raw, NO_CONFIG) !== null)
      .map((feature) => ({ ...publicSpec(feature), external_id: ids.feature(feature.key) })),
  };
}

/** `{ device_feature_external_id, state }` of every feature the hub reports for an entity. */
export function readStates(gladys, entity, config) {
  const ids = gladys.externalIds(entity.type, entity.platformId);
  const states = [];
  for (const feature of featuresOf(entity)) {
    const state = feature.read(entity.raw, config);
    if (state !== null) {
      states.push({ device_feature_external_id: ids.feature(feature.key), state });
    }
  }
  return states;
}

/** Run a user command on the hub. */
export async function sendCommand(client, entity, featureKey, value, config) {
  if (entity.type === 'scene') {
    if (value) {
      await client.runScene(entity.id);
    }
    return;
  }
  const feature = featuresOf(entity).find((candidate) => candidate.key === featureKey);
  if (!feature?.command) {
    throw new VeraError(`Feature ${featureKey} cannot be controlled`);
  }
  const { serviceId, action, args } = feature.command(value, config);
  await client.action(entity.id, serviceId, action, args);
}
