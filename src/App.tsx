import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { ChallengesView } from './components/ChallengesView';
import { CityViewport3D } from './components/CityViewport3D';
import { CompareView } from './components/CompareView';
import { Header } from './components/Header';
import { LearnQuizView } from './components/LearnQuizView';
import { ToolkitPanel } from './components/ToolkitPanel';
import { CHALLENGES } from './data/education';
import { BASE_SURFACE_LABELS, INTERVENTIONS } from './data/interventions';
import { getScenarioById, SCENARIOS } from './data/scenarios';
import {
  canPlaceIntervention,
  getInterventionKey,
  HEATWAVE_OFFSETS,
  runSimulation,
} from './sim/engine';
import { clearProgress, loadProgress, saveProgress } from './sim/storage';
import {
  AppTab,
  CitySnapshot,
  CityTile,
  HeatwaveLevel,
  InterventionType,
  ProgressState,
  ScenarioDefinition,
  ToolType,
  ViewMode,
} from './types/sim';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

export function App() {
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress());
  const [activeTab, setActiveTab] = useState<AppTab>('simulator');
  const [scenarioId, setScenarioId] = useState<ScenarioDefinition['id']>('downtown');
  const [heatwave, setHeatwave] = useState<HeatwaveLevel>('severe');
  const [hour, setHour] = useState<number>(15); // 15:00 peak afternoon heat
  const [viewMode, setViewMode] = useState<ViewMode>('thermal');
  const [thermalOpacity, setThermalOpacity] = useState<number>(0.65);
  const [activeTool, setActiveTool] = useState<ToolType>('trees');
  const [selectedTile, setSelectedTile] = useState<CityTile | null>(null);
  const [highlightKey, setHighlightKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    tone: 'neutral' | 'info' | 'error';
  } | null>(null);
  const [saveFlash, setSaveFlash] = useState(false);

  // Per-scenario undo history stack
  const [undoStacks, setUndoStacks] = useState<
    Record<ScenarioDefinition['id'], Array<Record<string, InterventionType>>>
  >({
    downtown: [],
    industrial: [],
    suburban: [],
    coastal: [],
  });

  const scenario = useMemo(() => getScenarioById(scenarioId), [scenarioId]);
  const interventions = progress.scenarioInterventions[scenarioId] ?? {};

  const metrics = useMemo(
    () => runSimulation(scenario, interventions, hour, heatwave),
    [scenario, interventions, hour, heatwave]
  );

  // Persist progress to localStorage whenever it changes
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Evaluate scenario challenges & record personal bests
  const lastChallengesRef = useRef<string>('');
  useEffect(() => {
    const scenarioCh = CHALLENGES.filter((c) => c.scenarioId === scenarioId);
    const newlyDone: string[] = [];
    for (const ch of scenarioCh) {
      if (ch.evaluate(metrics).completed && !progress.completedChallengeIds.includes(ch.id)) {
        newlyDone.push(ch.id);
      }
    }
    const bestCool = Math.max(progress.bestCoolingByScenario[scenarioId] ?? 0, Math.max(0, metrics.avgCooling));
    const bestScore = Math.max(progress.bestScoreByScenario[scenarioId] ?? 0, metrics.sustainabilityScore);
    const needsUpdate =
      newlyDone.length > 0 ||
      bestCool > (progress.bestCoolingByScenario[scenarioId] ?? 0) + 0.01 ||
      bestScore > (progress.bestScoreByScenario[scenarioId] ?? 0);

    if (needsUpdate) {
      const signature = `${scenarioId}-${newlyDone.join(',')}-${bestCool.toFixed(2)}-${bestScore}`;
      if (lastChallengesRef.current === signature) return;
      lastChallengesRef.current = signature;
      setProgress((prev) => ({
        ...prev,
        completedChallengeIds: Array.from(new Set([...prev.completedChallengeIds, ...newlyDone])),
        bestCoolingByScenario: {
          ...prev.bestCoolingByScenario,
          [scenarioId]: Number(bestCool.toFixed(2)),
        },
        bestScoreByScenario: {
          ...prev.bestScoreByScenario,
          [scenarioId]: bestScore,
        },
      }));
      if (newlyDone.length > 0) {
        const ch = CHALLENGES.find((c) => c.id === newlyDone[0]);
        if (ch) {
          setStatusMessage({
            text: `Challenge completed: ${ch.title}. Progress saved.`,
            tone: 'info',
          });
        }
      }
    }
  }, [metrics, scenarioId, progress.completedChallengeIds, progress.bestCoolingByScenario, progress.bestScoreByScenario]);

  const handleTileClick = (tile: CityTile) => {
    setSelectedTile(tile);
    const key = getInterventionKey(tile.x, tile.z);
    if (highlightKey === key) setHighlightKey(null);

    if (activeTool === 'inspect') {
      setStatusMessage(null);
      return;
    }

    if (activeTool === 'revert') {
      const existing = interventions[key];
      if (!existing) {
        setStatusMessage({
          text: `No intervention on ${BASE_SURFACE_LABELS[tile.baseType]} (${tile.x + 1}, ${tile.z + 1}) to remove.`,
          tone: 'neutral',
        });
        return;
      }
      const nextMap = { ...interventions };
      delete nextMap[key];
      const refund = Math.round(INTERVENTIONS[existing].cost * 0.75);
      setUndoStacks((prev) => ({
        ...prev,
        [scenarioId]: [...prev[scenarioId].slice(-19), interventions],
      }));
      setProgress((prev) => ({
        ...prev,
        scenarioInterventions: {
          ...prev.scenarioInterventions,
          [scenarioId]: nextMap,
        },
      }));
      setStatusMessage({
        text: `Removed ${INTERVENTIONS[existing].name} and refunded $${refund}k to your budget.`,
        tone: 'info',
      });
      return;
    }

    // Attempt placement
    const check = canPlaceIntervention(tile, activeTool);
    if (!check.ok) {
      setStatusMessage({
        text: `${INTERVENTIONS[activeTool].name} cannot be placed on ${BASE_SURFACE_LABELS[tile.baseType]}. ${check.reason}.`,
        tone: 'error',
      });
      return;
    }

    const existing = interventions[key];
    if (existing === activeTool) {
      setStatusMessage({
        text: `${INTERVENTIONS[activeTool].name} is already installed at (${tile.x + 1}, ${tile.z + 1}).`,
        tone: 'neutral',
      });
      return;
    }

    const refundCredit = existing ? Math.round(INTERVENTIONS[existing].cost * 0.75) : 0;
    const netCost = INTERVENTIONS[activeTool].cost - refundCredit;
    if (netCost > metrics.remaining) {
      setStatusMessage({
        text: `Insufficient budget: need $${netCost}k more, but $${metrics.remaining}k remains. Revert a tile to free funds.`,
        tone: 'error',
      });
      return;
    }

    const nextMap: Record<string, InterventionType> = {
      ...interventions,
      [key]: activeTool,
    };

    setUndoStacks((prev) => ({
      ...prev,
      [scenarioId]: [...prev[scenarioId].slice(-19), interventions],
    }));

    setProgress((prev) => ({
      ...prev,
      totalPlacedEver: prev.totalPlacedEver + 1,
      scenarioInterventions: {
        ...prev.scenarioInterventions,
        [scenarioId]: nextMap,
      },
    }));

    setStatusMessage({
      text: `Placed ${INTERVENTIONS[activeTool].name} at (${tile.x + 1}, ${tile.z + 1}). ${INTERVENTIONS[activeTool].scienceFact}`,
      tone: 'info',
    });
  };

  const handleUndo = () => {
    const stack = undoStacks[scenarioId];
    if (stack.length === 0) return;
    const previousMap = stack[stack.length - 1];
    setUndoStacks((prev) => ({
      ...prev,
      [scenarioId]: prev[scenarioId].slice(0, -1),
    }));
    setProgress((prev) => ({
      ...prev,
      scenarioInterventions: {
        ...prev.scenarioInterventions,
        [scenarioId]: previousMap,
      },
    }));
    setStatusMessage({ text: 'Undid last change.', tone: 'neutral' });
  };

  const handleFindHotspot = () => {
    // Pick the hottest un-upgraded tile where an intervention can be placed
    const candidates = scenario.grid
      .map((tile, idx) => ({ tile, sim: metrics.tiles[idx] }))
      .filter(({ tile }) => {
        const key = getInterventionKey(tile.x, tile.z);
        return (
          !interventions[key] &&
          tile.baseType !== 'water_base' &&
          tile.baseType !== 'park_base'
        );
      })
      .sort((a, b) => b.sim.currentTemp - a.sim.currentTemp);

    if (candidates.length === 0) {
      setStatusMessage({ text: 'All eligible tiles already have cooling upgrades!', tone: 'info' });
      return;
    }

    const best = candidates[0];
    const key = getInterventionKey(best.tile.x, best.tile.z);
    setHighlightKey(key);
    setSelectedTile(best.tile);

    const isBuilding =
      best.tile.baseType === 'building_low' ||
      best.tile.baseType === 'building_mid' ||
      best.tile.baseType === 'building_high' ||
      best.tile.baseType === 'industrial';
    const suggestion = isBuilding ? 'Reflective Roof or Green Roof' : 'Urban Park, Trees, or Cool Pavement';

    setStatusMessage({
      text: `Hottest block found: ${BASE_SURFACE_LABELS[best.tile.baseType]} (${best.tile.x + 1}, ${best.tile.z + 1}) at ${best.sim.currentTemp.toFixed(1)}°C. Suggested upgrade: ${suggestion}.`,
      tone: 'info',
    });
  };

  const handleResetCity = () => {
    setUndoStacks((prev) => ({
      ...prev,
      [scenarioId]: [...prev[scenarioId].slice(-19), interventions],
    }));
    setProgress((prev) => ({
      ...prev,
      scenarioInterventions: {
        ...prev.scenarioInterventions,
        [scenarioId]: {},
      },
    }));
    setHighlightKey(null);
    setStatusMessage({
      text: `Reset ${scenario.name} back to its unmitigated baseline state.`,
      tone: 'neutral',
    });
  };

  const handleSaveSnapshot = (customName?: string) => {
    const snap: CitySnapshot = {
      id: `${Date.now()}`,
      name: customName || `${scenario.name} (${metrics.currentAvgTemp.toFixed(1)}°C)`,
      scenarioId,
      scenarioName: scenario.name,
      createdAt: new Date().toISOString(),
      avgTemp: metrics.currentAvgTemp,
      avgCooling: metrics.avgCooling,
      sustainabilityScore: metrics.sustainabilityScore,
      spent: metrics.spent,
      interventions: { ...interventions },
    };
    setProgress((prev) => ({
      ...prev,
      snapshots: [snap, ...prev.snapshots].slice(0, 16),
    }));
    setSaveFlash(true);
    setTimeout(() => setSaveFlash(false), 1800);
    setStatusMessage({
      text: `Saved snapshot "${snap.name}" locally.`,
      tone: 'info',
    });
  };

  const handleLoadSnapshot = (snap: CitySnapshot) => {
    setScenarioId(snap.scenarioId);
    setProgress((prev) => ({
      ...prev,
      scenarioInterventions: {
        ...prev.scenarioInterventions,
        [snap.scenarioId]: { ...snap.interventions },
      },
    }));
    setActiveTab('simulator');
    setStatusMessage({
      text: `Loaded snapshot "${snap.name}".`,
      tone: 'info',
    });
  };

  const handleDeleteSnapshot = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      snapshots: prev.snapshots.filter((s) => s.id !== id),
    }));
  };

  const handleQuizComplete = (score: number) => {
    setProgress((prev) => ({
      ...prev,
      quizHighScore: Math.max(prev.quizHighScore, score),
      quizAttempts: prev.quizAttempts + 1,
    }));
  };

  const handleResetAllProgress = () => {
    const fresh = clearProgress();
    setProgress(fresh);
    setUndoStacks({ downtown: [], industrial: [], suburban: [], coastal: [] });
    setSelectedTile(null);
    setHighlightKey(null);
    setStatusMessage({
      text: 'All saved simulations, snapshots, challenges, and quiz scores were cleared.',
      tone: 'neutral',
    });
  };

  const activeChallenges = useMemo(
    () => CHALLENGES.filter((c) => c.scenarioId === scenarioId).slice(0, 3),
    [scenarioId]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f9] text-slate-900">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onSaveSnapshot={() => handleSaveSnapshot()}
        saveFlash={saveFlash}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
        {activeTab === 'simulator' && (
          <div className="flex flex-col gap-5">
            {/* Compact Hero Title + Scenario & Heatwave Controls */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl text-balance">
                  Urban Heat Island Mitigation Simulator
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-slate-600">
                  {scenario.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Scenario Switcher */}
                <div className="flex items-center gap-0.5 rounded-lg bg-slate-200/70 p-1">
                  {SCENARIOS.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        setScenarioId(sc.id);
                        setSelectedTile(null);
                        setHighlightKey(null);
                        setStatusMessage(null);
                      }}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        sc.id === scenarioId
                          ? 'bg-white text-slate-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {sc.name}
                    </button>
                  ))}
                </div>

                {/* Heatwave Intensity */}
                <div className="flex items-center gap-0.5 rounded-lg bg-slate-200/70 p-1">
                  {(['moderate', 'severe', 'extreme'] as HeatwaveLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setHeatwave(lvl)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        heatwave === lvl
                          ? 'bg-white text-slate-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {HEATWAVE_OFFSETS[lvl].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Clean Full-Width 5-Metric Readout Bar */}
            <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5 sm:grid-cols-3 lg:grid-cols-5">
              <div>
                <p className="text-[11px] font-medium text-slate-500">Avg District Temp</p>
                <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {metrics.currentAvgTemp.toFixed(1)}°C
                  {metrics.avgCooling > 0.01 && (
                    <span className="ml-2 text-xs font-semibold text-teal-700">
                      -{metrics.avgCooling.toFixed(2)}°C
                    </span>
                  )}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Peak Hotspot</p>
                <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {metrics.currentPeakTemp.toFixed(1)}°C
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Canopy Cover</p>
                <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {metrics.currentCanopyPct.toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Energy Load Cut</p>
                <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-teal-700">
                  -{metrics.energySavedPct.toFixed(1)}%
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-[11px] font-medium text-slate-500">Sustainability Score</p>
                <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {metrics.sustainabilityScore}{' '}
                  <span className="text-xs font-normal text-slate-400">/ 100</span>
                </p>
              </div>
            </div>

            {/* Two-Zone Interactive Sandbox Stage */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
              <div className="lg:col-span-8">
                <CityViewport3D
                  scenario={scenario}
                  interventions={interventions}
                  metrics={metrics}
                  activeTool={activeTool}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  thermalOpacity={thermalOpacity}
                  onThermalOpacityChange={setThermalOpacity}
                  hour={hour}
                  onHourChange={setHour}
                  onTileClick={handleTileClick}
                  highlightKey={highlightKey}
                />
                <p className="mt-2 text-xs text-slate-500">
                  Drag to orbit · Scroll to zoom · Click any tile to apply the selected cooling tool. Switch to{' '}
                  <button
                    type="button"
                    onClick={() => setActiveTab('compare')}
                    className="font-medium text-teal-700 hover:underline cursor-pointer"
                  >
                    Compare
                  </button>{' '}
                  for a wipeable before-and-after heat map.
                </p>
              </div>

              <div className="lg:col-span-4">
                <ToolkitPanel
                  activeTool={activeTool}
                  onToolChange={setActiveTool}
                  metrics={metrics}
                  interventions={interventions}
                  selectedTile={selectedTile}
                  statusMessage={statusMessage}
                  canUndo={undoStacks[scenarioId].length > 0}
                  onUndo={handleUndo}
                  onFindHotspot={handleFindHotspot}
                  onResetCity={handleResetCity}
                />
              </div>
            </div>

            {/* Active Scenario Quick Challenge Tracker */}
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Active Missions · {scenario.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Meet these targets to earn district badges and save your progress locally.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('challenges')}
                  className="flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                >
                  All challenges
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                {activeChallenges.map((ch) => {
                  const ev = ch.evaluate(metrics);
                  const pct = Math.min(100, Math.max(0, (ev.current / ev.target) * 100));
                  return (
                    <div key={ch.id} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-800">
                          {ev.completed && <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0" />}
                          {ch.title}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600">{ev.display}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            ev.completed ? 'bg-teal-600' : 'bg-slate-600'
                          }`}
                          style={{ width: `${ev.completed ? 100 : pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView scenario={scenario} metrics={metrics} />
        )}

        {activeTab === 'compare' && (
          <CompareView
            scenario={scenario}
            interventions={interventions}
            metrics={metrics}
            snapshots={progress.snapshots}
            onSaveNamedSnapshot={handleSaveSnapshot}
            onLoadSnapshot={handleLoadSnapshot}
            onDeleteSnapshot={handleDeleteSnapshot}
          />
        )}

        {activeTab === 'challenges' && (
          <ChallengesView
            scenario={scenario}
            metrics={metrics}
            progress={progress}
            onSelectScenario={(id) => {
              setScenarioId(id);
              setSelectedTile(null);
              setHighlightKey(null);
            }}
            onResetAllProgress={handleResetAllProgress}
          />
        )}

        {activeTab === 'learn' && (
          <LearnQuizView
            quizHighScore={progress.quizHighScore}
            quizAttempts={progress.quizAttempts}
            onQuizComplete={handleQuizComplete}
          />
        )}
      </main>

      <footer className="mt-8 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <span>Urban Heat Island Mitigation Simulator · Educational Spatial Climate Model</span>
          <span>All simulation data, snapshots, and quiz progress are saved locally in your browser.</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
