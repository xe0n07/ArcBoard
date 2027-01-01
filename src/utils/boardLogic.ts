import type {
  CardStyleId,
  DeviceTarget,
  GoalBucket,
  GoalItem,
  ItemPlacement,
  NoteTint,
  PinColor,
} from '../types';

export const PLACEMENT_BOUNDS = {
  mobile: { minX: 19, maxX: 81, minY: 11, maxY: 86 },
  laptop: { minX: 12, maxX: 88, minY: 11, maxY: 84 },
} as const;

export const SCALE_BOUNDS = { min: 0.55, max: 1.5 } as const;
export const ROTATION_BOUNDS = { min: -16, max: 16 } as const;

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const UPPER_MONTHS = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

export function parseIsoDate(dateStr: string): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function calculateDaysLeft(dateStr: string, referenceDate: Date = new Date()): number {
  const target = parseIsoDate(dateStr);
  if (!target) return 0;
  const todayUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate()
  );
  return Math.round((target.getTime() - todayUtc) / 86_400_000);
}

export function formatDaysLeftLabel(dateStr: string, referenceDate: Date = new Date()): string {
  const days = calculateDaysLeft(dateStr, referenceDate);
  if (days < 0) return `${Math.abs(days)}d past`;
  if (days === 0) return 'Today';
  if (days === 1) return '1 day left';
  return `${days} days left`;
}

