import splitHypertrophyImg from '../assets/images/split-hypertrophy.webp';
import splitStrengthImg from '../assets/images/split-strength.webp';
import splitAthleticImg from '../assets/images/split-athletic.webp';

export interface ExerciseItem {
  id: string;
  name: string;
  setsReps: string;
  cue: string;
  restSeconds: number;
  muscleKey: MuscleKey;
}

export interface SplitExercise {
  id: string;
  name: string;
  setsReps: string;
  cue: string;
  restSeconds: number;
  done: boolean;
}

export type RadarModeKey = 'hypertrophy' | 'strength' | 'conditioning' | 'athletic';

export interface RadarMode {
  key: RadarModeKey;
  label: string;
  values: [number, number, number, number, number, number];
  repRange: string;
  restWindow: string;
  weeklySets: string;
  tempo: string;
  summary: string;
}

export const RADAR_AXES = [
  'Strength',
  'Hypertrophy',
  'Power',
  'Endurance',
  'Mobility',
  'Recovery',
] as const;

export const RADAR_MODES: Record<RadarModeKey, RadarMode> = {
  hypertrophy: {
    key: 'hypertrophy',
    label: 'Hypertrophy',
    values: [78, 96, 68, 72, 76, 84],
    repRange: '8–12 reps',
    restWindow: '90–120s',
    weeklySets: '14–18 sets',
    tempo: '3-1-1-0',
    summary: 'Prioritizes mechanical tension near failure and full-range eccentric stretch.',
  },
  strength: {
    key: 'strength',
    label: 'Strength',
    values: [98, 74, 90, 54, 72, 88],
    repRange: '3–5 reps',
    restWindow: '180–240s',
    weeklySets: '10–14 sets',
    tempo: '2-1-X-0',
    summary: 'Maximizes neural motor-unit recruitment with heavy multi-joint compounds.',
  },
  conditioning: {
    key: 'conditioning',
    label: 'Conditioning',
    values: [70, 78, 82, 96, 84, 80],
    repRange: '12–16 reps',
    restWindow: '45–60s',
    weeklySets: '16–20 sets',
    tempo: '2-0-1-0',
    summary: 'Sustains elevated metabolic output and lactate tolerance while preserving lean mass.',
  },
  athletic: {
    key: 'athletic',
    label: 'Athletic',
    values: [86, 72, 97, 88, 95, 86],
    repRange: '4–8 reps',
    restWindow: '120–150s',
    weeklySets: '12–15 sets',
    tempo: '2-0-X-0',
    summary: 'Develops rate of force development, sprint stiffness, and multi-planar joint resilience.',
  },
};

export type MuscleKey =
  | 'chest'
  | 'shoulders'
  | 'biceps'
  | 'core'
  | 'quads'
  | 'back'
  | 'triceps'
  | 'glutes'
  | 'hamstrings'
  | 'calves';

export interface MuscleInfo {
  key: MuscleKey;
  shortLabel: string;
  name: string;
  category: string;
  primaryView: 'front' | 'back';
  action: string;
  description: string;
  recoveryHours: string;
  weeklySets: string;
  frequency: string;
  metrics: {
    primaryRecruitment: number;
    synergistTransfer: number;
    cnsDemand: number;
  };
  /** Relative force generation profile across joint range (0..100) */
  forceCurve: {
    stretched: number;
    midRange: number;
    shortened: number;
    peakZone: 'Stretched' | 'Mid-Range' | 'Shortened';
    biomechanicsNote: string;
  };
  /** Anchor coordinates on front/back 320x500 SVG viewBox for callout line */
  anchor: {
    front?: { x: number; y: number };
    back?: { x: number; y: number };
  };
  exercises: ExerciseItem[];
}

