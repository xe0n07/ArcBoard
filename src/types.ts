export type BoardStyleId =
  | 'pinboard'
  | 'gallery_frame'
  | 'mood_wall'
  | 'scrapbook';

export type BoardThemeId =
  | 'mat_green'
  | 'blueprint_blue'
  | 'drafting_white'
  | 'terracotta'
  | 'midnight_grid'
  | 'walnut'
  | 'linen'
  | 'oxblood';

export type ScrapbookThemeId =
  | 'vintage_linen'
  | 'dark_botanical'
  | 'sunlit_craft'
  | 'film_contact'
  | 'air_mail'
  | 'midnight_zine'
  | 'mediterranean_tile'
  | 'tokyo_transit'
  | 'passport_navy'
  | 'desert_postcard'
  | 'nordic_journal'
  | 'night_train';

export type CardStyleId =
  | 'cutout'
  | 'polaroid'
  | 'poster'
  | 'boarding'
  | 'bib'
  | 'plaque'
  | 'note';

export type GoalTileKind = 'photo' | 'quote' | 'word';

export type GoalBucket = 'travel' | 'fitness' | 'wealth' | 'discipline' | 'student' | 'career';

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

export type BlurStyleId = 'smear' | 'frosted' | 'pixel';
export type BlurAspectId = '1:1' | '4:5' | '9:16';

export interface ItemPlacement {
  x: number;
  y: number;
  rotation: number;
  scale: number;
  zIndex: number;
}

export interface TitleCoords {
  x: number;
  y: number;
}

export interface BoardTitlePosition {
  mobile?: TitleCoords;
  laptop?: TitleCoords;
}

export interface GoalItem {
  id: string;
  title: string;
  date: string;
  bucket: GoalBucket;
  style: CardStyleId;
  tileKind?: GoalTileKind;
  imageUrl?: string;
  isEphemeralImage?: boolean;
  cutoutMode?: 'full' | 'cutout';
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
  year: string;
  showTitle: boolean;
  titleStyle: BoardTitleStyle;
  titlePosition?: BoardTitlePosition;
  boardStyle: BoardStyleId;
  theme: BoardThemeId;
  scrapbookTheme?: ScrapbookThemeId;
  revealDate: string;
  blurredSnapshot?: string;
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

export interface ScrapbookThemeMeta {
  id: ScrapbookThemeId;
  label: string;
  surfaceClass: string;
  isDark: boolean;
  swatchGradient: string;
  paperBg: string;
  paperGrain: string;
  cardBgPalette: string[];
  cardInk: string;
  cardMuted: string;
  tapeBg: string;
  tapeBorder: string;
  bannerEvenBg: string;
  bannerEvenInk: string;
  bannerOddBg: string;
  bannerOddInk: string;
  stampInk: string;
  borderAccent?: string;
}

export interface BoardStyleMeta {
  id: BoardStyleId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface ShowcaseTemplate {
  id: string;
  title: string;
  boardTitle: string;
  persona: string;
  boardStyle: BoardStyleId;
  theme: BoardThemeId;
  scrapbookTheme?: ScrapbookThemeId;
  bucket: GoalBucket;
  summary: string;
  goals: GoalItem[];
}
