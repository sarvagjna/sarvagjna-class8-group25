import { BaseTileType, CityTile, GRID_SIZE, ScenarioDefinition } from '../types/sim';

function hashSeed(x: number, z: number, salt: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makeGrid(
  builder: (x: number, z: number) => { baseType: BaseTileType; heightLevel: number },
  salt: number
): CityTile[] {
  const grid: CityTile[] = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const { baseType, heightLevel } = builder(x, z);
      grid.push({
        x,
        z,
        baseType,
        heightLevel,
        seed: hashSeed(x, z, salt),
        intervention: null,
      });
    }
  }
  return grid;
}

const downtownGrid = makeGrid((x, z) => {
  const isRoadH = z === 3 || z === 8;
  const isRoadV = x === 3 || x === 8;
  if (isRoadH && isRoadV) return { baseType: 'road_cross', heightLevel: 0 };
  if (isRoadH) return { baseType: 'road_h', heightLevel: 0 };
  if (isRoadV) return { baseType: 'road_v', heightLevel: 0 };

  // Central urban canyon skyscrapers
  if (x >= 4 && x <= 7 && z >= 4 && z <= 7) {
    if (x === 5 && z === 6) return { baseType: 'plaza', heightLevel: 0 };
    if (x === 6 && z === 5) return { baseType: 'parking', heightLevel: 0 };
    const tall = (x === 4 && z === 4) || (x === 7 && z === 4) || (x === 5 && z === 5) || (x === 6 && z === 6);
    return { baseType: 'building_high', heightLevel: tall ? 6 : 5 };
  }

  // Edge small park
  if ((x === 0 && z === 11) || (x === 1 && z === 11)) {
    return { baseType: 'park_base', heightLevel: 0 };
  }

  // Exposed surface parking hotspots
  if ((x === 1 && z === 5) || (x === 2 && z === 5) || (x === 10 && z === 1) || (x === 10 && z === 2) || (x === 10 && z === 6)) {
    return { baseType: 'parking', heightLevel: 0 };
  }

  // Open plazas
  if ((x === 6 && z === 10) || (x === 5 && z === 1) || (x === 1 && z === 10)) {
    return { baseType: 'plaza', heightLevel: 0 };
  }

  // Dense mid-rise ring
  const distCenter = Math.hypot(x - 5.5, z - 5.5);
  if (distCenter < 4.5) {
    return {
      baseType: hashSeed(x, z, 11) > 0.45 ? 'building_mid' : 'building_high',
      heightLevel: hashSeed(x, z, 12) > 0.5 ? 4 : 3,
    };
  }

  if (hashSeed(x, z, 13) > 0.65) {
    return { baseType: 'building_low', heightLevel: 2 };
  }
  return { baseType: 'building_mid', heightLevel: 3 };
}, 1);

const industrialGrid = makeGrid((x, z) => {
  const isRoadH = z === 2 || z === 6 || z === 10;
  const isRoadV = x === 5;
  if (isRoadH && isRoadV) return { baseType: 'road_cross', heightLevel: 0 };
  if (isRoadH) return { baseType: 'road_h', heightLevel: 0 };
  if (isRoadV) return { baseType: 'road_v', heightLevel: 0 };

  // Massive freight parking & asphalt yards
  if (
    (x >= 1 && x <= 3 && z === 4) ||
    (x >= 7 && x <= 9 && z === 4) ||
    (x === 4 && z >= 7 && z <= 9) ||
    (x >= 7 && x <= 8 && z === 8) ||
    (x === 10 && z === 8) ||
    (x === 2 && z === 11)
  ) {
    return { baseType: 'parking', heightLevel: 0 };
  }

  // Concrete staging plazas
  if ((x === 1 && z === 1) || (x === 10 && z === 1) || (x === 1 && z === 8) || (x === 6 && z === 11)) {
    return { baseType: 'plaza', heightLevel: 0 };
  }

  // Narrow drainage canal corner
  if (x === 11 && z >= 9 && z <= 11) {
    return { baseType: 'water_base', heightLevel: 0 };
  }

  // Industrial warehouses
  if (z >= 3 && z <= 9) {
    return {
      baseType: 'industrial',
      heightLevel: hashSeed(x, z, 21) > 0.4 ? 2 : 1,
    };
  }

  // Mixed utility / low-rise office edge
  return {
    baseType: hashSeed(x, z, 22) > 0.45 ? 'industrial' : 'building_low',
    heightLevel: hashSeed(x, z, 23) > 0.5 ? 2 : 1,
  };
}, 2);

