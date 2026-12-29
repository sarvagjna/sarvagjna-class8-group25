import React, { useState } from 'react';
import { EDUCATION_CONCEPTS, QUIZ_QUESTIONS } from '../data/education';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';

interface LearnQuizViewProps {
  quizHighScore: number;
  quizAttempts: number;
  onQuizComplete: (score: number) => void;
}

export const LearnQuizView: React.FC<LearnQuizViewProps> = ({
  quizHighScore,
  quizAttempts,
  onQuizComplete,
}) => {
  // Interactive Albedo Reflection Explorer state
  const [albedo, setAlbedo] = useState(0.12);

  // Quiz state
  const [qIndex, setQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [finished, setFinished] = useState(false);

  const absorbedPct = Math.round((1 - albedo) * 100);
  const reflectedPct = Math.round(albedo * 100);
  const estimatedSurfaceTemp = (66 - albedo * 31).toFixed(1); // ~62°C at 0.12 asphalt vs ~42°C at 0.76 cool roof

  const currentQ = QUIZ_QUESTIONS[qIndex];
  const score = answers.reduce(
    (sum, ans, idx) => (ans === QUIZ_QUESTIONS[idx].correctIndex ? sum + 1 : sum),
    0
  );

  const handleSelectOption = (optIdx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(optIdx);
    const updated = [...answers];
    updated[qIndex] = optIdx;
    setAnswers(updated);
  };

  const handleNext = () => {
    if (qIndex + 1 < QUIZ_QUESTIONS.length) {
      setQIndex(qIndex + 1);
      setSelectedOption(null);
    } else {
      setFinished(true);
      onQuizComplete(score);
    }
  };

  const handleRestartQuiz = () => {
    setQIndex(0);
    setSelectedOption(null);
    setAnswers([]);
    setFinished(false);
  };

  const presetSurfaces = [
    { label: 'Dark Asphalt', val: 0.08 },
    { label: 'Urban Grass', val: 0.25 },
    { label: 'Cool Pavement', val: 0.52 },
    { label: 'Cool Roof', val: 0.78 },
  ];

  const rankLabel =
    score >= 9
      ? 'Cool City Architect'
      : score >= 7
        ? 'Urban Climate Strategist'
        : score >= 4
          ? 'Heat Island Investigator'
          : 'Heat Explorer';

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="text-xs font-medium text-teal-700">
          Urban Climatology Primer & Knowledge Check
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Understand the Science Behind Urban Heat
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Explore the physical principles that drive city overheating, test how surface reflectance works interactively, and check your knowledge with a 10-question quiz.
        </p>
      </div>

      {/* Interactive Albedo Reflection Simulator */}
      <section className="grid grid-cols-1 gap-6 rounded-xl border border-slate-200 bg-white p-6 lg:grid-cols-12 items-center">
        <div className="lg:col-span-5">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Interactive Albedo Lab
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Drag the albedo slider to see how light-colored surfaces bounce incoming sunlight back to space while dark surfaces trap it as heat.
          </p>

          <div className="mt-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <label htmlFor="albedo-lab">Surface Albedo</label>
              <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                {albedo.toFixed(2)}
              </span>
            </div>
            <input
              id="albedo-lab"
              type="range"
              min={0.05}
              max={0.85}
              step={0.01}
              value={albedo}
              onChange={(e) => setAlbedo(Number(e.target.value))}
              className="sim-slider mt-2 w-full"
            />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {presetSurfaces.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setAlbedo(p.val)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                >
                  {p.label} ({p.val})
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 font-mono tabular-nums">
            <div>
              <p className="font-sans text-[11px] text-slate-500">Reflected</p>
              <p className="text-lg font-semibold text-sky-700">{reflectedPct}%</p>
            </div>
            <div>
              <p className="font-sans text-[11px] text-slate-500">Absorbed</p>
              <p className="text-lg font-semibold text-orange-700">{absorbedPct}%</p>
            </div>
            <div>
              <p className="font-sans text-[11px] text-slate-500">Peak Surface</p>
              <p className="text-lg font-semibold text-slate-900">{estimatedSurfaceTemp}°C</p>
            </div>
          </div>
        </div>

        {/* Crisp Scientific SVG Diagram */}
        <div className="lg:col-span-7">
          <svg
            viewBox="0 0 560 220"
            className="h-auto w-full rounded-lg border border-slate-200 bg-gradient-to-b from-sky-50 to-white"
            role="img"
            aria-label="Diagram comparing reflected sunlight versus absorbed heat based on surface albedo"
          >
            {/* Sun */}
            <circle cx="80" cy="48" r="22" fill="#facc15" />
            <text x="80" y="92" textAnchor="middle" fontSize="11" fill="#475569" fontFamily="Plus Jakarta Sans">
              Incoming Solar (100%)
            </text>

            {/* Incoming ray */}
            <line
              x1="104"
              y1="62"
              x2="265"
              y2="162"
              stroke="#eab308"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <polygon points="274,168 258,167 265,154" fill="#eab308" />

            {/* Reflected ray (thickness scales with albedo) */}
            <line
              x1="286"
              y1="162"
              x2="455"
              y2="52"
              stroke="#0284c7"
              strokeWidth={Math.max(1.5, albedo * 10)}
              strokeOpacity={Math.max(0.25, albedo + 0.15)}
              strokeLinecap="round"
            />
            <polygon points="464,46 449,47 456,60" fill="#0284c7" opacity={Math.max(0.3, albedo + 0.2)} />
            <text x="415" y="42" textAnchor="middle" fontSize="12" fontWeight="600" fill="#0369a1" fontFamily="IBM Plex Mono">
              Reflected {reflectedPct}%
            </text>

            {/* Absorbed heat arrows rising (thickness scales with 1 - albedo) */}
            {[230, 275, 320].map((hx, idx) => (
              <g key={hx} opacity={Math.max(0.18, 1 - albedo)}>
                <path
                  d={`M${hx},160 Q${hx - 6 + idx * 2},142 ${hx + 4},126`}
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth={Math.max(1.2, (1 - albedo) * 5)}
                  strokeLinecap="round"
                />
                <polygon
                  points={`${hx + 4},118 ${hx - 1},128 ${hx + 9},128`}
                  fill="#dc2626"
                />
              </g>
            ))}
            <text x="275" y="108" textAnchor="middle" fontSize="12" fontWeight="600" fill="#b91c1c" fontFamily="IBM Plex Mono">
              Stored Heat {absorbedPct}%
            </text>

            {/* Surface Slab (grayness matches albedo) */}
            <rect
              x="40"
              y="168"
              width="480"
              height="34"
              rx="6"
              fill={`rgb(${Math.round(35 + albedo * 210)}, ${Math.round(42 + albedo * 204)}, ${Math.round(52 + albedo * 195)})`}
              stroke="#94a3b8"
              strokeWidth="1"
            />
            <text
              x="280"
              y="189"
              textAnchor="middle"
              fontSize="12"
              fontWeight="600"
              fill={albedo > 0.45 ? '#0f172a' : '#f8fafc'}
              fontFamily="IBM Plex Mono"
            >
              Est. Afternoon Surface: {estimatedSurfaceTemp}°C
            </text>
          </svg>
        </div>
      </section>

      {/* Educational Concept Cards */}
      <section>
        <h2 className="font-display text-xl font-semibold text-slate-900 mb-4">
          Key Scientific Concepts
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {EDUCATION_CONCEPTS.map((concept) => (
            <article
              key={concept.id}
              className="flex flex-col rounded-xl border border-slate-200 bg-white p-5"
            >
              <p className="font-mono text-[11px] font-medium text-teal-700">
                {concept.keyMetric}
              </p>
              <h3 className="mt-1 font-display text-lg font-semibold text-slate-900">
                {concept.title}
              </h3>
              <p className="mt-2 text-sm font-medium text-slate-700 leading-relaxed">
                {concept.summary}
              </p>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                {concept.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Environmental Knowledge Quiz */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Environmental Knowledge Quiz
            </h2>
            <p className="text-xs text-slate-500">
              10 questions covering urban heat science, cooling strategies, and air quality.
            </p>
          </div>
          <p className="font-mono text-xs tabular-nums text-slate-600">
            Best score: {quizHighScore} / {QUIZ_QUESTIONS.length} · Attempts: {quizAttempts}
          </p>
        </div>

        {!finished ? (
          <div className="mt-5 max-w-3xl">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Question {qIndex + 1} of {QUIZ_QUESTIONS.length} · {currentQ.topic}
              </span>
              <span className="font-mono tabular-nums">Score so far: {score}</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-teal-600 transition-all duration-200"
                style={{ width: `${((qIndex + (selectedOption !== null ? 1 : 0)) / QUIZ_QUESTIONS.length) * 100}%` }}
              />
            </div>

            <h3 className="mt-5 font-display text-lg font-semibold text-slate-900 sm:text-xl">
              {currentQ.question}
            </h3>

            <div className="mt-4 flex flex-col gap-2.5">
              {currentQ.options.map((opt, idx) => {
                const answered = selectedOption !== null;
                const isChosen = selectedOption === idx;
                const isCorrect = idx === currentQ.correctIndex;
                let style = 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50';
                if (answered) {
                  if (isCorrect) style = 'border-teal-600 bg-teal-50 text-teal-950 font-medium';
                  else if (isChosen) style = 'border-red-400 bg-red-50 text-red-900';
                  else style = 'border-slate-200 bg-slate-50 text-slate-500';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectOption(idx)}
                    disabled={answered}
                    className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors cursor-pointer disabled:cursor-default ${style}`}
                  >
                    <span>{opt}</span>
                    {answered && isCorrect && (
                      <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0" />
                    )}
                    {answered && isChosen && !isCorrect && (
                      <XCircle className="h-4 w-4 text-red-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedOption !== null && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">
                  {selectedOption === currentQ.correctIndex ? 'Correct.' : 'Not quite.'}
                </p>
                <p className="mt-1">{currentQ.explanation}</p>
                <button
                  type="button"
                  onClick={handleNext}
                  className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 cursor-pointer"
                >
                  {qIndex + 1 < QUIZ_QUESTIONS.length ? 'Next Question' : 'View Results'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-6 max-w-xl">
            <p className="text-xs font-medium text-teal-700">Quiz Completed</p>
            <h3 className="mt-1 font-display text-3xl font-bold text-slate-900">
              {score} / {QUIZ_QUESTIONS.length} · {rankLabel}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Your highest score is automatically saved in your browser progress dashboard. Try switching back to the 3D simulator to put these cooling strategies into practice.
            </p>
            <button
              type="button"
              onClick={handleRestartQuiz}
              className="mt-4 flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retake Quiz
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
