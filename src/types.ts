export type BoardThemeId =
  | 'mat_green'
  | 'blueprint_blue'
  | 'drafting_white'
  | 'terracotta'
  | 'midnight_grid'
  | 'walnut'
  | 'linen'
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
  x: number;
  y: number;
  rotation: number;
  scale: number;
  zIndex: number;
}

export interface GoalItem {
  id: string;
  title: string;
  date: string;
  bucket: GoalBucket;
  style: CardStyleId;
  imageUrl?: string;
  isEphemeralImage?: boolean;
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
}

export interface ThemeMeta {
  id: BoardThemeId;
  label: string;
  surfaceClass: string;
  isDark: boolean;
  isGrid: boolean;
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
