import React from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { INTERVENTION_LIST } from '../data/interventions';
import { ZONE_META } from '../sim/engine';
import { HeatZone, ScenarioDefinition, SimulationMetrics } from '../types/sim';

interface AnalyticsViewProps {
  scenario: ScenarioDefinition;
  metrics: SimulationMetrics;
}

const ZONE_ORDER: HeatZone[] = ['cool', 'mild', 'warm', 'hot', 'extreme'];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ scenario, metrics }) => {
  const zoneData = ZONE_ORDER.map((z) => ({
    zone: ZONE_META[z].label,
    range: ZONE_META[z].range,
    Baseline: metrics.zoneCountsBaseline[z],
    Mitigated: metrics.zoneCountsCurrent[z],
    color: ZONE_META[z].color,
  }));

  const interventionData = INTERVENTION_LIST.map((item) => {
    const count = metrics.interventionCounts[item.id];
    return {
      name: item.shortName,
      count,
      spend: count * item.cost,
      coolingPower: Number((count * item.localCooling * 0.12).toFixed(2)),
      color: item.color,
    };
  });

  const scoreParts = [
    { label: 'Temperature Cooling', value: metrics.scoreBreakdown.cooling, max: 30, color: '#0d9488' },
    { label: 'Tree & Roof Canopy', value: metrics.scoreBreakdown.canopy, max: 20, color: '#15803d' },
    { label: 'Surface Albedo', value: metrics.scoreBreakdown.albedo, max: 15, color: '#0284c7' },
    { label: 'Energy Efficiency', value: metrics.scoreBreakdown.energy, max: 15, color: '#d97706' },
    { label: 'Air Quality Gain', value: metrics.scoreBreakdown.airQuality, max: 10, color: '#65a30d' },
    { label: 'Budget Discipline', value: metrics.scoreBreakdown.budget, max: 10, color: '#475569' },
  ];

  const aqiTextClass =
    metrics.currentAqi > 150
      ? 'text-red-700'
      : metrics.currentAqi > 100
        ? 'text-orange-700'
        : metrics.currentAqi > 50
          ? 'text-amber-700'
          : 'text-emerald-700';

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs font-medium text-teal-700">
          {scenario.name} · Quantitative Climate Telemetry
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Temperature, Pollution & Energy Analytics
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Evaluate how your interventions reshape the 24-hour urban heat curve, reduce peak air-conditioning electricity demand, and improve neighborhood air quality.
        </p>
      </div>

      {/* Top 4 KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Average City Temperature</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
              {metrics.currentAvgTemp.toFixed(1)}°C
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums text-teal-700">
              {metrics.avgCooling > 0.01 ? `-${metrics.avgCooling.toFixed(2)}°C` : 'Baseline'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Before: {metrics.baselineAvgTemp.toFixed(1)}°C · Rural: {metrics.ruralTemp.toFixed(1)}°C
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Peak Cooling Energy Load</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
              {metrics.currentEnergyMw.toFixed(1)}
            </span>
            <span className="text-xs font-medium text-slate-500">MW</span>
            <span className="font-mono text-xs font-semibold tabular-nums text-teal-700">
              -{metrics.energySavedPct.toFixed(1)}%
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Saves {metrics.annualMwhSaved.toLocaleString()} MWh/yr (${Math.round(metrics.annualCostSavedUsd / 1000).toLocaleString()}k)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Air Quality Index (AQI)</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
              {metrics.currentAqi}
            </span>
            <span className={`text-xs font-semibold ${aqiTextClass}`}>
              {metrics.aqiCategory}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            PM2.5: {metrics.currentPm25} µg/m³ · NO₂: {metrics.currentNo2} ppb
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Sustainability Score</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
              {metrics.sustainabilityScore}
            </span>
            <span className="font-mono text-sm text-slate-400">/ 100</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Canopy {metrics.currentCanopyPct.toFixed(1)}% · Albedo {metrics.currentAlbedo.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Primary Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 24-Hour Diurnal Temperature Curve */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                24-Hour Diurnal Temperature Profile
              </h2>
              <p className="text-xs text-slate-500">
                Notice how dense urban surfaces hold stored heat after sunset compared with open rural ground.
              </p>
            </div>
          </div>
          <div className="mt-4 h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={metrics.hourlyCurve} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} interval={2} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  unit="°C"
                  domain={['dataMin - 2', 'dataMax + 2']}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    borderColor: '#cbd5e1',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="baseline"
                  name="Baseline City (°C)"
                  fill="#fee2e2"
                  stroke="#dc2626"
                  strokeWidth={2}
                  fillOpacity={0.35}
                />
                <Line
                  type="monotone"
                  dataKey="current"
                  name="Mitigated City (°C)"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="rural"
                  name="Rural Reference (°C)"
                  stroke="#64748b"
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Heat Intensity Zones Distribution */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Heat Intensity Zones
          </h2>
          <p className="text-xs text-slate-500">
            Number of city blocks (out of 144) in each thermal band, before vs. after mitigation.
          </p>
          <div className="mt-4 h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="zone" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    borderColor: '#cbd5e1',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Baseline" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Mitigated" radius={[4, 4, 0, 0]}>
                  {zoneData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Secondary Row: Score Breakdown & Environmental Co-Benefits */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sustainability Score Breakdown */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Sustainability Score Breakdown
            </h2>
            <span className="font-mono text-sm font-semibold tabular-nums text-teal-700">
              {metrics.sustainabilityScore} / 100
            </span>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            {scoreParts.map((part) => (
              <div key={part.label}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{part.label}</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {part.value} / {part.max}
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${(part.value / part.max) * 100}%`,
                      backgroundColor: part.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pollution, Carbon & Stormwater + Deployments */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Environmental & Pollution Indicators
          </h2>
          <div className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-slate-600">PM2.5 Fine Particulates</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {metrics.currentPm25} µg/m³
                <span className="ml-2 text-xs text-slate-500">(from {metrics.baselinePm25})</span>
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-slate-600">Nitrogen Dioxide (NO₂)</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {metrics.currentNo2} ppb
                <span className="ml-2 text-xs text-slate-500">(from {metrics.baselineNo2})</span>
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-slate-600">CO₂ Emissions Avoided</span>
              <span className="font-mono tabular-nums font-medium text-teal-700">
                {metrics.co2AvoidedTons.toFixed(1)} tons / yr
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-slate-600">Stormwater Captured</span>
              <span className="font-mono tabular-nums font-medium text-sky-700">
                {metrics.stormwaterM3.toLocaleString()} m³ / yr
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-slate-600">Mean Surface Albedo</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {metrics.currentAlbedo.toFixed(3)}
                <span className="ml-2 text-xs text-slate-500">(from {metrics.baselineAlbedo.toFixed(3)})</span>
              </span>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold text-slate-700 mb-2">
              Installed Solutions Mix ({Object.values(metrics.interventionCounts).reduce((a, b) => a + b, 0)} total)
            </h3>
            <div className="h-[130px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={interventionData} layout="vertical" margin={{ top: 0, right: 16, left: 10, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={76} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip
                    formatter={(value: unknown) => [`$${String(value)}k spent`, 'Budget']}
                    contentStyle={{ borderRadius: 8, borderColor: '#cbd5e1', fontSize: 12 }}
                  />
                  <Bar dataKey="spend" radius={[0, 4, 4, 0]}>
                    {interventionData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
