import { ChallengeDefinition, QuizQuestion } from '../types/sim';

export const CHALLENGES: ChallengeDefinition[] = [
  // Downtown Core
  {
    id: 'dt_cool_2',
    scenarioId: 'downtown',
    title: 'Break the Heat Core',
    description: 'Lower the Downtown Core average temperature by at least 2.0°C during the afternoon peak.',
    targetLabel: 'Cool by ≥ 2.0°C',
    evaluate: (m) => ({
      current: Math.max(0, m.avgCooling),
      target: 2.0,
      completed: m.avgCooling >= 2.0,
      display: `${m.avgCooling.toFixed(2)} / 2.00 °C`,
    }),
  },
  {
    id: 'dt_canopy_18',
    scenarioId: 'downtown',
    title: 'Urban Canopy Corridor',
    description: 'Expand tree and vegetated roof coverage across Downtown streets and towers.',
    targetLabel: 'Canopy ≥ 18%',
    evaluate: (m) => ({
      current: m.currentCanopyPct,
      target: 18,
      completed: m.currentCanopyPct >= 18,
      display: `${m.currentCanopyPct.toFixed(1)} / 18.0 %`,
    }),
  },
  {
    id: 'dt_energy_14',
    scenarioId: 'downtown',
    title: 'Trim Peak AC Load',
    description: 'Cut peak city electricity demand for cooling by at least 14% through roofs and shade.',
    targetLabel: 'Energy Saved ≥ 14%',
    evaluate: (m) => ({
      current: m.energySavedPct,
      target: 14,
      completed: m.energySavedPct >= 14,
      display: `${m.energySavedPct.toFixed(1)} / 14.0 %`,
    }),
  },
  {
    id: 'dt_score_70',
    scenarioId: 'downtown',
    title: 'Resilient Downtown',
    description: 'Reach a composite Sustainability Score of 70 or higher while staying in budget.',
    targetLabel: 'Score ≥ 70',
    evaluate: (m) => ({
      current: m.sustainabilityScore,
      target: 70,
      completed: m.sustainabilityScore >= 70 && m.remaining >= 0,
      display: `${m.sustainabilityScore} / 70 pts`,
    }),
  },
  {
    id: 'dt_no_extreme',
    scenarioId: 'downtown',
    title: 'Eliminate Extreme Zones',
    description: 'Bring down the city hotspots so 5 or fewer tiles remain in the Extreme heat zone.',
    targetLabel: 'Extreme Tiles ≤ 5',
    evaluate: (m) => {
      const ex = m.zoneCountsCurrent.extreme;
      return {
        current: Math.max(0, 20 - ex),
        target: 15,
        completed: ex <= 5,
        display: `${ex} extreme (goal ≤ 5)`,
      };
    },
  },

  // Industrial Belt
  {
    id: 'ind_cool_2_5',
    scenarioId: 'industrial',
    title: 'Cool the Warehouses',
    description: 'Drop the Industrial Belt average temperature by at least 2.5°C.',
    targetLabel: 'Cool by ≥ 2.5°C',
    evaluate: (m) => ({
      current: Math.max(0, m.avgCooling),
      target: 2.5,
      completed: m.avgCooling >= 2.5,
      display: `${m.avgCooling.toFixed(2)} / 2.50 °C`,
    }),
  },
  {
    id: 'ind_albedo_30',
    scenarioId: 'industrial',
    title: 'Reflective Roof Drive',
    description: 'Lift the district mean surface albedo to 0.30 or higher using cool roofs and pavements.',
    targetLabel: 'Mean Albedo ≥ 0.30',
    evaluate: (m) => ({
      current: m.currentAlbedo,
      target: 0.3,
      completed: m.currentAlbedo >= 0.3,
      display: `${m.currentAlbedo.toFixed(2)} / 0.30`,
    }),
  },
  {
    id: 'ind_pm25',
    scenarioId: 'industrial',
    title: 'Cleaner Industrial Air',
    description: 'Bring PM2.5 particulate concentration down to 41 µg/m³ or lower with vegetative buffers.',
    targetLabel: 'PM2.5 ≤ 41 µg/m³',
    evaluate: (m) => {
      const drop = Math.max(0, 48 - m.currentPm25);
      return {
        current: drop,
        target: 7,
        completed: m.currentPm25 <= 41,
        display: `${m.currentPm25.toFixed(1)} µg/m³ (goal ≤ 41)`,
      };
    },
  },
  {
    id: 'ind_score_72',
    scenarioId: 'industrial',
    title: 'Green Logistics Hub',
    description: 'Achieve a Sustainability Score of 72 or higher across the freight district.',
    targetLabel: 'Score ≥ 72',
    evaluate: (m) => ({
      current: m.sustainabilityScore,
      target: 72,
      completed: m.sustainabilityScore >= 72,
      display: `${m.sustainabilityScore} / 72 pts`,
    }),
  },

  // Suburban Strip
  {
    id: 'sub_cool_1_8',
    scenarioId: 'suburban',
    title: 'Shade the Strip Mall',
    description: 'Cool the Suburban Strip by at least 1.8°C using trees, parks, and cool pavement.',
    targetLabel: 'Cool by ≥ 1.8°C',
    evaluate: (m) => ({
      current: Math.max(0, m.avgCooling),
      target: 1.8,
      completed: m.avgCooling >= 1.8,
      display: `${m.avgCooling.toFixed(2)} / 1.80 °C`,
    }),
  },
  {
    id: 'sub_stormwater',
    scenarioId: 'suburban',
    title: 'Sponge Neighborhood',
    description: 'Capture at least 3,000 m³/yr of stormwater using parks, trees, green roofs, and permeable paving.',
    targetLabel: 'Stormwater ≥ 3,000 m³',
    evaluate: (m) => ({
      current: m.stormwaterM3,
      target: 3000,
      completed: m.stormwaterM3 >= 3000,
      display: `${Math.round(m.stormwaterM3).toLocaleString()} / 3,000 m³`,
    }),
  },
  {
    id: 'sub_budget_saver',
    scenarioId: 'suburban',
    title: 'Smart Budget Planner',
    description: 'Reach at least 1.2°C of cooling while keeping $90k or more remaining in the budget.',
    targetLabel: '≥ 1.2°C & ≥ $90k left',
    evaluate: (m) => ({
      current: m.avgCooling,
      target: 1.2,
      completed: m.avgCooling >= 1.2 && m.remaining >= 90,
      display: `${m.avgCooling.toFixed(2)}°C · $${m.remaining}k left`,
    }),
  },
  {
    id: 'sub_score_74',
    scenarioId: 'suburban',
    title: 'Model Eco-Suburb',
    description: 'Achieve a Sustainability Score of 74 or higher.',
    targetLabel: 'Score ≥ 74',
    evaluate: (m) => ({
      current: m.sustainabilityScore,
      target: 74,
      completed: m.sustainabilityScore >= 74,
      display: `${m.sustainabilityScore} / 74 pts`,
    }),
  },

  // Coastal Transit
  {
    id: 'coa_cool_1_8',
    scenarioId: 'coastal',
    title: 'Extend the Sea Breeze',
    description: 'Carry coastal cooling inland to lower the district average temperature by 1.8°C.',
    targetLabel: 'Cool by ≥ 1.8°C',
    evaluate: (m) => ({
      current: Math.max(0, m.avgCooling),
      target: 1.8,
      completed: m.avgCooling >= 1.8,
      display: `${m.avgCooling.toFixed(2)} / 1.80 °C`,
    }),
  },
  {
    id: 'coa_energy_12',
    scenarioId: 'coastal',
    title: 'Low-Carbon Transit Hub',
    description: 'Reduce peak cooling electricity load by at least 12%.',
    targetLabel: 'Energy Saved ≥ 12%',
    evaluate: (m) => ({
      current: m.energySavedPct,
      target: 12,
      completed: m.energySavedPct >= 12,
      display: `${m.energySavedPct.toFixed(1)} / 12.0 %`,
    }),
  },
  {
    id: 'coa_score_76',
    scenarioId: 'coastal',
    title: 'Climate-Ready Coast',
    description: 'Reach a Sustainability Score of 76 or higher along the Coastal Transit district.',
    targetLabel: 'Score ≥ 76',
    evaluate: (m) => ({
      current: m.sustainabilityScore,
      target: 76,
      completed: m.sustainabilityScore >= 76,
      display: `${m.sustainabilityScore} / 76 pts`,
    }),
  },
];

