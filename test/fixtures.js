// Shared test data: a small Vera `sdata` document and a fake `fetch` standing
// in for the hub. Tests never touch the network.

export const SDATA = {
  serial_number: '45001234',
  model: 'Vera Plus',
  devices: [
    { id: 1, name: 'Hallway light', category: 2, status: '1', level: '60', watts: '12' },
    { id: 2, name: 'Coffee plug', category: 3, status: '0', watts: '0', kwh: '4.2' },
    { id: 3, name: 'Hall motion', category: 4, subcategory: 3, tripped: '0', batterylevel: '88' },
    { id: 4, name: 'Front door', category: 4, subcategory: 1, tripped: '0' },
    { id: 5, name: 'Living thermostat', category: 5, temperature: '68', setpoint: '70' },
    { id: 6, name: 'Front lock', category: 7, locked: '1', batterylevel: '70' },
    { id: 7, name: 'Humidity', category: 16, humidity: '45' },
    { id: 8, name: 'Outside temperature', category: 17, temperature: '50' },
    { id: 9, name: 'Lux', category: 18, light: '30' },
    { id: 10, name: 'The controller', category: 1 },
  ],
  scenes: [
    { id: 11, name: 'Good night', active: 0 },
    { id: 12, name: 'Movie', active: 0 },
  ],
};

/** A fake fetch serving `data` and recording every requested URL. */
export function fakeHub(data = structuredClone(SDATA)) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(new URL(url));
    return {
      ok: true,
      status: 200,
      json: async () => data,
      text: async () => 'OK',
    };
  };
  return { data, calls, fetchImpl };
}
