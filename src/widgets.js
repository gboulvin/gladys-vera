// -----------------------------------------------------------------------------
// Dashboard widget: the state of the Vera hub at a glance, plus one button per
// scene (the first few). The content is declarative (`status`, `button`...):
// the core renders it with its own theme and translations.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS, createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'widgets' });

export const HUB_STATUS_WIDGET = 'hub_status';

// Keys of the `button` actions the content declares.
// Each button needs its own key: one `run_scene_<n>` per scene.
const RUN_SCENE_PREFIX = 'run_scene_';

// A dashboard tile stays small: only the first scenes get a button.
const MAX_SCENE_BUTTONS = 4;

const text = (en, fr, de, es) => ({ en, fr, de, es });

const LABELS = {
  hub: text('Hub', 'Box', 'Hub', 'Hub'),
  noHost: text('No address set', 'Adresse non définie', 'Keine Adresse', 'Sin dirección'),
  online: text('Connected', 'Connectée', 'Verbunden', 'Conectado'),
  offline: text('Unreachable', 'Injoignable', 'Nicht erreichbar', 'Inaccesible'),
  devices: text('Devices', 'Appareils', 'Geräte', 'Dispositivos'),
  lights: text(
    'Lights and plugs on',
    'Lumières et prises allumées',
    'Lichter und Steckdosen an',
    'Luces y enchufes encendidos',
  ),
  locks: text(
    'Locks locked',
    'Serrures verrouillées',
    'Schlösser verriegelt',
    'Cerraduras cerradas',
  ),
  sensors: text(
    'Sensors tripped',
    'Capteurs déclenchés',
    'Sensoren ausgelöst',
    'Sensores activados',
  ),
};

export const WIDGETS = {
  [HUB_STATUS_WIDGET]: {
    async get(hub) {
      logger.debug(`onWidgetGet <- ${HUB_STATUS_WIDGET}`);
      // Read the hub when nothing was read yet; an unreachable hub is shown
      // as such rather than failing the widget.
      if (hub.entities.length === 0 && hub.config.host) {
        await hub.sync().catch(() => {});
      }
      if (!hub.reachable) {
        return {
          ttl_seconds: 30,
          components: [
            {
              type: 'status',
              items: [
                {
                  label: LABELS.hub,
                  icon: 'wifi-off',
                  value: hub.config.host ? LABELS.offline : LABELS.noHost,
                  color: WIDGET_COLORS.DANGER,
                },
              ],
            },
          ],
        };
      }
      const summary = hub.summary();
      const components = [
        {
          type: 'status',
          items: [
            {
              label: LABELS.hub,
              icon: 'wifi',
              value: summary.model ? `${LABELS.online.en} (${summary.model})` : LABELS.online,
              color: WIDGET_COLORS.SUCCESS,
            },
            {
              label: LABELS.devices,
              icon: 'cpu',
              value: String(summary.devices),
              color: WIDGET_COLORS.NEUTRAL,
            },
            {
              label: LABELS.lights,
              icon: 'zap',
              value: String(summary.lightsOn),
              color: WIDGET_COLORS.NEUTRAL,
            },
            {
              label: LABELS.locks,
              icon: 'lock',
              value: `${summary.locksLocked}/${summary.locks}`,
              color:
                summary.locksLocked === summary.locks
                  ? WIDGET_COLORS.SUCCESS
                  : WIDGET_COLORS.WARNING,
            },
            {
              label: LABELS.sensors,
              icon: 'activity',
              value: String(summary.sensorsTripped),
              color: summary.sensorsTripped > 0 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
            },
          ],
        },
      ];
      // `params` are declared HERE and sent back as-is: the action handler
      // never trusts user input (a dashboard can hang on a public wall).
      for (const scene of summary.scenes.slice(0, MAX_SCENE_BUTTONS)) {
        components.push({
          type: 'button',
          label: String(scene.name).slice(0, 40),
          icon: 'play',
          style: 'secondary',
          action: { key: `${RUN_SCENE_PREFIX}${scene.id}`, params: { scene: String(scene.id) } },
        });
      }
      return { ttl_seconds: 30, components };
    },

    async action(hub, { actionKey, params }) {
      logger.info(`onWidgetAction <- ${HUB_STATUS_WIDGET}.${actionKey}`);
      if (actionKey.startsWith(RUN_SCENE_PREFIX)) {
        const scene = await hub.runScene(params.scene);
        return text(
          `Scene "${scene.name}" started`,
          `Scène « ${scene.name} » lancée`,
          `Szene „${scene.name}“ gestartet`,
          `Escena «${scene.name}» iniciada`,
        );
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};