export const EDUCATION_CONCEPTS = [
  {
    id: 'albedo',
    title: 'The Albedo Effect',
    summary: 'Albedo measures how strongly a surface reflects sunlight on a scale from 0 (absorbs all light) to 1 (reflects all light).',
    keyMetric: 'Dark asphalt: 0.08 · Cool roof: 0.76',
    detail:
      'Dark roads and tar roofs absorb over 85% of solar radiation and turn it into heat. Switching to high-albedo white roofs or light-toned pavements bounces sunlight straight back into the atmosphere before it warms the city.',
  },
  {
    id: 'evapotranspiration',
    title: 'Evapotranspiration',
    summary: 'Trees and plants release water vapor through microscopic leaf pores, acting like silent, solar-powered air conditioners.',
    keyMetric: 'Shade + vapor: 1.5–4.5°C cooler',
    detail:
      'Turning liquid water into vapor absorbs substantial latent heat from the surrounding air. Combined with direct shade that stops pavement from warming in the first place, urban parks lower temperatures for several blocks downwind.',
  },
  {
    id: 'urban_canyon',
    title: 'Urban Canyon Geometry',
    summary: 'Tall buildings flanking narrow streets trap reflected sunlight during the day and block heat from escaping to the night sky.',
    keyMetric: 'Night UHI gap: up to +6°C',
    detail:
      'In a wide rural field, warm ground radiates infrared energy upward freely at dusk. In a skyscraper canyon, buildings intercept that radiation and reduce wind flow, causing the strongest heat island spike after sunset.',
  },
  {
    id: 'thermal_mass',
    title: 'Thermal Mass & Heat Storage',
    summary: 'Concrete, brick, and asphalt act like giant batteries that store daytime solar heat and slowly release it all night.',
    keyMetric: 'Peak release: 18:00–02:00',
    detail:
      'Even when the afternoon sun sets, dense urban materials stay hot for hours. That limits overnight recovery for residents and forces air conditioners to keep running, adding even more waste heat outdoors.',
  },
  {
    id: 'roof_strategies',
    title: 'Green Roofs vs. Cool Roofs',
    summary: 'Both reduce rooftop heat gain, yet they excel at different city goals.',
    keyMetric: 'Cool Roof: albedo · Green Roof: stormwater + insulation',
    detail:
      'Reflective cool roofs typically cost less and bounce back maximum peak sunlight immediately. Green roofs add soil insulation, hold back heavy stormwater runoff, support biodiversity, and filter fine dust from the air.',
  },
  {
    id: 'heat_equity',
    title: 'Heat Equity & Public Health',
    summary: 'Within a single city, neighborhoods with fewer trees and more highways can run 4–7°C hotter than leafy districts.',
    keyMetric: 'Vulnerable zones need priority shade',
    detail:
      'Extreme heat is one of the deadliest weather hazards worldwide. Prioritizing street trees, parks, and cool roofs in dense lower-income blocks delivers the greatest public health benefit per dollar spent.',
  },
];

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    topic: 'Core Science',
    question: 'What is the primary cause of the Urban Heat Island (UHI) effect?',
    options: [
      'Cities sit closer to the Sun than surrounding rural areas',
      'Dark, impervious materials absorb solar heat and replace cooling vegetation',
      'Ocean tides push warm air into inland neighborhoods',
      'Trees absorb too much oxygen during summer afternoons',
    ],
    correctIndex: 1,
    explanation:
      'Urban areas swap soil and vegetation for dark asphalt, concrete, and rooftops. Those surfaces absorb more sunlight, prevent evaporative cooling, and release stored heat slowly.',
  },
  {
    id: 2,
    topic: 'Albedo',
    question: 'Which surface has the highest albedo (reflects the greatest share of sunlight)?',
    options: [
      'Fresh dark asphalt road',
      'Tar-and-gravel warehouse roof',
      'Reflective white cool roof membrane',
      'Unshaded gray concrete parking lot',
    ],
    correctIndex: 2,
    explanation:
      'A reflective white cool roof can have an albedo of 0.70–0.85, reflecting most incoming sunlight compared with dark asphalt (0.05–0.12).',
  },
  {
    id: 3,
    topic: 'Timing',
    question: 'When is the temperature difference between a dense city center and nearby countryside usually largest?',
    options: [
      'At sunrise (06:00)',
      'Midday directly at solar noon',
      'A few hours after sunset at night',
      'During heavy winter snowstorms',
    ],
    correctIndex: 2,
    explanation:
      'After sunset, open rural ground radiates heat quickly to the sky, whereas urban buildings and asphalt slowly release stored thermal mass and trap infrared heat inside street canyons.',
  },
  {
    id: 4,
    topic: 'Nature-Based Solutions',
    question: 'By what two mechanisms do street trees cool urban sidewalks?',
    options: [
      'Albedo glare and sound absorption',
      'Direct shade and evapotranspiration',
      'Soil compaction and wind blocking',
      'Nighttime respiration and root heat',
    ],
    correctIndex: 1,
    explanation:
      'Tree canopies block solar radiation from hitting pavement (shade) and evaporate water vapor through leaves (evapotranspiration), which absorbs latent heat from the air.',
  },
  {
    id: 5,
    topic: 'Roofs',
    question: 'Which co-benefit is unique to a green roof compared with a painted reflective cool roof?',
    options: [
      'Reducing rooftop temperature immediately',
      'Capturing and slowing stormwater runoff during heavy rain',
      'Lowering indoor summer air-conditioning bills',
      'Working on flat commercial warehouses',
    ],
    correctIndex: 1,
    explanation:
      'While both roof types cut rooftop heat and energy demand, a green roof’s growing soil and plants absorb rainwater, easing urban flood pressure and creating habitat.',
  },
  {
    id: 6,
    topic: 'Energy Feedback',
    question: 'How does widespread air-conditioning use worsen the outdoor Urban Heat Island?',
    options: [
      'AC units exhaust waste heat directly into surrounding street canyons',
      'AC units reflect sunlight back down to the ground',
      'AC refrigerants absorb tree canopy moisture',
      'Indoor cooling lowers outdoor air pressure too rapidly',
    ],
    correctIndex: 0,
    explanation:
      'Air conditioners move heat from indoors to outdoors—and add extra electrical waste heat from their compressors—creating a positive feedback loop during heatwaves.',
  },
  {
    id: 7,
    topic: 'Urban Geometry',
    question: 'What is an "urban canyon" in climatology?',
    options: [
      'A dry riverbed passing through city parks',
      'A narrow street flanked by tall buildings that trap heat and reduce airflow',
      'An underground subway station with cold ventilation',
      'A steep concrete highway ramp outside town',
    ],
    correctIndex: 1,
    explanation:
      'Tall building walls bounce sunlight multiple times downward and narrow the sky view factor, blocking nighttime radiative cooling and slowing natural wind ventilation.',
  },
  {
    id: 8,
    topic: 'Air Quality',
    question: 'Why do hotter cities often experience worse ground-level smog (ozone) and air quality?',
    options: [
      'Hotter temperatures speed up chemical reactions between pollutants and sunlight',
      'Rain clouds automatically dissolve above 35°C',
      'Cool pavements emit sulfur dioxide in bright daylight',
      'Tall buildings convert nitrogen directly into soot',
    ],
    correctIndex: 0,
    explanation:
      'Higher air temperatures accelerate photochemical reactions between NO₂ and VOCs to form ground-level ozone, while increased AC electricity use drives more power-plant emissions.',
  },
  {
    id: 9,
    topic: 'Water Bodies',
    question: 'Why does an urban pond or river stay cooler than surrounding pavement on a sunny afternoon?',
    options: [
      'Water has high heat capacity and uses energy for evaporation',
      'Water permanently reflects 99% of all solar energy',
      'Water contains zero thermal energy at noon',
      'Concrete cannot conduct heat below the surface',
    ],
    correctIndex: 0,
    explanation:
      'Water warms slowly thanks to its high specific heat capacity, and evaporation removes latent heat from the surface, cooling breezes passing over the water.',
  },
  {
    id: 10,
    topic: 'Strategy',
    question: 'Which approach delivers the most effective, equitable cooling plan for a tight city budget?',
    options: [
      'Installing one decorative fountain in an already cool park',
      'Combining targeted cool roofs, street trees, and cool pavements in the hottest vulnerable blocks',
      'Replacing all existing grass parks with light-colored concrete',
      'Paving parking lots with thicker black asphalt',
    ],
    correctIndex: 1,
    explanation:
      'Stacking complementary strategies—high-albedo roofs/pavements for immediate peak reflection plus trees and green spaces for shade, air quality, and stormwater—yields the highest overall resilience.',
  },
];
