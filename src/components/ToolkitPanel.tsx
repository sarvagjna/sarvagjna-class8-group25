import React from 'react';
import {
  BASE_SURFACE_LABELS,
  INTERVENTION_LIST,
  INTERVENTIONS,
} from '../data/interventions';
import { getInterventionKey, ZONE_META } from '../sim/engine';
import {
  CityTile,
  GRID_SIZE,
  InterventionType,
  SimulationMetrics,
  ToolType,
} from '../types/sim';
import {
  Crosshair,
  Droplets,
  Eraser,
  Layers,
  MousePointer2,
  RotateCcw,
  Sparkles,
  Sun,
  Trees,
  Undo2,
  Wind,
} from 'lucide-react';

interface ToolkitPanelProps {
  activeTool: ToolType;
  onToolChange: (tool: ToolType) => void;
  metrics: SimulationMetrics;
  interventions: Record<string, InterventionType>;
  selectedTile: CityTile | null;
  statusMessage: { text: string; tone: 'neutral' | 'info' | 'error' } | null;
  canUndo: boolean;
  onUndo: () => void;
  onFindHotspot: () => void;
  onResetCity: () => void;
}

const TOOL_ICONS: Record<InterventionType, React.FC<{ className?: string }>> = {
  trees: Trees,
  park: Wind,
  green_roof: Layers,
  reflective_roof: Sun,
  water: Droplets,
  cool_pavement: Sparkles,
};

export const ToolkitPanel: React.FC<ToolkitPanelProps> = ({
  activeTool,
  onToolChange,
  metrics,
  interventions,
  selectedTile,
  statusMessage,
  canUndo,
  onUndo,
  onFindHotspot,
  onResetCity,
}) => {
  const spentPct = Math.min(100, Math.round((metrics.spent / metrics.budgetTotal) * 100));
  const selectedSim = selectedTile
    ? metrics.tiles[selectedTile.z * GRID_SIZE + selectedTile.x]
    : null;
  const selectedInter = selectedTile
    ? interventions[getInterventionKey(selectedTile.x, selectedTile.z)] ?? null
    : null;

  return (
    <aside className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5">
      {/* Budget Section */}
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Municipal Budget
          </h2>
          <span
            className={`font-mono text-sm font-semibold tabular-nums ${
              metrics.remaining < 20 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            ${metrics.remaining}k left
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-teal-600 transition-transform duration-200 origin-left"
            style={{ width: `${spentPct}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
          <span>Spent ${metrics.spent}k / ${metrics.budgetTotal}k</span>
          <span>
            {metrics.costPerDegree !== null ? `$${metrics.costPerDegree}k per °C` : 'No cooling yet'}
          </span>
        </div>
      </div>

      {/* Cooling Interventions */}
      <div className="border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Cooling Solutions
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onToolChange('inspect')}
              className={`rounded-md p-1.5 text-xs transition-colors cursor-pointer ${
                activeTool === 'inspect'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              }`}
              title="Inspect tile"
              aria-label="Inspect tile"
            >
              <MousePointer2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onToolChange('revert')}
              className={`rounded-md p-1.5 text-xs transition-colors cursor-pointer ${
                activeTool === 'revert'
                  ? 'bg-orange-600 text-white'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              }`}
              title="Revert tile (75% refund)"
              aria-label="Revert tile"
            >
              <Eraser className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          {INTERVENTION_LIST.map((item) => {
            const Icon = TOOL_ICONS[item.id];
            const isSelected = activeTool === item.id;
            const cantAfford = metrics.remaining < item.cost;
            const placedCount = metrics.interventionCounts[item.id];

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToolChange(item.id)}
                className={`group flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-teal-600 bg-teal-50/70'
                    : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white"
                  style={{ backgroundColor: item.color }}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {item.name}
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                        cantAfford && !isSelected ? 'text-red-600' : 'text-slate-700'
                      }`}
                    >
                      ${item.cost}k
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="truncate">{item.targetHint}</span>
                    <span className="font-mono tabular-nums text-teal-700 shrink-0">
                      -{item.localCooling.toFixed(1)}°C
                      {placedCount > 0 ? ` · ${placedCount}x` : ''}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap cursor-pointer"
        >
          <Undo2 className="h-3.5 w-3.5" />
          Undo
        </button>
        <button
          type="button"
          onClick={onFindHotspot}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap cursor-pointer"
        >
          <Crosshair className="h-3.5 w-3.5 text-red-600" />
          Hotspot
        </button>
        <button
          type="button"
          onClick={onResetCity}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {/* Live Contextual Note / Active Tool Science Fact */}
      <div
        className={`rounded-lg border p-3.5 text-xs leading-relaxed ${
          statusMessage?.tone === 'error'
            ? 'border-red-200 bg-red-50 text-red-800'
            : 'border-slate-200 bg-slate-50 text-slate-700'
        }`}
      >
        {statusMessage ? (
          <p className="font-medium">{statusMessage.text}</p>
        ) : activeTool !== 'inspect' && activeTool !== 'revert' ? (
          <div>
            <p className="font-semibold text-slate-900">
              {INTERVENTIONS[activeTool].name}
            </p>
            <p className="mt-1 text-slate-600">
              {INTERVENTIONS[activeTool].scienceFact}
            </p>
          </div>
        ) : activeTool === 'revert' ? (
          <p>
            Click any upgraded tile to remove its intervention and refund 75% of its cost back to the budget.
          </p>
        ) : (
          <p>
            Click any block on the 3D map to inspect its local temperature, albedo, and cooling opportunity.
          </p>
        )}
      </div>

      {/* Selected Tile Inspector */}
      {selectedTile && selectedSim && (
        <div className="border-t border-slate-100 pt-4 text-xs">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-semibold text-slate-900">
              {BASE_SURFACE_LABELS[selectedTile.baseType]}
            </h3>
            <span className="font-mono text-slate-500">
              ({selectedTile.x + 1}, {selectedTile.z + 1})
            </span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono tabular-nums text-slate-600">
            <div className="flex justify-between">
              <span className="font-sans text-slate-500">Temp</span>
              <span className="font-semibold" style={{ color: ZONE_META[selectedSim.zone].color }}>
                {selectedSim.currentTemp.toFixed(1)}°C
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-slate-500">Change</span>
              <span className="text-teal-700 font-semibold">
                {selectedSim.deltaTemp <= -0.05 ? `${selectedSim.deltaTemp.toFixed(1)}°C` : '0.0°C'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-slate-500">Albedo</span>
              <span className="text-slate-900">{selectedSim.currentAlbedo.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-slate-500">Zone</span>
              <span className="font-sans font-medium text-slate-900">
                {ZONE_META[selectedSim.zone].label}
              </span>
            </div>
          </div>
          {selectedInter && (
            <p className="mt-2 text-slate-500">
              Active upgrade: <span className="font-medium text-slate-800">{INTERVENTIONS[selectedInter].name}</span>
            </p>
          )}
        </div>
      )}
    </aside>
  );
};
