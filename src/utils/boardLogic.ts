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
  mobile: { minX: 18, maxX: 82, minY: 32, maxY: 88 },
  laptop: { minX: 12, maxX: 88, minY: 38, maxY: 85 },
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
  if (!d) return { day: '—', month: 'TBD', year: '' };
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
  };
  for (const [key, code] of Object.entries(map)) {
    if (upper.includes(key)) return code;
  }
  if (upper.length >= 3) return upper.slice(0, 3);
  return 'DST';
}

// Balanced non-overlapping pinboard grids below the lock clock + title zone
const MOBILE_SLOTS: Array<{ x: number; y: number; rotation: number; scale: number }> = [
  { x: 28, y: 40, rotation: -2.2, scale: 0.92 },
  { x: 72, y: 41, rotation: 2.0, scale: 0.90 },
  { x: 28, y: 60, rotation: 1.4, scale: 0.92 },
  { x: 72, y: 61, rotation: -1.8, scale: 0.90 },
  { x: 28, y: 79, rotation: -1.4, scale: 0.92 },
  { x: 72, y: 79, rotation: 1.8, scale: 0.90 },
  { x: 50, y: 50, rotation: -0.8, scale: 0.88 },
  { x: 50, y: 70, rotation: 0.9, scale: 0.88 },
];

const LAPTOP_SLOTS: Array<{ x: number; y: number; rotation: number; scale: number }> = [
  { x: 20, y: 48, rotation: -2.0, scale: 0.94 },
  { x: 50, y: 49, rotation: 1.2, scale: 0.94 },
  { x: 80, y: 48, rotation: 2.2, scale: 0.94 },
  { x: 20, y: 77, rotation: 1.4, scale: 0.94 },
  { x: 50, y: 77, rotation: -1.4, scale: 0.94 },
  { x: 80, y: 77, rotation: -2.0, scale: 0.94 },
  { x: 35, y: 63, rotation: -1.2, scale: 0.90 },
  { x: 65, y: 63, rotation: 1.2, scale: 0.90 },
];

export function generateAutoLayout(
  count: number,
  device: DeviceTarget,
  seedOffset = 0
): ItemPlacement[] {
  const slots = device === 'mobile' ? MOBILE_SLOTS : LAPTOP_SLOTS;
  const results: ItemPlacement[] = [];
  for (let i = 0; i < count; i += 1) {
    const slot = slots[(i + seedOffset) % slots.length];
    const jitterAngle = (((i + seedOffset) * 5) % 3 - 1) * 0.8;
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

export function createGoalItem(params: {
  title: string;
  date: string;
  bucket: GoalBucket;
  style: CardStyleId;
  pinColor?: PinColor;
  noteTint?: NoteTint;
  metric?: string;
  subtitle?: string;
  imageUrl?: string;
  existingCount: number;
}): GoalItem {
  const id = `goal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const mobileSlot = MOBILE_SLOTS[params.existingCount % MOBILE_SLOTS.length];
  const laptopSlot = LAPTOP_SLOTS[params.existingCount % LAPTOP_SLOTS.length];
  const defaultPinByBucket: Record<GoalBucket, PinColor> = {
    travel: 'cobalt',
    fitness: 'crimson',
    wealth: 'brass',
    discipline: 'obsidian',
  };
  const defaultTintByBucket: Record<GoalBucket, NoteTint> = {
    travel: 'sky',
    fitness: 'sage',
    wealth: 'cream',
    discipline: 'sand',
  };
  return {
    id,
    title: params.title.trim().slice(0, 44),
    date: params.date,
    bucket: params.bucket,
    style: params.style,
    pinColor: params.pinColor || defaultPinByBucket[params.bucket],
    noteTint: params.noteTint || defaultTintByBucket[params.bucket],
    metric: params.metric?.trim().slice(0, 20),
    subtitle: params.subtitle?.trim().slice(0, 44),
    imageUrl: params.imageUrl,
    reached: false,
    mobile: clampPlacement({ ...mobileSlot, zIndex: params.existingCount + 2 }, 'mobile'),
    laptop: clampPlacement({ ...laptopSlot, zIndex: params.existingCount + 2 }, 'laptop'),
  };
}
