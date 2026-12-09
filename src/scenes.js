// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a Gladys scene. Each key
// is declared in the manifest `scene_actions`; the handler receives the
// resolved fields and returns the declared outputs.
// Scene TRIGGERS need no handler: src/hub.js fires them with publishSceneEvent.
// Never wire a scene action to the trigger of the same device, it would loop.
// -----------------------------------------------------------------------------

export const SCENE_ACTIONS = {
  // Run a scene defined on the Vera hub, by number or by name.
  async run_scene(hub, { fields }) {
    const scene = await hub.runScene(fields.scene);
    return { scene_name: String(scene.name) };
  },

  // Read the hub right now instead of waiting for the next periodic read.
  async refresh(hub) {
    const entities = await hub.sync({ discover: true });
    return { device_count: entities.filter((e) => e.type !== 'scene').length };
  },
};
