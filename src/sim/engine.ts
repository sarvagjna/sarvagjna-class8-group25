import { BASE_SURFACE_PROPS, INTERVENTIONS } from '../data/interventions';
import {
  CityTile,
  GRID_SIZE,
  HeatwaveLevel,
  HeatZone,
  HourlyPoint,
  InterventionType,
  ScenarioDefinition,
  SimulationMetrics,
  TileSimulationResult,
} from '../types/sim';

export const HEATWAVE_OFFSETS: Record<HeatwaveLevel, { label: string; tempBoost: number; loadMult: number }> = {
  moderate: { label: 'Moderate', tempBoost: 0, loadMult: 1.0 },
  severe: { label: 'Severe', tempBoost: 2.4, loadMult: 1.18 },
  extreme: { label: 'Extreme', tempBoost: 4.8, loadMult: 1.38 },
};

export function getZone(temp: number): HeatZone {
  if (temp < 30) return 'cool';
  if (temp < 33) return 'mild';
  if (temp < 36) return 'warm';
  if (temp < 39) return 'hot';
  return 'extreme';
}

export const ZONE_META: Record<HeatZone, { label: string; range: string; color: string; bgClass: string; textClass: string }> = {
  cool: { label: 'Cool', range: '< 30°C', color: '#0284c7', bgClass: 'bg-sky-500/15', textClass: 'text-sky-700' },
  mild: { label: 'Mild', range: '30–33°C', color: '#10b981', bgClass: 'bg-emerald-500/15', textClass: 'text-emerald-700' },
  warm: { label: 'Warm', range: '33–36°C', color: '#f59e0b', bgClass: 'bg-amber-500/15', textClass: 'text-amber-700' },
  hot: { label: 'Hot', range: '36–39°C', color: '#ea580c', bgClass: 'bg-orange-500/15', textClass: 'text-orange-700' },
  extreme: { label: 'Extreme', range: '≥ 39°C', color: '#dc2626', bgClass: 'bg-red-500/15', textClass: 'text-red-700' },
};

/**
 * Smooth scientific thermal color ramp mapped across 24°C .. 45°C.
 */
export function tempToRgb(temp: number): [number, number, number] {
  const minT = 24;
  const maxT = 44;
  const t = Math.max(0, Math.min(1, (temp - minT) / (maxT - minT)));

  const stops: Array<{ p: number; c: [number, number, number] }> = [
    { p: 0.0, c: [14, 116, 144] },   // Deep cool teal-blue
    { p: 0.28, c: [16, 185, 129] },  // Mild emerald
    { p: 0.52, c: [250, 204, 21] },  // Warm solar yellow
    { p: 0.74, c: [249, 115, 22] },  // Hot orange
    { p: 1.0, c: [185, 28, 28] },    // Extreme crimson
  ];

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (t >= a.p && t <= b.p) {
      const f = (t - a.p) / (b.p - a.p);
      return [
        Math.round(a.c[0] + (b.c[0] - a.c[0]) * f),
        Math.round(a.c[1] + (b.c[1] - a.c[1]) * f),
        Math.round(a.c[2] + (b.c[2] - a.c[2]) * f),
      ];
    }
  }
  return [185, 28, 28];
}