export function formatBadgeDate(dateStr: string): string {
  const d = parseIsoDate(dateStr);
  if (!d) return 'SOON';
  return `${d.getUTCDate()} ${UPPER_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatShortMonthYear(dateStr: string): string {
  const d = parseIsoDate(dateStr);
  if (!d) return 'Someday';
  return `${SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatDayMonthUpper(dateStr: string): { day: string; month: string; year: string } {
  const d = parseIsoDate(dateStr);
  if (!d) return { day: '--', month: 'TBD', year: '' };
  return {
    day: String(d.getUTCDate()),
    month: UPPER_MONTHS[d.getUTCMonth()],
    year: String(d.getUTCFullYear()),
  };
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampPlacement(placement: ItemPlacement, device: DeviceTarget): ItemPlacement {
  const bounds = PLACEMENT_BOUNDS[device];
  return {
    x: Number(clamp(placement.x, bounds.minX, bounds.maxX).toFixed(2)),
    y: Number(clamp(placement.y, bounds.minY, bounds.maxY).toFixed(2)),
    rotation: Number(clamp(placement.rotation, ROTATION_BOUNDS.min, ROTATION_BOUNDS.max).toFixed(1)),
    scale: Number(clamp(placement.scale, SCALE_BOUNDS.min, SCALE_BOUNDS.max).toFixed(2)),
    zIndex: Math.max(1, Math.round(placement.zIndex || 1)),
  };
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function sanitizeBoardTitle(input: string): string {
  return input.replace(/\s+/g, ' ').slice(0, 32);
}

export function validateGoalInput(input: { title: string; date: string }): {
  valid: boolean;
  error?: string;
} {
  const trimmed = input.title.trim();
  if (!trimmed) {
    return { valid: false, error: 'Give this goal a short title.' };
  }
  if (trimmed.length > 44) {
    return { valid: false, error: 'Keep the title under 44 characters.' };
  }
  if (!parseIsoDate(input.date)) {
    return { valid: false, error: 'Choose a valid target date.' };
  }
  return { valid: true };
}

export function generateAirportCode(title: string): string {
  const upper = title.toUpperCase().replace(/[^A-Z]/g, '');
  const map: Record<string, string> = {
    TOKYO: 'HND',
    KYOTO: 'KIX',
    PARIS: 'CDG',
    LONDON: 'LHR',
    NEWYORK: 'JFK',
    NYC: 'JFK',
    ROME: 'FCO',
    MILAN: 'MXP',
    ZURICH: 'ZRH',
    ICELAND: 'KEF',
    BALI: 'DPS',
    LISBON: 'LIS',
    AMSTERDAM: 'AMS',
    OSLO: 'OSL',
    SEOUL: 'ICN',
    SYDNEY: 'SYD',
    SINGAPORE: 'SIN',
    DOLOMITES: 'VCE',
    BRAIES: 'VCE',
    ALPS: 'GVA',
    MADRID: 'MAD',
    ALASKA: 'ANC',
    ANCHORAGE: 'ANC',
    DENALI: 'ANC',
    JUNEAU: 'JNU',
  };
  for (const [key, code] of Object.entries(map)) {
    if (upper.includes(key)) return code;
  }
  if (upper.length >= 3) return upper.slice(0, 3);
  return 'DST';
}

// Clean, balanced pinboard grids below the lock clock + title plaque safe zone.
// For 7 to 8 pins we automatically switch to crisp 2x4 (mobile) and 4x2 (laptop) grids
// so no card ever collides with the board title plaque or another card.
const MOBILE_SLOTS_6: Array<{ x: number; y: number; rotation: number; scale: number }> = [
  { x: 28, y: 41, rotation: -1.8, scale: 0.84 },
  { x: 72, y: 41.5, rotation: 1.8, scale: 0.84 },
  { x: 28, y: 60, rotation: 1.2, scale: 0.84 },
  { x: 72, y: 60.5, rotation: -1.4, scale: 0.84 },
  { x: 28, y: 79, rotation: -1.2, scale: 0.84 },
  { x: 72, y: 79.5, rotation: 1.4, scale: 0.84 },
];

const MOBILE_SLOTS_8: Array<{ x: number; y: number; rotation: number; scale: number }> = [
  { x: 27, y: 39.5, rotation: -1.4, scale: 0.72 },
  { x: 73, y: 40, rotation: 1.4, scale: 0.72 },
  { x: 27, y: 54, rotation: 1.1, scale: 0.72 },
  { x: 73, y: 54.5, rotation: -1.2, scale: 0.72 },
  { x: 27, y: 68.5, rotation: -1.0, scale: 0.72 },
  { x: 73, y: 69, rotation: 1.2, scale: 0.72 },
  { x: 27, y: 82.5, rotation: 0.9, scale: 0.72 },
  { x: 73, y: 82.5, rotation: -0.9, scale: 0.72 },
];

const LAPTOP_SLOTS_6: Array<{ x: number; y: number; rotation: number; scale: number }> = [
  { x: 20, y: 48, rotation: -1.6, scale: 0.90 },
  { x: 50, y: 48.5, rotation: 0.9, scale: 0.90 },
  { x: 80, y: 48, rotation: 1.6, scale: 0.90 },
  { x: 20, y: 76, rotation: 1.2, scale: 0.90 },
  { x: 50, y: 76, rotation: -1.1, scale: 0.90 },
  { x: 80, y: 76, rotation: -1.4, scale: 0.90 },
];

const LAPTOP_SLOTS_8: Array<{ x: number; y: number; rotation: number; scale: number }> = [
  { x: 15.5, y: 46, rotation: -1.4, scale: 0.80 },
  { x: 38.5, y: 46.5, rotation: 0.9, scale: 0.80 },
  { x: 61.5, y: 46.5, rotation: -0.9, scale: 0.80 },
  { x: 84.5, y: 46, rotation: 1.4, scale: 0.80 },
  { x: 15.5, y: 75, rotation: 1.2, scale: 0.80 },
  { x: 38.5, y: 75, rotation: -1.0, scale: 0.80 },
  { x: 61.5, y: 75, rotation: 1.0, scale: 0.80 },
  { x: 84.5, y: 75, rotation: -1.2, scale: 0.80 },
];

const MOBILE_SLOTS_9: Array<{ x: number; y: number; rotation: number; scale: number }> = [
  { x: 24, y: 40, rotation: -1.6, scale: 0.54 },
  { x: 50, y: 40.5, rotation: 0.9, scale: 0.54 },
  { x: 76, y: 40, rotation: 1.6, scale: 0.53 },
  { x: 24, y: 58.5, rotation: 1.2, scale: 0.53 },
  { x: 50, y: 59, rotation: -1.1, scale: 0.53 },
  { x: 76, y: 58.5, rotation: 1.3, scale: 0.54 },
  { x: 24, y: 77.5, rotation: -1.2, scale: 0.53 },
  { x: 50, y: 78, rotation: 0.9, scale: 0.54 },
  { x: 76, y: 77.5, rotation: -1.4, scale: 0.54 },
];

const LAPTOP_SLOTS_9: Array<{ x: number; y: number; rotation: number; scale: number }> = [
  { x: 20, y: 44.5, rotation: -1.4, scale: 0.62 },
  { x: 50, y: 44.5, rotation: 0.7, scale: 0.62 },
  { x: 80, y: 44.5, rotation: 1.4, scale: 0.60 },
  { x: 20, y: 64.5, rotation: 1.1, scale: 0.60 },
  { x: 50, y: 64.5, rotation: -0.8, scale: 0.60 },
  { x: 80, y: 64.5, rotation: 1.2, scale: 0.62 },
  { x: 20, y: 83.5, rotation: -1.2, scale: 0.60 },
  { x: 50, y: 83.5, rotation: 0.5, scale: 0.62 },
  { x: 80, y: 83.5, rotation: -1.3, scale: 0.62 },
];

function getSlotsForCount(count: number, device: DeviceTarget) {
  if (device === 'mobile') {
    if (count === 9) return MOBILE_SLOTS_9;
    return count > 6 ? MOBILE_SLOTS_8 : MOBILE_SLOTS_6;
  }
  if (count === 9) return LAPTOP_SLOTS_9;
  return count > 6 ? LAPTOP_SLOTS_8 : LAPTOP_SLOTS_6;
}

export function generateAutoLayout(
  count: number,
  device: DeviceTarget,
  seedOffset = 0
): ItemPlacement[] {
  const slots = getSlotsForCount(count, device);
  const results: ItemPlacement[] = [];
  for (let i = 0; i < count; i += 1) {
    const slot = slots[(i + seedOffset) % slots.length];
    const jitterAngle = (((i + seedOffset) * 5) % 3 - 1) * 0.6;
    results.push(
      clampPlacement(
        {
          x: slot.x,
          y: slot.y,
          rotation: Number((slot.rotation + jitterAngle).toFixed(1)),
          scale: slot.scale,
          zIndex: i + 1,
        },
        device
      )
    );
  }
  return results;
}

export function applyAutoLayout(
  goals: GoalItem[],
  device: DeviceTarget | 'both',
  seedOffset = 0
): GoalItem[] {
  const mobileLayout = device === 'laptop' ? null : generateAutoLayout(goals.length, 'mobile', seedOffset);
  const laptopLayout = device === 'mobile' ? null : generateAutoLayout(goals.length, 'laptop', seedOffset);
  return goals.map((goal, index) => ({
    ...goal,
    mobile: mobileLayout ? mobileLayout[index] : goal.mobile,
    laptop: laptopLayout ? laptopLayout[index] : goal.laptop,
  }));
}

export function stripEphemeralImages(goals: GoalItem[]): GoalItem[] {
  return goals.map((goal) => {
    const isTemp =
      goal.isEphemeralImage === true ||
      Boolean(goal.imageUrl && (goal.imageUrl.startsWith('blob:') || /^https?:\/\//i.test(goal.imageUrl)));
    if (!isTemp) return goal;
    const { imageUrl: _removed, isEphemeralImage: _flag, ...rest } = goal;
    void _removed;
    void _flag;
    return rest;
  });
}

export function createGoalItem(params: {
  title: string;
  date: string;
  bucket: GoalBucket;
  style: CardStyleId;
  tileKind?: GoalItem['tileKind'];
  pinColor?: PinColor;
  noteTint?: NoteTint;
  metric?: string;
  subtitle?: string;
  imageUrl?: string;
  isEphemeralImage?: boolean;
  existingCount: number;
}): GoalItem {
  const id = `goal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const mobileSlots = getSlotsForCount(params.existingCount + 1, 'mobile');
  const laptopSlots = getSlotsForCount(params.existingCount + 1, 'laptop');
  const mobileSlot = mobileSlots[params.existingCount % mobileSlots.length];
  const laptopSlot = laptopSlots[params.existingCount % laptopSlots.length];
  const defaultPinByBucket: Record<GoalBucket, PinColor> = {
    travel: 'cobalt',
    fitness: 'crimson',
    wealth: 'brass',
    discipline: 'obsidian',
    student: 'emerald',
    career: 'brass',
  };
  const defaultTintByBucket: Record<GoalBucket, NoteTint> = {
    travel: 'sky',
    fitness: 'sage',
    wealth: 'cream',
    discipline: 'sand',
    student: 'cream',
    career: 'slate',
  };
  return {
    id,
    title: params.title.trim().slice(0, 44),
    date: params.date,
    bucket: params.bucket,
    style: params.style,
    tileKind: params.tileKind,
    pinColor: params.pinColor || defaultPinByBucket[params.bucket],
    noteTint: params.noteTint || defaultTintByBucket[params.bucket],
    metric: params.metric?.trim().slice(0, 20),
    subtitle: params.subtitle?.trim().slice(0, 44),
    imageUrl: params.imageUrl,
    isEphemeralImage: params.isEphemeralImage,
    reached: false,
    mobile: clampPlacement({ ...mobileSlot, zIndex: params.existingCount + 2 }, 'mobile'),
    laptop: clampPlacement({ ...laptopSlot, zIndex: params.existingCount + 2 }, 'laptop'),
  };
}
