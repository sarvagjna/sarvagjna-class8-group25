import React, { useEffect, useRef, useState } from 'react';
import { getInterventionKey, tempToRgb } from '../sim/engine';
import {
  CitySnapshot,
  GRID_SIZE,
  InterventionType,
  ScenarioDefinition,
  SimulationMetrics,
} from '../types/sim';
import { MoveHorizontal, RotateCcw, Trash2 } from 'lucide-react';

interface CompareViewProps {
  scenario: ScenarioDefinition;
  interventions: Record<string, InterventionType>;
  metrics: SimulationMetrics;
  snapshots: CitySnapshot[];
  onSaveNamedSnapshot: (name: string) => void;
  onLoadSnapshot: (snap: CitySnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
}

function drawThermalMap(
  canvas: HTMLCanvasElement,
  scenario: ScenarioDefinition,
  metrics: SimulationMetrics,
  interventions: Record<string, InterventionType>,
  mode: 'baseline' | 'current'
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.createImageData(w, h);
  const data = img.data;

  const temps = new Float32Array(GRID_SIZE * GRID_SIZE);
  for (const t of metrics.tiles) {
    temps[t.z * GRID_SIZE + t.x] = mode === 'baseline' ? t.baselineTemp : t.currentTemp;
  }

  for (let py = 0; py < h; py++) {
    const gz = (py / (h - 1)) * (GRID_SIZE - 1);
    const z0 = Math.floor(gz);
    const z1 = Math.min(GRID_SIZE - 1, z0 + 1);
    const fz = gz - z0;

    for (let px = 0; px < w; px++) {
      const gx = (px / (w - 1)) * (GRID_SIZE - 1);
      const x0 = Math.floor(gx);
      const x1 = Math.min(GRID_SIZE - 1, x0 + 1);
      const fx = gx - x0;

      const t00 = temps[z0 * GRID_SIZE + x0];
      const t10 = temps[z0 * GRID_SIZE + x1];
      const t01 = temps[z1 * GRID_SIZE + x0];
      const t11 = temps[z1 * GRID_SIZE + x1];
      const top = t00 + (t10 - t00) * fx;
      const bot = t01 + (t11 - t01) * fx;
      const temp = top + (bot - top) * fz;

      const [r, g, b] = tempToRgb(temp);
      const idx = (py * w + px) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle city grid footprints & building outlines
  const cellW = w / GRID_SIZE;
  const cellH = h / GRID_SIZE;
  ctx.lineWidth = 1;

  for (const tile of scenario.grid) {
    const px = tile.x * cellW;
    const py = tile.z * cellH;
    const isBuilding =
      tile.baseType === 'building_high' ||
      tile.baseType === 'building_mid' ||
      tile.baseType === 'building_low' ||
      tile.baseType === 'industrial';

    if (isBuilding) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.fillRect(px + 5, py + 5, cellW - 10, cellH - 10);
      ctx.strokeRect(px + 5, py + 5, cellW - 10, cellH - 10);
    } else if (tile.baseType === 'water_base') {
      ctx.fillStyle = 'rgba(12, 74, 110, 0.35)';
      ctx.fillRect(px + 1, py + 1, cellW - 2, cellH - 2);
    }

    if (mode === 'current') {
      const inter = interventions[getInterventionKey(tile.x, tile.z)];
      if (inter) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.arc(px + cellW / 2, py + cellH / 2, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp numeric readout on every other cell for legibility
    if (tile.x % 2 === 0 && tile.z % 2 === 0) {
      const sim = metrics.tiles[tile.z * GRID_SIZE + tile.x];
      const tempVal = mode === 'baseline' ? sim.baselineTemp : sim.currentTemp;
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
      ctx.fillText(`${tempVal.toFixed(0)}°`, px + cellW / 2 + 1, py + cellH / 2 + 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${tempVal.toFixed(0)}°`, px + cellW / 2, py + cellH / 2);
    }
  }
}

export const CompareView: React.FC<CompareViewProps> = ({
  scenario,
  interventions,
  metrics,
  snapshots,
  onSaveNamedSnapshot,
  onLoadSnapshot,
  onDeleteSnapshot,
}) => {
  const [splitPct, setSplitPct] = useState(50);
  const [snapName, setSnapName] = useState('');
  const beforeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const afterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (beforeCanvasRef.current) {
      drawThermalMap(beforeCanvasRef.current, scenario, metrics, interventions, 'baseline');
    }
    if (afterCanvasRef.current) {
      drawThermalMap(afterCanvasRef.current, scenario, metrics, interventions, 'current');
    }
  }, [scenario, metrics, interventions]);

  const handleCreateSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const label = snapName.trim() || `${scenario.name} · -${metrics.avgCooling.toFixed(1)}°C`;
    onSaveNamedSnapshot(label);
    setSnapName('');
  };

  const rows = [
    {
      label: 'Average District Temp',
      before: `${metrics.baselineAvgTemp.toFixed(2)} °C`,
      after: `${metrics.currentAvgTemp.toFixed(2)} °C`,
      delta: `${(metrics.currentAvgTemp - metrics.baselineAvgTemp).toFixed(2)} °C`,
      good: metrics.avgCooling > 0.01,
    },
    {
      label: 'Peak Hotspot Temp',
      before: `${metrics.baselinePeakTemp.toFixed(2)} °C`,
      after: `${metrics.currentPeakTemp.toFixed(2)} °C`,
      delta: `${(metrics.currentPeakTemp - metrics.baselinePeakTemp).toFixed(2)} °C`,
      good: metrics.peakCooling > 0.01,
    },
    {
      label: 'Extreme Heat Blocks (≥39°C)',
      before: `${metrics.zoneCountsBaseline.extreme}`,
      after: `${metrics.zoneCountsCurrent.extreme}`,
      delta: `${metrics.zoneCountsCurrent.extreme - metrics.zoneCountsBaseline.extreme}`,
      good: metrics.zoneCountsCurrent.extreme < metrics.zoneCountsBaseline.extreme,
    },
    {
      label: 'Tree & Roof Canopy',
      before: `${metrics.baselineCanopyPct.toFixed(1)}%`,
      after: `${metrics.currentCanopyPct.toFixed(1)}%`,
      delta: `+${(metrics.currentCanopyPct - metrics.baselineCanopyPct).toFixed(1)}%`,
      good: metrics.currentCanopyPct > metrics.baselineCanopyPct,
    },
    {
      label: 'Mean Surface Albedo',
      before: metrics.baselineAlbedo.toFixed(3),
      after: metrics.currentAlbedo.toFixed(3),
      delta: `+${(metrics.currentAlbedo - metrics.baselineAlbedo).toFixed(3)}`,
      good: metrics.currentAlbedo > metrics.baselineAlbedo,
    },
    {
      label: 'Peak Cooling Energy Load',
      before: `${metrics.baselineEnergyMw.toFixed(1)} MW`,
      after: `${metrics.currentEnergyMw.toFixed(1)} MW`,
      delta: `-${metrics.energySavedPct.toFixed(1)}%`,
      good: metrics.energySavedPct > 0.1,
    },
    {
      label: 'Air Quality (PM2.5)',
      before: `${metrics.baselinePm25} µg/m³`,
      after: `${metrics.currentPm25} µg/m³`,
      delta: `${(metrics.currentPm25 - metrics.baselinePm25).toFixed(1)}`,
      good: metrics.currentPm25 < metrics.baselinePm25,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs font-medium text-teal-700">
          {scenario.name} · Visual Thermal Verification
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Before & After Heat Comparison
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Drag the vertical wipe slider across the thermal map to inspect how your cooling interventions reshape heat pockets. White dots indicate upgraded tiles.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Interactive Wipe Slider Map */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between text-xs font-medium">
            <span className="text-red-700">Before: Unmitigated Baseline</span>
            <span className="text-teal-700">After: Current City</span>
          </div>

          <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-slate-200 select-none">
            {/* Base layer: After / Current */}
            <canvas
              ref={afterCanvasRef}
              width={512}
              height={512}
              className="absolute inset-0 h-full w-full object-cover"
            />
            {/* Clipped top layer: Before / Baseline */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            >
              <canvas
                ref={beforeCanvasRef}
                width={512}
                height={512}
                className="h-full w-full object-cover"
              />
            </div>

            {/* Divider line & handle */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow-md"
              style={{ left: `${splitPct}%` }}
            >
              <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-900 shadow-md">
                <MoveHorizontal className="h-4 w-4" />
              </div>
            </div>

            {/* Accessible full-area range overlay */}
            <input
              type="range"
              aria-label="Before and after thermal wipe slider"
              min={0}
              max={100}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span className="font-mono tabular-nums">Baseline Avg: {metrics.baselineAvgTemp.toFixed(1)}°C</span>
            <span className="font-mono tabular-nums text-teal-700 font-semibold">
              Current Avg: {metrics.currentAvgTemp.toFixed(1)}°C ({metrics.avgCooling > 0 ? `-${metrics.avgCooling.toFixed(2)}°C` : '0.00°C'})
            </span>
          </div>
        </div>

        {/* Delta Comparison Table */}
        <div className="flex flex-col gap-6 lg:col-span-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Quantitative Impact Summary
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-3">Metric</th>
                    <th className="py-2 px-3 text-right">Before</th>
                    <th className="py-2 px-3 text-right">After</th>
                    <th className="py-2 pl-3 text-right">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-xs tabular-nums">
                  {rows.map((r) => (
                    <tr key={r.label}>
                      <td className="py-2.5 pr-3 font-sans font-medium text-slate-700">
                        {r.label}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500">{r.before}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-slate-900">{r.after}</td>
                      <td
                        className={`py-2.5 pl-3 text-right font-semibold ${
                          r.good ? 'text-teal-700' : 'text-slate-400'
                        }`}
                      >
                        {r.delta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Saved Snapshots Archive */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Saved City Snapshots
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Stored locally in your browser so you can revisit and compare different mitigation strategies.
            </p>
            <form onSubmit={handleCreateSnapshot} className="mt-3 flex gap-2">
              <input
                type="text"
                value={snapName}
                onChange={(e) => setSnapName(e.target.value)}
                placeholder="Name this snapshot (e.g. Roof Focus)"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Save
              </button>
            </form>

            {snapshots.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                No snapshots saved yet. Add a few cooling upgrades and save a checkpoint to compare runs.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {snapshots.map((snap) => (
                  <li key={snap.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{snap.name}</p>
                      <p className="mt-0.5 font-mono tabular-nums text-slate-500">
                        {snap.scenarioName} · {snap.avgTemp.toFixed(1)}°C (-{snap.avgCooling.toFixed(1)}°C) · Score {snap.sustainabilityScore} · ${snap.spent}k
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onLoadSnapshot(snap)}
                        className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                        title="Load snapshot into simulator"
                        aria-label={`Load snapshot ${snap.name}`}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSnapshot(snap.id)}
                        className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                        title="Delete snapshot"
                        aria-label={`Delete snapshot ${snap.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
