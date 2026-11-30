import { engine, Name, VisibilityComponent, MeshCollider, MeshRenderer } from '@dcl/sdk/ecs'

// Hides the Light_1 ... Light_9 boxes when the scene runs (play mode / in-world).
// They stay visible in the Creator Hub editor, where this code does not run, so you
// can still select and move them. Their lights keep shining.
// Any entity whose name starts with "Light_" is hidden, so new copies are covered too.
// The box collider is removed as well, so players never bump into an invisible box.
const LIGHT_BOX_PREFIX = 'Light_'

export function hideLightBoxes() {
  for (const [entity, name] of engine.getEntitiesWith(Name)) {
    if (!name.value.startsWith(LIGHT_BOX_PREFIX)) continue
    VisibilityComponent.createOrReplace(entity, { visible: false })
    MeshCollider.deleteFrom(entity)
  }
}

// Walls_1 ... Walls_22: the boundary walls around the platform are invisible when the scene runs,
// but KEEP their collider, so players still can't walk off the edge. The box mesh is removed (not just
// hidden), so nothing of it can ever show. Visible in the Creator Hub editor as before.
// Any entity whose name starts with "Walls_" is covered, so new copies work too.
const WALL_PREFIX = 'Walls_'

export function hideWalls() {
  for (const [entity, name] of engine.getEntitiesWith(Name)) {
    if (!name.value.startsWith(WALL_PREFIX)) continue
    MeshRenderer.deleteFrom(entity)
    VisibilityComponent.createOrReplace(entity, { visible: false })
  }
}
