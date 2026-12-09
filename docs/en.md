# Vera

Control your Vera Z-Wave hub from Gladys: lights, plugs, sensors, locks, thermostats and scenes. Everything stays on your local network: no account, no cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Vera** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

- **Hub address**: the IP address or hostname of your Vera hub (give it a fixed address in your router).
- **Port**: 3480 on every Vera hub.
- **Hub temperature unit**: the unit set in the Vera settings. Gladys receives Celsius.
- **Refresh interval**: how often the hub is read (30 s by default, 5 s minimum).

Save, then use **Test the connection to the hub**. Open the integration's device list to add the devices found.

## Usage

| Vera device                         | In Gladys                                    |
| ----------------------------------- | -------------------------------------------- |
| Dimmer                              | Light: on/off, brightness, power             |
| Switch / plug                       | Switch: on/off, power and energy if reported |
| Motion, door or window sensor       | Motion or opening sensor                     |
| Lock                                | Lock (locked = 1)                            |
| Thermostat                          | Temperature and target temperature           |
| Temperature, humidity, light sensor | Matching sensor                              |
| Scene                               | Switch: turning it on runs the scene         |

The battery level is added when the hub reports it. The hub is read periodically; commands apply immediately.

## Scenes and dashboards

**Triggers**: _Sensor tripped_ (motion, door or window sensor, filter by device) and _Lock changed_ (filter by device and new state).

**Actions**: _Run a Vera scene_ (by name or number) and _Refresh from the Vera hub_.

**Widget**: _Vera hub_ shows the connection, the lights on, the locked locks, the tripped sensors and a button for the first scenes.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-vera/issues).
