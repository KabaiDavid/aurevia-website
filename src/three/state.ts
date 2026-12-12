/**
 * State shared between the hero's DOM layer and the 3D stage. Plain mutable
 * data read every frame — kept free of three.js so the hero can import it
 * without pulling the 3D bundle into the main chunk.
 */
export interface StageState {
  /** Pointer relative to the stage anchor: (0, 0) at its centre, ±1 at its edge. */
  px: number;
  py: number;
  /** True while a pointer moves over the hero. */
  pointer: boolean;
  /** 0 → 1 as the hero scrolls out of view. */
  exit: number;
  /** performance.now() when the page was revealed; 0 until then. */
  enteredAt: number;
}

export const createStageState = (): StageState => ({ px: 0, py: 0, pointer: false, exit: 0, enteredAt: 0 });

/** Dimensions of the object, in world units. The stage frames `RADIUS` to the anchor. */
export const RADIUS = 2.84;
