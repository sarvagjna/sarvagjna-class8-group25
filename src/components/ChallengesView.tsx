import React from 'react';
import { CHALLENGES } from '../data/education';
import { SCENARIOS } from '../data/scenarios';
import { exportProgressJson } from '../sim/storage';
import { ProgressState, ScenarioDefinition, SimulationMetrics } from '../types/sim';
import { Award, CheckCircle2, Circle, Download, RotateCcw } from 'lucide-react';

interface ChallengesViewProps {
  scenario: ScenarioDefinition;
  metrics: SimulationMetrics;
  progress: ProgressState;
  onSelectScenario: (id: ScenarioDefinition['id']) => void;
  onResetAllProgress: () => void;
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  scenario,
  metrics,
  progress,
  onSelectScenario,
  onResetAllProgress,
}) => {
  const scenarioChallenges = CHALLENGES.filter((c) => c.scenarioId === scenario.id);
  const completedCount = progress.completedChallengeIds.length;

  const badges = [
    {
      id: 'first_plan',
      title: 'Urban Forester',
      desc: 'Place at least 5 cooling interventions across any city.',
      unlocked: progress.totalPlacedEver >= 5,
    },
    {
      id: 'cool_2',
      title: 'Heatwave Breaker',
      desc: 'Drop any district average temperature by 2.0°C or more.',
      unlocked: Object.values(progress.bestCoolingByScenario).some((v) => v >= 2.0),
    },
    {
      id: 'score_75',
      title: 'Climate Architect',
      desc: 'Reach a Sustainability Score of 75+ in any scenario.',
      unlocked: Object.values(progress.bestScoreByScenario).some((v) => v >= 75),
    },
    {
      id: 'quiz_pro',
      title: 'Heat Science Scholar',
      desc: 'Score 8 out of 10 or higher on the environmental quiz.',
      unlocked: progress.quizHighScore >= 8,
    },
    {
      id: 'snapshot_keeper',
      title: 'Scenario Strategist',
      desc: 'Save at least one named city snapshot for comparison.',
      unlocked: progress.snapshots.length >= 1,
    },
    {
      id: 'challenge_5',
      title: 'Resilient Planner',
      desc: 'Complete 5 or more scenario challenges.',
      unlocked: completedCount >= 5,
    },
  ];

  const unlockedBadges = badges.filter((b) => b.unlocked).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-700">
            Progress Saved Locally · {completedCount} of {CHALLENGES.length} Challenges Complete
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Challenges & Progress Dashboard
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Complete realistic urban cooling missions across all four city districts and track your environmental mastery over time.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportProgressJson(progress)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={onResetAllProgress}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Data
          </button>
        </div>
      </div>

      {/* Progress Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Challenges Completed</p>
          <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {completedCount} <span className="text-base font-normal text-slate-400">/ {CHALLENGES.length}</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Badges Unlocked</p>
          <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {unlockedBadges} <span className="text-base font-normal text-slate-400">/ {badges.length}</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Solutions Deployed</p>
          <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {progress.totalPlacedEver}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Quiz Best Score</p>
          <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {progress.quizHighScore} <span className="text-base font-normal text-slate-400">/ 10</span>
          </p>
        </div>
      </div>

      {/* Scenario Switcher for Challenges */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 w-fit">
        {SCENARIOS.map((sc) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => onSelectScenario(sc.id)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              sc.id === scenario.id
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            {sc.name}
          </button>
        ))}
      </div>

      {/* Active Scenario Challenges List */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {scenarioChallenges.map((ch) => {
          const ev = ch.evaluate(metrics);
          const everCompleted = ev.completed || progress.completedChallengeIds.includes(ch.id);
          const pct = Math.min(100, Math.max(0, (ev.current / ev.target) * 100));
          return (
            <div
              key={ch.id}
              className={`flex flex-col justify-between rounded-xl border p-5 ${
                everCompleted ? 'border-teal-300 bg-teal-50/40' : 'border-slate-200 bg-white'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{ch.targetLabel}</p>
                    <h3 className="mt-0.5 font-display text-lg font-semibold text-slate-900">
                      {ch.title}
                    </h3>
                  </div>
                  {everCompleted ? (
                    <CheckCircle2 className="h-5 w-5 text-teal-600 shrink-0" />
                  ) : (
                    <Circle className="h-5 w-5 text-slate-300 shrink-0" />
                  )}
                </div>
                <p className="mt-1.5 text-sm text-slate-600">{ch.description}</p>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className={everCompleted ? 'font-semibold text-teal-700' : 'text-slate-600'}>
                    {everCompleted ? 'Completed' : 'In progress'}
                  </span>
                  <span className="text-slate-700">{ev.display}</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      everCompleted ? 'bg-teal-600' : 'bg-slate-600'
                    }`}
                    style={{ width: `${everCompleted ? 100 : pct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Achievements Grid + District Personal Bests */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Achievement Badges
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {badges.map((badge) => (
              <div
                key={badge.id}
                className={`flex items-start gap-3 rounded-lg border p-3.5 ${
                  badge.unlocked
                    ? 'border-teal-200 bg-teal-50/40'
                    : 'border-slate-200 bg-slate-50/60 opacity-75'
                }`}
              >
                <Award
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    badge.unlocked ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                <div>
                  <p className="text-sm font-semibold text-slate-900">{badge.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{badge.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Best Results by City
          </h2>
          <div className="mt-3 divide-y divide-slate-100 text-sm">
            {SCENARIOS.map((sc) => (
              <div key={sc.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium text-slate-900">{sc.name}</p>
                  <p className="text-xs text-slate-500">{sc.subtitle}</p>
                </div>
                <div className="text-right font-mono text-xs tabular-nums">
                  <p className="font-semibold text-teal-700">
                    -{(progress.bestCoolingByScenario[sc.id] ?? 0).toFixed(2)}°C peak
                  </p>
                  <p className="text-slate-500">
                    Score {progress.bestScoreByScenario[sc.id] ?? 0} / 100
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
