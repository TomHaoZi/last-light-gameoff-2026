// Coordinates are indices into the existing paved block grid, rotated about
// the kerb centre. The plant sits off the playable building on every side.
export const districts = [
  ['Reservoir', -2, -2, 0.0, 1],
  ['DistrictBoilers', 0, -3, 0, 1],
  ['TowerCrane', -3, 0, 1.81, 0.86],
  ['Reservoir', 0, 3, Math.PI, 0.91],
  ['TowerCrane', 2, 2, -2.92, 1],
  ['DistrictBoilers', 3, 0, -Math.PI / 2, 0.873]
];
export function underPlant(name, x, z, cx, cz) {
  return (
    (name === 'CityPublicSquare' || name === 'CityLowRise' || name === 'CityServiceYard') &&
    districts.some(([, i, j]) => Math.abs(x - cx - i * 12) < 0.001 && Math.abs(z - cz - j * 12) < 0.001)
  );
}
