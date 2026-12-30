export type BoardThemeId =
  | 'walnut'
  | 'obsidian'
  | 'linen'
  | 'drafting'
  | 'titanium'
  | 'oxblood';

export type CardStyleId =
  | 'polaroid'
  | 'poster'
  | 'boarding'
  | 'bib'
  | 'plaque'
  | 'note';

export type GoalBucket = 'travel' | 'fitness' | 'wealth' | 'discipline';

export type PinColor =
  | 'brass'
  | 'crimson'
  | 'obsidian'
  | 'cobalt'
  | 'emerald'
  | 'copper';

export type NoteTint = 'cream' | 'sage' | 'sand' | 'slate' | 'blush' | 'sky';

export type BoardTitleStyle = 'clean' | 'bold' | 'plate';

export type PreviewMode = 'lock' | 'home' | 'canvas';
export type DeviceTarget = 'mobile' | 'laptop';
export type StudioViewMode = 'dual' | 'mobile' | 'laptop';

export interface ItemPlacement {
  x: number; // percentage 0..100 (center)
  y: number; // percentage 0..100 (center)
  rotation: number; // degrees
  scale: number; // multiplier 0.55..1.55
  zIndex: number;
}

export interface GoalItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  bucket: GoalBucket;
  style: CardStyleId;
  imageUrl?: string;
  pinColor: PinColor;
  noteTint: NoteTint;
  subtitle?: string;
  metric?: string;
  reached: boolean;
  mobile: ItemPlacement;
  laptop: ItemPlacement;
}

export interface BoardState {
  title: string;
  showTitle: boolean;
  titleStyle: BoardTitleStyle;
  theme: BoardThemeId;
  goals: GoalItem[];
  hdUnlocked: boolean;
  unlockedAt?: string;
}

export interface ThemeMeta {
  id: BoardThemeId;
  label: string;
  surfaceClass: string;
  isDark: boolean;
  swatchGradient: string;
  description: string;
  frameAccent: string;
}

export interface ShowcaseTemplate {
  id: string;
  title: string;
  boardTitle: string;
  persona: string;
  theme: BoardThemeId;
  bucket: GoalBucket;
  downloadsLabel: string;
  summary: string;
  goals: GoalItem[];
}