export function tempToHex(temp: number): string {
  const [r, g, b] = tempToRgb(temp);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Rural diurnal temperature curve relative to afternoon peak (15:00 = 0 offset).
 */
function ruralDiurnalDelta(hour: number): number {
  const rad = ((hour - 15) / 24) * Math.PI * 2;
  return Math.cos(rad) * 4.8 - 4.8; // Peak 0 at 15:00, trough -9.6°C at 03:00
}

/**
 * Solar intensity factor (0 at night, 1 at solar peak ~13:30-14:30).
 */
export function solarFactor(hour: number): number {
  if (hour <= 5.5 || hour >= 19.5) return 0;
  return Math.sin(((hour - 5.5) / 14) * Math.PI);
}

/**
 * Relative strength of UHI heat island offset by hour.
 * Classic UHI science: strongest relative to rural after sunset (19:00-23:00),
 * though absolute temperature still peaks in mid-afternoon (14:00-16:00).
 */
function uhiTemporalMultiplier(hour: number): number {
  const s = solarFactor(hour);
  // Afternoon has high direct absorption (1.0), evening keeps thermal mass trapped (1.28)
  const nightTrapping = Math.exp(-Math.pow(((hour >= 6 ? hour - 20.5 : hour + 3.5) / 4.2), 2));
  return Math.max(0.55, 0.62 + 0.38 * s + 0.36 * nightTrapping);
}

export function getInterventionKey(x: number, z: number): string {
  return `${x},${z}`;
}

export function canPlaceIntervention(tile: CityTile, intervention: InterventionType): { ok: boolean; reason?: string } {
  const spec = INTERVENTIONS[intervention];
  if (!spec.validBases.includes(tile.baseType)) {
    return { ok: false, reason: `Requires: ${spec.targetHint}` };
  }
  return { ok: true };
}

export function computeAqiFromPm25(pm25: number): { aqi: number; category: string } {
  const c = Math.max(0, pm25);
  let aqi = 0;
  if (c <= 12) aqi = (50 / 12) * c;
  else if (c <= 35.4) aqi = 50 + ((100 - 50) / (35.4 - 12)) * (c - 12);
  else if (c <= 55.4) aqi = 100 + ((150 - 100) / (55.4 - 35.4)) * (c - 35.4);
  else aqi = 150 + ((200 - 150) / (150.4 - 55.4)) * (c - 55.4);

  const rounded = Math.round(Math.min(300, aqi));
  let category = 'Good';
  if (rounded > 150) category = 'Unhealthy';
  else if (rounded > 100) category = 'Sensitive';
  else if (rounded > 50) category = 'Moderate';
  return { aqi: rounded, category };
}

export function runSimulation(
  scenario: ScenarioDefinition,
  interventionsMap: Record<string, InterventionType>,
  hour: number,
  heatwave: HeatwaveLevel
): SimulationMetrics {
  const hw = HEATWAVE_OFFSETS[heatwave];
  const ruralTemp = scenario.ambientBaseTemp + hw.tempBoost + ruralDiurnalDelta(hour);
  const solar = solarFactor(hour);
  const uhiMult = uhiTemporalMultiplier(hour);
  const [wx, wz] = scenario.windDir;

  // Build baseline & current spatial arrays (12x12)
  const n = GRID_SIZE * GRID_SIZE;
  const baseTemps = new Float32Array(n);
  const currTemps = new Float32Array(n);
  const baseAlbedo = new Float32Array(n);
  const currAlbedo = new Float32Array(n);
  const baseCanopy = new Float32Array(n);
  const currCanopy = new Float32Array(n);

  const interventionCounts: Record<InterventionType, number> = {
    trees: 0,
    park: 0,
    green_roof: 0,
    reflective_roof: 0,
    water: 0,
    cool_pavement: 0,
  };

  let spent = 0;
  let baselineHvacLoad = 0;
  let energySavedMw = 0;
  let pm25Drop = 0;
  let no2Drop = 0;
  let co2AvoidedTons = 0;
  let stormwaterM3 = 0;

  // First pass: local surface properties + direct heat deltas
  for (let i = 0; i < n; i++) {
    const tile = scenario.grid[i];
    const props = BASE_SURFACE_PROPS[tile.baseType];
    const key = getInterventionKey(tile.x, tile.z);
    const interId = interventionsMap[key] ?? null;

    // Slight deterministic natural noise so neighborhoods feel organic
    const micro = (tile.seed - 0.5) * 0.65;
    const urbanBias = (1 - Math.min(1, Math.hypot(tile.x - 5.5, tile.z - 5.5) / 7.5)) * 1.1;

    const baseLocal = ruralTemp + (scenario.urbanHeatOffset * 0.35 + props.heatDelta * 0.72 + urbanBias + micro) * uhiMult;

    baseTemps[i] = baseLocal;
    currTemps[i] = baseLocal;
    baseAlbedo[i] = props.albedo;
    currAlbedo[i] = props.albedo;
    baseCanopy[i] = props.canopy;
    currCanopy[i] = props.canopy;
    baselineHvacLoad += props.hvacLoad * hw.loadMult;

    if (interId) {
      const spec = INTERVENTIONS[interId];
      interventionCounts[interId] += 1;
      spent += spec.cost;

      // Reflective roofs shine brightest during solar peak; vegetation/water also cool overnight
      const coolingTimeWeight =
        interId === 'reflective_roof'
          ? 0.32 + 0.86 * solar
          : interId === 'cool_pavement'
            ? 0.52 + 0.62 * solar
            : 0.78 + 0.32 * solar;

      currTemps[i] -= spec.localCooling * coolingTimeWeight;
      currAlbedo[i] = Math.max(props.albedo, spec.albedoTarget);
      currCanopy[i] = Math.min(1, props.canopy + spec.canopyContribution * 0.48);

      energySavedMw += spec.energySavingMw * hw.loadMult;
      pm25Drop += spec.pm25Reduction;
      no2Drop += spec.no2Reduction;
      co2AvoidedTons += spec.co2AvoidedTons;
      stormwaterM3 += spec.stormwaterM3;
    }
  }

  // Second pass: spatial diffusion (heat islands bleed into neighbors, cool oases drift downwind)
  const baseDiff = new Float32Array(n);
  const currDiff = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const src = scenario.grid[i];
    const srcProps = BASE_SURFACE_PROPS[src.baseType];
    const interId = interventionsMap[getInterventionKey(src.x, src.z)] ?? null;

    // Base surface thermal spillover
    if (src.baseType === 'water_base' || src.baseType === 'park_base') {
      const r = 2.6;
      const strength = src.baseType === 'water_base' ? -1.15 : -0.95;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const dst = scenario.grid[j];
        const dx = dst.x - src.x;
        const dz = dst.z - src.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= r) {
          const windAlign = (dx * wx + dz * wz) / dist; // -1..1
          const windBonus = 1 + windAlign * 0.32;
          const w = Math.exp(-(dist * dist) / (2 * 1.35 * 1.35)) * windBonus;
          baseDiff[j] += strength * w * 0.36;
          currDiff[j] += strength * w * 0.36;
        }
      }
    } else if (srcProps.heatDelta >= 3.2) {
      const r = 1.9;
      const heatBleed = (srcProps.heatDelta - 2.6) * 0.24 * uhiMult;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const dst = scenario.grid[j];
        const dist = Math.hypot(dst.x - src.x, dst.z - src.z);
        if (dist <= r) {
          const w = Math.exp(-(dist * dist) / 2.2);
          baseDiff[j] += heatBleed * w;
          // Intervention attenuates heat spillover from this source
          currDiff[j] += heatBleed * w * (interId ? 0.32 : 1.0);
        }
      }
    }

    // Intervention downwind cooling plume
    if (interId) {
      const spec = INTERVENTIONS[interId];
      const coolingTimeWeight =
        interId === 'reflective_roof'
          ? 0.35 + 0.8 * solar
          : interId === 'cool_pavement'
            ? 0.55 + 0.58 * solar
            : 0.78 + 0.3 * solar;

      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const dst = scenario.grid[j];
        const dx = dst.x - src.x;
        const dz = dst.z - src.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= spec.diffusionRadius) {
          const windAlign = (dx * wx + dz * wz) / dist;
          const windBonus = 1 + windAlign * 0.38;
          const sigma = spec.diffusionRadius * 0.58;
          const w = Math.exp(-(dist * dist) / (2 * sigma * sigma)) * windBonus;
          currDiff[j] -= spec.diffusionCooling * w * 0.44 * coolingTimeWeight;
        }
      }
    }
  }

  // Build final tile results & aggregates
  const tiles: TileSimulationResult[] = [];
  const zoneCountsBaseline: Record<HeatZone, number> = { cool: 0, mild: 0, warm: 0, hot: 0, extreme: 0 };
  const zoneCountsCurrent: Record<HeatZone, number> = { cool: 0, mild: 0, warm: 0, hot: 0, extreme: 0 };

  let sumBaseT = 0;
  let sumCurrT = 0;
  let basePeak = -Infinity;
  let currPeak = -Infinity;
  let baseMin = Infinity;
  let currMin = Infinity;
  let sumBaseAlb = 0;
  let sumCurrAlb = 0;
  let sumBaseCan = 0;
  let sumCurrCan = 0;

  for (let i = 0; i < n; i++) {
    const t = scenario.grid[i];
    const bT = Math.max(ruralTemp - 3.5, baseTemps[i] + baseDiff[i]);
    const cT = Math.max(ruralTemp - 4.8, currTemps[i] + currDiff[i]);
    const bZone = getZone(bT);
    const cZone = getZone(cT);

    zoneCountsBaseline[bZone]++;
    zoneCountsCurrent[cZone]++;

    sumBaseT += bT;
    sumCurrT += cT;
    sumBaseAlb += baseAlbedo[i];
    sumCurrAlb += currAlbedo[i];
    sumBaseCan += baseCanopy[i];
    sumCurrCan += currCanopy[i];

    if (bT > basePeak) basePeak = bT;
    if (cT > currPeak) currPeak = cT;
    if (bT < baseMin) baseMin = bT;
    if (cT < currMin) currMin = cT;

    tiles.push({
      x: t.x,
      z: t.z,
      baselineTemp: Number(bT.toFixed(2)),
      currentTemp: Number(cT.toFixed(2)),
      deltaTemp: Number((cT - bT).toFixed(2)),
      baselineAlbedo: baseAlbedo[i],
      currentAlbedo: currAlbedo[i],
      baselineCanopy: baseCanopy[i],
      currentCanopy: currCanopy[i],
      zone: cZone,
      baselineZone: bZone,
      isHotspot: false,
    });
  }

  // Flag top 10% hottest current tiles as hotspots
  const hotspotThreshold = Math.max(36.0, currPeak - 1.25);
  for (const tile of tiles) {
    if (tile.currentTemp >= hotspotThreshold && tile.zone !== 'cool' && tile.zone !== 'mild') {
      tile.isHotspot = true;
    }
  }

  const baselineAvgTemp = sumBaseT / n;
  const currentAvgTemp = sumCurrT / n;
  const avgCooling = baselineAvgTemp - currentAvgTemp;
  const peakCooling = basePeak - currPeak;
  const baselineAlbedo = sumBaseAlb / n;
  const currentAlbedo = sumCurrAlb / n;
  const baselineCanopyPct = (sumBaseCan / n) * 100;
  const currentCanopyPct = (sumCurrCan / n) * 100;

  // Energy calculations scaled for city district
  const baseEnergyMw = Math.max(12, baselineHvacLoad * 0.42 + Math.max(0, baselineAvgTemp - 27) * 2.2);
  const currentEnergyMw = Math.max(4, baseEnergyMw - energySavedMw * 0.92 - Math.max(0, avgCooling) * 1.65);
  const effectiveMwSaved = Math.max(0, baseEnergyMw - currentEnergyMw);
  const energySavedPct = (effectiveMwSaved / baseEnergyMw) * 100;
  const annualMwhSaved = effectiveMwSaved * 1120; // ~1120 cooling equivalent peak hours/yr
  const annualCostSavedUsd = annualMwhSaved * 145; // ~$0.145/kWh blended commercial rate

  // Air quality indicators
  const baselinePm25 = scenario.baselinePm25 + hw.tempBoost * 0.9;
  const currentPm25 = Math.max(6, baselinePm25 - pm25Drop * 1.35 - Math.max(0, avgCooling) * 0.45);
  const baselineNo2 = scenario.baselineNo2 + hw.tempBoost * 0.7;
  const currentNo2 = Math.max(8, baselineNo2 - no2Drop * 1.25 - energySavedPct * 0.18);
  const { aqi: baselineAqi } = computeAqiFromPm25(baselinePm25);
  const { aqi: currentAqi, category: aqiCategory } = computeAqiFromPm25(currentPm25);

  const remaining = scenario.budget - spent;
  const costPerDegree = avgCooling > 0.08 ? spent / avgCooling : null;

  // Composite Sustainability Score (0-100)
  const coolingPts = Math.min(30, Math.max(0, (avgCooling / 3.4) * 30));
  const canopyPts = Math.min(20, Math.max(0, (currentCanopyPct / 28) * 20));
  const albedoPts = Math.min(15, Math.max(0, ((currentAlbedo - 0.12) / 0.24) * 15));
  const energyPts = Math.min(15, Math.max(0, (energySavedPct / 25) * 15));
  const airPts = Math.min(10, Math.max(0, ((baselineAqi - currentAqi) / 28) * 10 + (currentAqi < 65 ? 3 : 0)));
  const budgetPts = remaining >= 0 ? Math.min(10, 6 + (remaining / scenario.budget) * 4) : 0;

  const sustainabilityScore = Math.round(
    Math.min(100, coolingPts + canopyPts + albedoPts + energyPts + airPts + budgetPts)
  );

  // Build 24-hour diurnal curve
  const hourlyCurve: HourlyPoint[] = [];
  const albedoLift = Math.max(0, currentAlbedo - baselineAlbedo);
  const canopyLift = Math.max(0, (currentCanopyPct - baselineCanopyPct) / 100);
  // Afternoon baseline reference cooling
  const peakCoolingEstimate = Math.max(0, avgCooling / Math.max(0.45, 0.72 + 0.35 * solar));

  for (let h = 0; h < 24; h++) {
    const rT = scenario.ambientBaseTemp + hw.tempBoost + ruralDiurnalDelta(h);
    const s = solarFactor(h);
    const m = uhiTemporalMultiplier(h);
    const uhiGap = scenario.urbanHeatOffset * 0.92 * m;
    const bT = rT + uhiGap;
    const hourReduction =
      peakCoolingEstimate * (0.48 + 0.36 * s + 0.22 * canopyLift * 2.5 + 0.14 * albedoLift * 3.0 * s);
    const cT = Math.max(rT - 0.6, bT - hourReduction);

    hourlyCurve.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      rural: Number(rT.toFixed(1)),
      baseline: Number(bT.toFixed(1)),
      current: Number(cT.toFixed(1)),
    });
  }

  return {
    tiles,
    ruralTemp: Number(ruralTemp.toFixed(1)),
    baselineAvgTemp: Number(baselineAvgTemp.toFixed(2)),
    currentAvgTemp: Number(currentAvgTemp.toFixed(2)),
    avgCooling: Number(avgCooling.toFixed(2)),
    baselinePeakTemp: Number(basePeak.toFixed(2)),
    currentPeakTemp: Number(currPeak.toFixed(2)),
    peakCooling: Number(peakCooling.toFixed(2)),
    baselineMinTemp: Number(baseMin.toFixed(2)),
    currentMinTemp: Number(currMin.toFixed(2)),
    baselineAlbedo: Number(baselineAlbedo.toFixed(3)),
    currentAlbedo: Number(currentAlbedo.toFixed(3)),
    baselineCanopyPct: Number(baselineCanopyPct.toFixed(1)),
    currentCanopyPct: Number(currentCanopyPct.toFixed(1)),
    baselineEnergyMw: Number(baseEnergyMw.toFixed(1)),
    currentEnergyMw: Number(currentEnergyMw.toFixed(1)),
    energySavedPct: Number(energySavedPct.toFixed(1)),
    annualMwhSaved: Math.round(annualMwhSaved),
    annualCostSavedUsd: Math.round(annualCostSavedUsd),
    baselineAqi,
    currentAqi,
    aqiCategory,
    baselinePm25: Number(baselinePm25.toFixed(1)),
    currentPm25: Number(currentPm25.toFixed(1)),
    baselineNo2: Number(baselineNo2.toFixed(1)),
    currentNo2: Number(currentNo2.toFixed(1)),
    co2AvoidedTons: Number(co2AvoidedTons.toFixed(1)),
    stormwaterM3: Math.round(stormwaterM3),
    sustainabilityScore,
    scoreBreakdown: {
      cooling: Math.round(coolingPts),
      canopy: Math.round(canopyPts),
      albedo: Math.round(albedoPts),
      energy: Math.round(energyPts),
      airQuality: Math.round(airPts),
      budget: Math.round(budgetPts),
    },
    zoneCountsBaseline,
    zoneCountsCurrent,
    interventionCounts,
    spent,
    remaining,
    budgetTotal: scenario.budget,
    costPerDegree: costPerDegree !== null ? Math.round(costPerDegree) : null,
    hourlyCurve,
  };
}
