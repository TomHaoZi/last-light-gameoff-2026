import { bakeSurfaces } from './surface-bake.js';

self.onmessage = ({ data: { key, palette, theme } }) => {
  const maps = bakeSurfaces(theme, palette);
  const move = maps.flatMap(({ albedo, normals, packed }) => [albedo.buffer, normals.buffer, packed.buffer]);
  self.postMessage({ key, maps }, move);
};
