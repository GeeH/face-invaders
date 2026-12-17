// The game always runs at 1920×1080 and is scaled to fit the browser source,
// so positions, speeds and balance behave the same whatever size OBS uses.
export const WIDTH = 1920;
export const HEIGHT = 1080;

// How big the ship, its shots and the rocks are drawn, relative to their
// textures. Smaller fits more action on screen (#84).
export const SPRITE_SCALE = 0.65;

// Pixels per second.
export const BULLET_SPEED = 1100;

// Enemies closer than this to the centre have reached the base.
export const BASE_RADIUS = 70 * SPRITE_SCALE;
