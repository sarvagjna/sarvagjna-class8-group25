import { InterventionType, ProgressState, ScenarioDefinition } from '../types/sim';

const STORAGE_KEY = 'uhi_mitigation_simulator_v1';

export function getDefaultProgress(): ProgressState {
  return {
    scenarioInterventions: {
      downtown: {},
      industrial: {},
      suburban: {},
      coastal: {},
    },
    completedChallengeIds: [],
    bestCoolingByScenario: {
      downtown: 0,
      industrial: 0,
      suburban: 0,
      coastal: 0,
    },
    bestScoreByScenario: {
      downtown: 0,
      industrial: 0,
      suburban: 0,
      coastal: 0,
    },
    totalPlacedEver: 0,
    quizHighScore: 0,
    quizAttempts: 0,
    snapshots: [],
  };
}

export function loadProgress(): ProgressState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    const defaults = getDefaultProgress();
    return {
      scenarioInterventions: {
        ...defaults.scenarioInterventions,
        ...(parsed.scenarioInterventions ?? {}),
      },
      completedChallengeIds: Array.isArray(parsed.completedChallengeIds) ? parsed.completedChallengeIds : [],
      bestCoolingByScenario: {
        ...defaults.bestCoolingByScenario,
        ...(parsed.bestCoolingByScenario ?? {}),
      },
      bestScoreByScenario: {
        ...defaults.bestScoreByScenario,
        ...(parsed.bestScoreByScenario ?? {}),
      },
      totalPlacedEver: typeof parsed.totalPlacedEver === 'number' ? parsed.totalPlacedEver : 0,
      quizHighScore: typeof parsed.quizHighScore === 'number' ? parsed.quizHighScore : 0,
      quizAttempts: typeof parsed.quizAttempts === 'number' ? parsed.quizAttempts : 0,
      snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
    };
  } catch {
    return getDefaultProgress();
  }
}

export function saveProgress(state: ProgressState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Gracefully skip if storage quota exceeded
  }
}

export function clearProgress(): ProgressState {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return getDefaultProgress();
}

export function countInterventions(map: Record<string, InterventionType>): number {
  return Object.keys(map).length;
}

export function exportProgressJson(state: ProgressState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `urban-heat-island-progress-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function sanitizeScenarioMap(
  id: ScenarioDefinition['id'],
  state: ProgressState
): Record<string, InterventionType> {
  return state.scenarioInterventions[id] ?? {};
}