export const MUSCLE_GROUPS: Record<MuscleKey, MuscleInfo> = {
  chest: {
    key: 'chest',
    shortLabel: 'Chest',
    name: 'Pectoralis Major',
    category: 'Upper Push',
    primaryView: 'front',
    action: 'Horizontal adduction & shoulder flexion',
    description:
      'Thick fan-shaped anterior wall driving pressing strength. Responds strongly to stretch-mediated hypertrophy at deep bottom positions across incline and flat paths.',
    recoveryHours: '48–72h',
    weeklySets: '12–18 sets',
    frequency: '2× / wk',
    metrics: { primaryRecruitment: 94, synergistTransfer: 68, cnsDemand: 58 },
    forceCurve: {
      stretched: 96,
      midRange: 84,
      shortened: 62,
      peakZone: 'Stretched',
      biomechanicsNote: 'Highest hypertrophy stimulus occurs in the deep lengthened stretch with 30–45° elbow tuck.',
    },
    anchor: { front: { x: 184, y: 126 } },
    exercises: [
      {
        id: 'chest-1',
        name: 'Incline Dumbbell Press (30°)',
        setsReps: '4 × 8–10 reps',
        cue: 'Pause 1s at deep stretch; press along upper clavicular fibers.',
        restSeconds: 120,
        muscleKey: 'chest',
      },
      {
        id: 'chest-2',
        name: 'Weighted Chest Dips',
        setsReps: '3 × 8–12 reps',
        cue: 'Lean torso 20° forward and flare elbows slightly for lower-pec load.',
        restSeconds: 120,
        muscleKey: 'chest',
      },
      {
        id: 'chest-3',
        name: 'Seated Cable Flye',
        setsReps: '3 × 12–15 reps',
        cue: 'Keep arms gently bent and sweep hands together without shrugging.',
        restSeconds: 75,
        muscleKey: 'chest',
      },
    ],
  },
  shoulders: {
    key: 'shoulders',
    shortLabel: 'Delts',
    name: 'Deltoids (Anterior, Lateral & Posterior)',
    category: 'Upper Push & Stability',
    primaryView: 'front',
    action: 'Shoulder abduction, flexion & external rotation',
    description:
      'Three-headed glenohumeral cap creating upper-body width and overhead stability. Lateral and posterior heads recover quickly and thrive on higher rep precision.',
    recoveryHours: '36–48h',
    weeklySets: '14–20 sets',
    frequency: '2–3× / wk',
    metrics: { primaryRecruitment: 91, synergistTransfer: 74, cnsDemand: 48 },
    forceCurve: {
      stretched: 74,
      midRange: 95,
      shortened: 86,
      peakZone: 'Mid-Range',
      biomechanicsNote: 'Cable setups set at wrist height match the lateral delt moment arm right at initiation.',
    },
    anchor: { front: { x: 222, y: 112 }, back: { x: 222, y: 112 } },
    exercises: [
      {
        id: 'sh-1',
        name: 'Seated Overhead Barbell Press',
        setsReps: '4 × 6–8 reps',
        cue: 'Brace ribcage down and drive vertically through the scapular plane.',
        restSeconds: 150,
        muscleKey: 'shoulders',
      },
      {
        id: 'sh-2',
        name: 'Behind-the-Back Cable Lateral Raise',
        setsReps: '4 × 12–16 reps',
        cue: 'Sweep away from the hip in the 30° scapular plane with soft traps.',
        restSeconds: 60,
        muscleKey: 'shoulders',
      },
      {
        id: 'sh-3',
        name: 'Reverse Pec-Deck Rear Delt Flye',
        setsReps: '3 × 15–18 reps',
        cue: 'Push handles outward rather than squeezing shoulder blades together.',
        restSeconds: 60,
        muscleKey: 'shoulders',
      },
    ],
  },
  biceps: {
    key: 'biceps',
    shortLabel: 'Biceps',
    name: 'Biceps Brachii & Brachialis',
    category: 'Upper Pull',
    primaryView: 'front',
    action: 'Elbow flexion & forearm supination',
    description:
      'Bi-articular anterior arm flexors crossing both shoulder and elbow. Pairing shoulder-extended stretch curls with preacher work covers the entire torque curve.',
    recoveryHours: '36–48h',
    weeklySets: '10–16 sets',
    frequency: '2–3× / wk',
    metrics: { primaryRecruitment: 89, synergistTransfer: 60, cnsDemand: 32 },
    forceCurve: {
      stretched: 86,
      midRange: 97,
      shortened: 72,
      peakZone: 'Mid-Range',
      biomechanicsNote: 'Peak elbow torque occurs near 90° flexion; incline curls shift peak load into the long head.',
    },
    anchor: { front: { x: 224, y: 164 } },
    exercises: [
      {
        id: 'bi-1',
        name: 'Incline Dumbbell Curl (45°)',
        setsReps: '3 × 10–12 reps',
        cue: 'Pin elbows behind torso to load the stretched long head.',
        restSeconds: 75,
        muscleKey: 'biceps',
      },
      {
        id: 'bi-2',
        name: 'EZ-Bar Preacher Curl',
        setsReps: '3 × 8–10 reps',
        cue: 'Control a full 3-second lowering phase without bouncing at the bottom.',
        restSeconds: 90,
        muscleKey: 'biceps',
      },
      {
        id: 'bi-3',
        name: 'Cross-Body Hammer Curl',
        setsReps: '3 × 12–14 reps',
        cue: 'Neutral thumb-up grip targets brachialis and brachioradialis thickness.',
        restSeconds: 60,
        muscleKey: 'biceps',
      },
    ],
  },
  core: {
    key: 'core',
    shortLabel: 'Core',
    name: 'Rectus Abdominis & Obliques',
    category: 'Trunk Stability',
    primaryView: 'front',
    action: 'Spinal flexion, anti-extension & anti-rotation',
    description:
      'The rigid force-transfer pillar connecting lower-body drive to upper-body output. Treat it like any skeletal muscle with progressive loaded spinal flexion.',
    recoveryHours: '24–36h',
    weeklySets: '10–14 sets',
    frequency: '3× / wk',
    metrics: { primaryRecruitment: 87, synergistTransfer: 78, cnsDemand: 40 },
    forceCurve: {
      stretched: 68,
      midRange: 88,
      shortened: 94,
      peakZone: 'Shortened',
      biomechanicsNote: 'Actively curl the pelvis toward the ribcage instead of hinging passively at the hip flexors.',
    },
    anchor: { front: { x: 172, y: 192 } },
    exercises: [
      {
        id: 'core-1',
        name: 'Hanging Leg Raise (Pelvic Curl)',
        setsReps: '3 × 10–15 reps',
        cue: 'Round lower back at the top to contract abs rather than hip flexors.',
        restSeconds: 60,
        muscleKey: 'core',
      },
      {
        id: 'core-2',
        name: 'Kneeling Cable Rope Crunch',
        setsReps: '3 × 12–15 reps',
        cue: 'Lock hips stationary and flex thoracic spine down toward thighs.',
        restSeconds: 60,
        muscleKey: 'core',
      },
      {
        id: 'core-3',
        name: 'Cable Pallof Press Hold',
        setsReps: '3 × 30s / side',
        cue: 'Resist lateral cable pull while breathing steadily behind a braced wall.',
        restSeconds: 45,
        muscleKey: 'core',
      },
    ],
  },
  quads: {
    key: 'quads',
    shortLabel: 'Quads',
    name: 'Quadriceps Femoris',
    category: 'Lower Push',
    primaryView: 'front',
    action: 'Knee extension & hip flexion (rectus femoris)',
    description:
      'Four massive anterior thigh heads powering squats, sprints, and vertical jump height. Deep knee flexion with an upright torso unlocks full vastus recruitment.',
    recoveryHours: '60–72h',
    weeklySets: '12–18 sets',
    frequency: '2× / wk',
    metrics: { primaryRecruitment: 96, synergistTransfer: 72, cnsDemand: 88 },
    forceCurve: {
      stretched: 98,
      midRange: 85,
      shortened: 66,
      peakZone: 'Stretched',
      biomechanicsNote: 'Full knee-over-toe flexion maximizes stretch tension across the vastus lateralis and medialis.',
    },
    anchor: { front: { x: 184, y: 312 } },
    exercises: [
      {
        id: 'quad-1',
        name: 'Heel-Elevated High-Bar Squat',
        setsReps: '4 × 6–10 reps',
        cue: 'Drive knees forward smoothly with an upright torso to full depth.',
        restSeconds: 180,
        muscleKey: 'quads',
      },
      {
        id: 'quad-2',
        name: 'Bulgarian Split Squat',
        setsReps: '3 × 10 / leg',
        cue: 'Slightly shorter stance shifts mechanical torque onto the front quad.',
        restSeconds: 120,
        muscleKey: 'quads',
      },
      {
        id: 'quad-3',
        name: 'Seated Leg Extension',
        setsReps: '3 × 12–15 reps',
        cue: 'Recline seat slightly to lengthen the bi-articular rectus femoris.',
        restSeconds: 75,
        muscleKey: 'quads',
      },
    ],
  },
  back: {
    key: 'back',
    shortLabel: 'Back',
    name: 'Latissimus Dorsi, Rhomboids & Traps',
    category: 'Upper Pull',
    primaryView: 'back',
    action: 'Shoulder adduction, extension & scapular retraction',
    description:
      'Multi-layered posterior architecture governing posture and pulling power. Combine sagittal vertical pulls for lower lat width with chest-supported rows for upper-back density.',
    recoveryHours: '48–72h',
    weeklySets: '14–20 sets',
    frequency: '2× / wk',
    metrics: { primaryRecruitment: 95, synergistTransfer: 82, cnsDemand: 76 },
    forceCurve: {
      stretched: 93,
      midRange: 89,
      shortened: 70,
      peakZone: 'Stretched',
      biomechanicsNote: 'Allow controlled scapular protraction at the end of each rep before initiating with the elbow.',
    },
    anchor: { back: { x: 180, y: 146 } },
    exercises: [
      {
        id: 'back-1',
        name: 'Weighted Pull-Ups / Neutral Pulldown',
        setsReps: '4 × 6–10 reps',
        cue: 'Reach full overhead stretch and drive elbows down toward front pockets.',
        restSeconds: 150,
        muscleKey: 'back',
      },
      {
        id: 'back-2',
        name: 'Chest-Supported T-Bar Row',
        setsReps: '4 × 8–12 reps',
        cue: 'Eliminates lower-back fatigue to overload mid-traps and rhomboids.',
        restSeconds: 120,
        muscleKey: 'back',
      },
      {
        id: 'back-3',
        name: 'Single-Arm Iliac Cable Lat Row',
        setsReps: '3 × 12 / side',
        cue: 'Keep elbow tight to ribs and stop as elbow passes the torso line.',
        restSeconds: 75,
        muscleKey: 'back',
      },
    ],
  },
  triceps: {
    key: 'triceps',
    shortLabel: 'Triceps',
    name: 'Triceps Brachii (Long, Lateral & Medial)',
    category: 'Upper Push',
    primaryView: 'back',
    action: 'Elbow extension & shoulder extension (long head)',
    description:
      'Accounts for roughly two-thirds of upper-arm cross-sectional volume. Overhead arm elevation stretches the long head maximally, accelerating hypertrophy over pressdowns alone.',
    recoveryHours: '36–48h',
    weeklySets: '10–15 sets',
    frequency: '2–3× / wk',
    metrics: { primaryRecruitment: 92, synergistTransfer: 66, cnsDemand: 38 },
    forceCurve: {
      stretched: 95,
      midRange: 84,
      shortened: 76,
      peakZone: 'Stretched',
      biomechanicsNote: 'Elevating the humerus overhead lengthens the bi-articular long head for superior growth.',
    },
    anchor: { back: { x: 224, y: 164 } },
    exercises: [
      {
        id: 'tri-1',
        name: 'Overhead Cable Tricep Extension',
        setsReps: '3 × 10–14 reps',
        cue: 'Keep elbows pointed forward and pause briefly in full elbow flexion.',
        restSeconds: 75,
        muscleKey: 'triceps',
      },
      {
        id: 'tri-2',
        name: 'EZ-Bar Incline Skullcrusher',
        setsReps: '3 × 8–12 reps',
        cue: 'Lower behind the crown of the head to maintain continuous tension.',
        restSeconds: 90,
        muscleKey: 'triceps',
      },
      {
        id: 'tri-3',
        name: 'Single-Arm Cross-Body Cable Pushdown',
        setsReps: '3 × 12–15 reps',
        cue: 'Align forearm with cable line for smooth joint-friendly lockout.',
        restSeconds: 60,
        muscleKey: 'triceps',
      },
    ],
  },
  glutes: {
    key: 'glutes',
    shortLabel: 'Glutes',
    name: 'Gluteus Maximus & Medius',
    category: 'Posterior Chain',
    primaryView: 'back',
    action: 'Hip extension, abduction & external rotation',
    description:
      'The primary engine of sprinting propulsion, lockout strength, and pelvic alignment. Best trained with both shortened-peak bridges and deep-stretch hinges/lunges.',
    recoveryHours: '48–72h',
    weeklySets: '12–16 sets',
    frequency: '2× / wk',
    metrics: { primaryRecruitment: 95, synergistTransfer: 76, cnsDemand: 78 },
    forceCurve: {
      stretched: 88,
      midRange: 82,
      shortened: 96,
      peakZone: 'Shortened',
      biomechanicsNote: 'Pair hip thrusts (peak shortened torque) with RDLs or lunges (deep hip flexion stretch).',
    },
    anchor: { back: { x: 184, y: 248 } },
    exercises: [
      {
        id: 'glu-1',
        name: 'Barbell Hip Thrust',
        setsReps: '4 × 8–12 reps',
        cue: 'Tuck chin slightly, keep shins vertical, and hold a 1s top squeeze.',
        restSeconds: 120,
        muscleKey: 'glutes',
      },
      {
        id: 'glu-2',
        name: 'Romanian Deadlift (RDL)',
        setsReps: '3 × 8–10 reps',
        cue: 'Push hips straight back with soft knees until hip movement stops.',
        restSeconds: 150,
        muscleKey: 'glutes',
      },
      {
        id: 'glu-3',
        name: 'Deficit Reverse Lunge',
        setsReps: '3 × 10 / leg',
        cue: 'Maintain slight forward torso lean to maximize hip flexion torque.',
        restSeconds: 90,
        muscleKey: 'glutes',
      },
    ],
  },
  hamstrings: {
    key: 'hamstrings',
    shortLabel: 'Hamstrings',
    name: 'Biceps Femoris & Semitendinosus',
    category: 'Posterior Chain',
    primaryView: 'back',
    action: 'Hip extension & knee flexion',
    description:
      'Bi-articular posterior thigh cables vital for sprint deceleration and ACL protection. Seated leg curls outperform lying curls by pre-stretching the hamstrings at the hip.',
    recoveryHours: '60–72h',
    weeklySets: '10–14 sets',
    frequency: '2× / wk',
    metrics: { primaryRecruitment: 93, synergistTransfer: 70, cnsDemand: 74 },
    forceCurve: {
      stretched: 97,
      midRange: 86,
      shortened: 64,
      peakZone: 'Stretched',
      biomechanicsNote: 'Flexing the hip 90° during seated curls pre-stretches the proximal hamstrings for greater growth.',
    },
    anchor: { back: { x: 184, y: 324 } },
    exercises: [
      {
        id: 'ham-1',
        name: 'Seated Leg Curl',
        setsReps: '4 × 10–12 reps',
        cue: 'Lock lap pad tight and lean slightly forward for maximal stretch.',
        restSeconds: 90,
        muscleKey: 'hamstrings',
      },
      {
        id: 'ham-2',
        name: 'Stiff-Legged Dumbbell Deadlift',
        setsReps: '3 × 8–10 reps',
        cue: 'Keep dumbbells brushing thighs; stop right before lumbar rounding.',
        restSeconds: 150,
        muscleKey: 'hamstrings',
      },
      {
        id: 'ham-3',
        name: 'Nordic Hamstring Eccentric',
        setsReps: '3 × 5–6 reps',
        cue: 'Lower torso as slowly as possible in a straight hip-to-knee line.',
        restSeconds: 120,
        muscleKey: 'hamstrings',
      },
    ],
  },
  calves: {
    key: 'calves',
    shortLabel: 'Calves',
    name: 'Gastrocnemius & Soleus',
    category: 'Lower Power',
    primaryView: 'back',
    action: 'Ankle plantarflexion & elastic rebound',
    description:
      'Dense elastic lower-leg complex anchored to the Achilles tendon. Pausing 2 full seconds in the deep dorsiflexed stretch eliminates tendon bounce and forces true muscular tension.',
    recoveryHours: '24–48h',
    weeklySets: '12–16 sets',
    frequency: '3× / wk',
    metrics: { primaryRecruitment: 86, synergistTransfer: 58, cnsDemand: 30 },
    forceCurve: {
      stretched: 98,
      midRange: 78,
      shortened: 62,
      peakZone: 'Stretched',
      biomechanicsNote: 'Straight-knee raises prioritize the gastrocnemius; the bottom half of the range drives nearly all growth.',
    },
    anchor: { front: { x: 184, y: 420 }, back: { x: 184, y: 420 } },
    exercises: [
      {
        id: 'cal-1',
        name: 'Standing Straight-Knee Calf Raise',
        setsReps: '4 × 10–15 reps',
        cue: 'Hold a full 2-second dead pause at the deepest bottom stretch.',
        restSeconds: 60,
        muscleKey: 'calves',
      },
      {
        id: 'cal-2',
        name: 'Leg-Press Calf Extension',
        setsReps: '3 × 12–16 reps',
        cue: 'Keep knees unlocked 5° and drive cleanly through the big toe mound.',
        restSeconds: 60,
        muscleKey: 'calves',
      },
      {
        id: 'cal-3',
        name: 'Seated Bent-Knee Calf Raise',
        setsReps: '3 × 15–20 reps',
        cue: 'Targets the deep fatigue-resistant soleus beneath the gastrocnemius.',
        restSeconds: 45,
        muscleKey: 'calves',
      },
    ],
  },
};

