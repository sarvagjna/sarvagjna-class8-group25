export type BaseTileType =
  | 'road_h'
  | 'road_v'
  | 'road_cross'
  | 'plaza'
  | 'parking'
  | 'building_low'
  | 'building_mid'
  | 'building_high'
  | 'industrial'
  | 'water_base'
  | 'park_base';

export type InterventionType =
  | 'trees'
  | 'park'
  | 'green_roof'
  | 'reflective_roof'
  | 'water'
  | 'cool_pavement';

export type ToolType = InterventionType | 'inspect' | 'revert';

export type HeatwaveLevel = 'moderate' | 'severe' | 'extreme';

export type ViewMode = 'natural' | 'thermal' | 'zones' | 'baseline';

export type AppTab = 'simulator' | 'analytics' | 'compare' | 'challenges' | 'learn';

export type HeatZone = 'cool' | 'mild' | 'warm' | 'hot' | 'extreme';

export interface CityTile {
  x: number;
  z: number;
  baseType: BaseTileType;
  heightLevel: number; // 0 for ground, 1..6 for buildings
  seed: number; // deterministic variation seed
  intervention: InterventionType | null;
}

export interface ScenarioDefinition {
  id: 'downtown' | 'industrial' | 'suburban' | 'coastal';
  name: string;
  subtitle: string;
  description: string;
  budget: number; // USD in thousands (e.g., 280 = $280k)
  ambientBaseTemp: number; // Rural reference peak afternoon temp (°C)
  urbanHeatOffset: number; // Extra base UHI intensity (°C)
  windDir: [number, number]; // Normalized prevailing wind vector (x, z)
  baselinePm25: number; // µg/m³
  baselineNo2: number; // ppb
  grid: CityTile[];
}

export interface InterventionSpec {
  id: InterventionType;
  name: string;
  shortName: string;
  cost: number; // $k
  localCooling: number; // °C direct cooling at tile center
  diffusionCooling: number; // °C cooling diffused to neighbors
  diffusionRadius: number; // tiles
  albedoTarget: number; // 0..1 surface reflectance
  canopyContribution: number; // % points per tile (weighted)
  energySavingMw: number; // MW reduction per tile
  pm25Reduction: number; // µg/m³ contribution
  no2Reduction: number; // ppb contribution
  co2AvoidedTons: number; // tons/yr
  stormwaterM3: number; // m³/yr
  validBases: BaseTileType[];
  targetHint: string;
  description: string;
  scienceFact: string;
  color: string;
}

export interface TileSimulationResult {
  x: number;
  z: number;
  baselineTemp: number; // °C at current hour & heatwave
  currentTemp: number; // °C at current hour & heatwave
  deltaTemp: number; // current - baseline (negative means cooled)
  baselineAlbedo: number;
  currentAlbedo: number;
  baselineCanopy: number;
  currentCanopy: number;
  zone: HeatZone;
  baselineZone: HeatZone;
  isHotspot: boolean;
}

export interface HourlyPoint {
  hour: number;
  label: string;
  rural: number;
  baseline: number;
  current: number;
}

export interface SimulationMetrics {
  tiles: TileSimulationResult[];
  ruralTemp: number;
  baselineAvgTemp: number;
  currentAvgTemp: number;
  avgCooling: number; // baseline - current (°C)
  baselinePeakTemp: number;
  currentPeakTemp: number;
  peakCooling: number;
  baselineMinTemp: number;
  currentMinTemp: number;
  baselineAlbedo: number;
  currentAlbedo: number;
  baselineCanopyPct: number;
  currentCanopyPct: number;
  baselineEnergyMw: number;
  currentEnergyMw: number;
  energySavedPct: number;
  annualMwhSaved: number;
  annualCostSavedUsd: number;
  baselineAqi: number;
  currentAqi: number;
  aqiCategory: string;
  baselinePm25: number;
  currentPm25: number;
  baselineNo2: number;
  currentNo2: number;
  co2AvoidedTons: number;
  stormwaterM3: number;
  sustainabilityScore: number; // 0-100
  scoreBreakdown: {
    cooling: number; // max 30
    canopy: number; // max 20
    albedo: number; // max 15
    energy: number; // max 15
    airQuality: number; // max 10
    budget: number; // max 10
  };
  zoneCountsBaseline: Record<HeatZone, number>;
  zoneCountsCurrent: Record<HeatZone, number>;
  interventionCounts: Record<InterventionType, number>;
  spent: number;
  remaining: number;
  budgetTotal: number;
  costPerDegree: number | null;
  hourlyCurve: HourlyPoint[];
}

export interface CitySnapshot {
  id: string;
  name: string;
  scenarioId: ScenarioDefinition['id'];
  scenarioName: string;
  createdAt: string;
  avgTemp: number;
  avgCooling: number;
  sustainabilityScore: number;
  spent: number;
  interventions: Record<string, InterventionType>; // key: "x,z"
}

export interface ChallengeDefinition {
  id: string;
  scenarioId: ScenarioDefinition['id'];
  title: string;
  description: string;
  targetLabel: string;
  evaluate: (m: SimulationMetrics) => { current: number; target: number; completed: boolean; display: string };
}

export interface QuizQuestion {
  id: number;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ProgressState {
  scenarioInterventions: Record<ScenarioDefinition['id'], Record<string, InterventionType>>;
  completedChallengeIds: string[];
  bestCoolingByScenario: Record<ScenarioDefinition['id'], number>;
  bestScoreByScenario: Record<ScenarioDefinition['id'], number>;
  totalPlacedEver: number;
  quizHighScore: number;
  quizAttempts: number;
  snapshots: CitySnapshot[];
}

export const GRID_SIZE = 12;