const suburbanGrid = makeGrid((x, z) => {
  const isRoadH = z === 4 || z === 9;
  const isRoadV = x === 3 || x === 7;
  if (isRoadH && isRoadV) return { baseType: 'road_cross', heightLevel: 0 };
  if (isRoadH) return { baseType: 'road_h', heightLevel: 0 };
  if (isRoadV) return { baseType: 'road_v', heightLevel: 0 };

  // Strip mall heat-pocket parking lot in the center
  if (x >= 4 && x <= 6 && (z === 5 || z === 6)) {
    return { baseType: 'parking', heightLevel: 0 };
  }
  if (x >= 4 && x <= 6 && z === 7) {
    return { baseType: 'building_mid', heightLevel: 2 };
  }
  if (x >= 4 && x <= 6 && z === 8) {
    return { baseType: 'plaza', heightLevel: 0 };
  }

  // Existing neighborhood green strips
  if ((x === 0 && z === 0) || (x === 1 && z === 0) || (x === 11 && z === 11) || (x === 10 && z === 11)) {
    return { baseType: 'park_base', heightLevel: 0 };
  }

  // Additional suburban parking pads & plazas
  if ((x === 9 && z === 6) || (x === 10 && z === 6) || (x === 1 && z === 6) || (x === 5 && z === 2)) {
    return { baseType: 'parking', heightLevel: 0 };
  }
  if ((x === 2 && z === 2) || (x === 9 && z === 2) || (x === 1 && z === 10)) {
    return { baseType: 'plaza', heightLevel: 0 };
  }

  // Low-rise residential homes
  return {
    baseType: 'building_low',
    heightLevel: hashSeed(x, z, 31) > 0.55 ? 2 : 1,
  };
}, 3);

const coastalGrid = makeGrid((x, z) => {
  // Bay shoreline on the right edge (x === 10 or 11)
  if (x === 11 || (x === 10 && z >= 2 && z <= 9)) {
    return { baseType: 'water_base', heightLevel: 0 };
  }

  // Waterfront promenade plaza
  if ((x === 10 && (z <= 1 || z >= 10)) || (x === 9 && z >= 2 && z <= 9)) {
    if (z === 4 || z === 8) return { baseType: 'road_h', heightLevel: 0 };
    return { baseType: 'plaza', heightLevel: 0 };
  }

  const isRoadH = z === 4 || z === 8;
  const isRoadV = x === 4 || x === 7;
  if (isRoadH && isRoadV) return { baseType: 'road_cross', heightLevel: 0 };
  if (isRoadH) return { baseType: 'road_h', heightLevel: 0 };
  if (isRoadV) return { baseType: 'road_v', heightLevel: 0 };

  // Inland parking & transit plazas
  if ((x === 1 && z === 5) || (x === 2 && z === 5) || (x === 5 && z === 1) || (x === 6 && z === 1) || (x === 5 && z === 10)) {
    return { baseType: 'parking', heightLevel: 0 };
  }
  if ((x === 2 && z === 10) || (x === 8 && z === 1)) {
    return { baseType: 'plaza', heightLevel: 0 };
  }

  // Coastal park patch
  if (x === 0 && z === 0) return { baseType: 'park_base', heightLevel: 0 };

  // Waterfront towers vs inland mid/low-rise
  if (x >= 5 && x <= 8 && z >= 5 && z <= 7) {
    return { baseType: 'building_high', heightLevel: hashSeed(x, z, 41) > 0.5 ? 5 : 4 };
  }
  if (x <= 3) {
    return { baseType: hashSeed(x, z, 42) > 0.45 ? 'building_mid' : 'building_low', heightLevel: 2 + (x === 3 ? 1 : 0) };
  }
  return { baseType: 'building_mid', heightLevel: 3 };
}, 4);

export const SCENARIOS: ScenarioDefinition[] = [
  {
    id: 'downtown',
    name: 'Downtown Core',
    subtitle: 'High-rise canyon & dark asphalt',
    description:
      'A dense financial center where tall glass towers trap outgoing infrared heat and heavy traffic keeps streets hot late into the night.',
    budget: 300,
    ambientBaseTemp: 34.0,
    urbanHeatOffset: 4.8,
    windDir: [0.75, -0.65],
    baselinePm25: 34.5,
    baselineNo2: 46.0,
    grid: downtownGrid,
  },
  {
    id: 'industrial',
    name: 'Industrial Belt',
    subtitle: 'Metal roofs & freight yards',
    description:
      'Wide, low-slung warehouses and expansive freight parking absorb intense solar radiation and push air pollution to unhealthy peaks.',
    budget: 320,
    ambientBaseTemp: 34.5,
    urbanHeatOffset: 5.5,
    windDir: [0.85, 0.5],
    baselinePm25: 48.0,
    baselineNo2: 58.0,
    grid: industrialGrid,
  },
  {
    id: 'suburban',
    name: 'Suburban Strip',
    subtitle: 'Parking lots & low canopy',
    description:
      'A car-dependent retail strip surrounded by low-rise homes and vast unshaded parking pads that radiate stored heat across nearby blocks.',
    budget: 260,
    ambientBaseTemp: 33.4,
    urbanHeatOffset: 3.4,
    windDir: [-0.6, 0.8],
    baselinePm25: 23.5,
    baselineNo2: 29.0,
    grid: suburbanGrid,
  },
  {
    id: 'coastal',
    name: 'Coastal Transit',
    subtitle: 'Waterfront bay & inland heat',
    description:
      'Sea breezes cool the eastern shoreline, yet mid-rise transit blocks just inland still spike in temperature without shade corridors.',
    budget: 280,
    ambientBaseTemp: 32.8,
    urbanHeatOffset: 3.9,
    windDir: [-0.92, -0.38],
    baselinePm25: 26.8,
    baselineNo2: 34.0,
    grid: coastalGrid,
  },
];

export function getScenarioById(id: ScenarioDefinition['id']): ScenarioDefinition {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
}