export const MUSCLE_ORDER: MuscleKey[] = [
  'chest',
  'shoulders',
  'biceps',
  'core',
  'quads',
  'back',
  'triceps',
  'glutes',
  'hamstrings',
  'calves',
];

export interface SignatureSplit {
  id: string;
  index: string;
  title: string;
  category: string;
  cadence: string;
  duration: string;
  level: string;
  description: string;
  image: string;
  imageAlt: string;
  actionLabel: string;
  exercises: Omit<SplitExercise, 'done'>[];
}

export const SIGNATURE_SPLITS: SignatureSplit[] = [
  {
    id: 'ppl-push',
    index: '01',
    title: 'Push / Pull / Legs Pro',
    category: 'Hypertrophy Block',
    cadence: '6 days / wk',
    duration: '55 min',
    level: 'Intermediate',
    description:
      'High-frequency stretch-mediated hypertrophy architecture pairing compound presses with precision cable isolation across two weekly rotations.',
    image: splitHypertrophyImg,
    imageAlt: 'Machined steel dumbbells and cable rack inside a minimalist concrete training studio',
    actionLabel: 'Load Push Session',
    exercises: [
      {
        id: 'preset-ppl-1',
        name: 'Incline Dumbbell Press (30°)',
        setsReps: '4 × 8–10 reps',
        cue: 'Pause 1s at bottom stretch',
        restSeconds: 120,
      },
      {
        id: 'preset-ppl-2',
        name: 'Seated Overhead Barbell Press',
        setsReps: '3 × 6–8 reps',
        cue: 'Strict vertical path, braced core',
        restSeconds: 150,
      },
      {
        id: 'preset-ppl-3',
        name: 'Weighted Chest Dips',
        setsReps: '3 × 8–12 reps',
        cue: 'Controlled 3s eccentric lowering',
        restSeconds: 120,
      },
      {
        id: 'preset-ppl-4',
        name: 'Behind-the-Back Cable Lateral Raise',
        setsReps: '4 × 14–16 reps',
        cue: 'Constant tension in scapular plane',
        restSeconds: 60,
      },
      {
        id: 'preset-ppl-5',
        name: 'Overhead Cable Tricep Extension',
        setsReps: '3 × 10–14 reps',
        cue: 'Full long-head stretch behind head',
        restSeconds: 75,
      },
    ],
  },
  {
    id: 'upper-power',
    index: '02',
    title: 'Upper / Lower Power',
    category: 'Strength & Mass',
    cadence: '4 days / wk',
    duration: '50 min',
    level: 'All Levels',
    description:
      'Balanced barbell strength foundations paired with high-leverage upper-back and arm accessories, leaving three dedicated days for neural recovery.',
    image: splitStrengthImg,
    imageAlt: 'Olympic barbell with matte calibrated plates on an oak and rubber lifting platform',
    actionLabel: 'Load Upper Power',
    exercises: [
      {
        id: 'preset-up-1',
        name: 'Weighted Pull-Ups / Neutral Pulldown',
        setsReps: '4 × 6–8 reps',
        cue: 'Full overhead stretch to chest',
        restSeconds: 150,
      },
      {
        id: 'preset-up-2',
        name: 'Incline Dumbbell Press (30°)',
        setsReps: '4 × 8 reps',
        cue: 'Explosive concentric, controlled drop',
        restSeconds: 120,
      },
      {
        id: 'preset-up-3',
        name: 'Chest-Supported T-Bar Row',
        setsReps: '3 × 10 reps',
        cue: 'Full protraction and peak squeeze',
        restSeconds: 120,
      },
      {
        id: 'preset-up-4',
        name: 'Behind-the-Back Cable Lateral Raise',
        setsReps: '3 × 15 reps',
        cue: 'Zero torso momentum',
        restSeconds: 60,
      },
      {
        id: 'preset-up-5',
        name: 'Incline Dumbbell Curl (45°)',
        setsReps: '3 × 10–12 reps',
        cue: 'Elbows locked back behind torso',
        restSeconds: 75,
      },
    ],
  },
  {
    id: 'athletic-conditioning',
    index: '03',
    title: 'Kinetic Conditioning',
    category: 'Power & Engine',
    cadence: '3 days / wk',
    duration: '40 min',
    level: 'Performance',
    description:
      'Full-body force production built around squats, posterior-chain hinges, sled conditioning, and structured 40/20 metabolic intervals.',
    image: splitAthleticImg,
    imageAlt: 'Indoor sprint turf lane with weighted push sled and kettlebells in perspective',
    actionLabel: 'Load Conditioning Day',
    exercises: [
      {
        id: 'preset-ath-1',
        name: 'Heel-Elevated High-Bar Squat',
        setsReps: '4 × 6 reps',
        cue: 'Fast bar speed out of the hole',
        restSeconds: 150,
      },
      {
        id: 'preset-ath-2',
        name: 'Romanian Deadlift (RDL)',
        setsReps: '3 × 8 reps',
        cue: 'Snap hips through with braced lats',
        restSeconds: 120,
      },
      {
        id: 'preset-ath-3',
        name: 'Weighted Pull-Ups / Neutral Pulldown',
        setsReps: '3 × 8 reps',
        cue: 'Crisp athletic pull',
        restSeconds: 90,
      },
      {
        id: 'preset-ath-4',
        name: 'Hanging Leg Raise (Pelvic Curl)',
        setsReps: '3 × 12 reps',
        cue: 'Zero swing between reps',
        restSeconds: 60,
      },
      {
        id: 'preset-ath-5',
        name: 'Sled Push / Bike Sprint Intervals (40/20)',
        setsReps: '6 rounds',
        cue: 'Use Kinetic HIIT 40/20 Timer preset',
        restSeconds: 20,
      },
    ],
  },
];
