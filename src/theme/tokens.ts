export type ThemeMode = 'system' | 'light' | 'dark';

export type BadgeColor =
  | 'gray'
  | 'brand'
  | 'error'
  | 'warning'
  | 'success'
  | 'blue-light'
  | 'blue'
  | 'indigo'
  | 'purple'
  | 'pink'
  | 'orange'
  | 'gray-blue';

export const Palette = {
  white: '#ffffff',
  black: '#000000',

  grayLight: {
    25: '#fcfcfd',
    50: '#f9fafb',
    100: '#f2f4f7',
    200: '#eaecf0',
    300: '#d0d5dd',
    400: '#98a2b3',
    500: '#667085',
    600: '#475467',
    700: '#344054',
    800: '#182230',
    900: '#101828',
    950: '#0c111d',
  },

  grayDark: {
    25: '#fafafa',
    50: '#f5f5f6',
    100: '#f0f1f1',
    200: '#ececed',
    300: '#cecfd2',
    400: '#94969c',
    500: '#85888e',
    600: '#61646c',
    700: '#333741',
    800: '#1f242f',
    900: '#161b26',
    950: '#0c111d',
  },

  brand: {
    25: '#fcfaff',
    50: '#f9f5ff',
    100: '#f4ebff',
    200: '#e9d7fe',
    300: '#d6bbfb',
    400: '#b692f6',
    500: '#9e77ed',
    600: '#7f56d9',
    700: '#6941c6',
    800: '#53389e',
    900: '#42307d',
    950: '#2c1c5f',
  },

  error: {
    50: '#fef3f2',
    200: '#fecdca',
    400: '#f97066',
    500: '#f04438',
    600: '#d92d20',
    700: '#b42318',
    800: '#912018',
    950: '#55160c',
    300: '#fda29b',
  },

  warning: {
    50: '#fffaeb',
    200: '#fedf89',
    300: '#fec84b',
    400: '#fdb022',
    500: '#f79009',
    600: '#dc6803',
    700: '#b54708',
    800: '#93370d',
    950: '#4e1d09',
  },

  success: {
    50: '#ecfdf3',
    200: '#abefc6',
    300: '#75e0a7',
    400: '#47cd89',
    500: '#17b26a',
    600: '#079455',
    700: '#067647',
    800: '#085d3a',
    950: '#053321',
  },

  blueLight: {
    50: '#f0f9ff',
    200: '#b9e6fe',
    300: '#7cd4fd',
    500: '#0ba5ec',
    700: '#026aa2',
    800: '#065986',
    950: '#062c41',
  },

  blue: {
    50: '#eff8ff',
    200: '#b2ddff',
    300: '#84caff',
    500: '#2e90fa',
    700: '#175cd3',
    800: '#1849a9',
    950: '#102a56',
  },

  indigo: {
    50: '#eef4ff',
    200: '#c7d7fe',
    300: '#a4bcfd',
    500: '#6172f3',
    700: '#3538cd',
    800: '#2d31a6',
    950: '#1f235b',
  },

  purple: {
    50: '#f4f3ff',
    200: '#d9d6fe',
    300: '#bdb4fe',
    500: '#7a5af8',
    700: '#5925dc',
    800: '#4a1fb8',
    950: '#27115f',
  },

  pink: {
    50: '#fdf2fa',
    200: '#fcceee',
    300: '#faa7e0',
    500: '#ee46bc',
    700: '#c11574',
    800: '#9e165f',
    950: '#4e0d30',
  },

  orange: {
    50: '#fef6ee',
    200: '#f9dbaf',
    300: '#f7b27a',
    500: '#ef6820',
    700: '#b93815',
    800: '#932f19',
    950: '#511c10',
  },

  grayBlue: {
    50: '#f8f9fc',
    200: '#d5d9eb',
    300: '#b3b8db',
    500: '#4e5ba6',
    700: '#363f72',
    800: '#293056',
    900: '#101323',
  },
} as const;

export interface UtilityColorToken {
  bg: string;
  border: string;
  text: string;
}

export interface SemanticTheme {
  mode: 'light' | 'dark';
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textQuaternary: string;
  textWhite: string;
  textPlaceholder: string;
  textBrandPrimary: string;
  textBrandSecondary: string;
  textErrorPrimary: string;
  textWarningPrimary: string;
  textSuccessPrimary: string;

  bgPrimary: string;
  bgSecondary: string;
  bgTertiary: string;
  bgActive: string;
  bgBrandSolid: string;
  bgErrorSolid: string;
  bgWarningSolid: string;
  bgSuccessSolid: string;

  borderPrimary: string;
  borderSecondary: string;
  borderTertiary: string;
  borderBrand: string;
  borderBrandSolid: string;
  borderError: string;

  fgBrandPrimary: string;
  fgQuaternary: string;
  fgErrorPrimary: string;
  fgWarningPrimary: string;
  fgSuccessPrimary: string;

  utility: Record<BadgeColor, UtilityColorToken>;
}

export const LightThemeTokens: SemanticTheme = {
  mode: 'light',
  textPrimary: Palette.grayLight[900],
  textSecondary: Palette.grayLight[700],
  textTertiary: Palette.grayLight[600],
  textQuaternary: Palette.grayLight[500],
  textWhite: Palette.white,
  textPlaceholder: Palette.grayLight[500],
  textBrandPrimary: Palette.brand[900],
  textBrandSecondary: Palette.brand[700],
  textErrorPrimary: Palette.error[600],
  textWarningPrimary: Palette.warning[600],
  textSuccessPrimary: Palette.success[600],

  bgPrimary: Palette.white,
  bgSecondary: Palette.grayLight[50],
  bgTertiary: Palette.grayLight[100],
  bgActive: Palette.grayLight[50],
  bgBrandSolid: Palette.brand[600],
  bgErrorSolid: Palette.error[600],
  bgWarningSolid: Palette.warning[600],
  bgSuccessSolid: Palette.success[600],

  borderPrimary: Palette.grayLight[300],
  borderSecondary: Palette.grayLight[200],
  borderTertiary: Palette.grayLight[100],
  borderBrand: Palette.brand[300],
  borderBrandSolid: Palette.brand[600],
  borderError: Palette.error[300],

  fgBrandPrimary: Palette.brand[600],
  fgQuaternary: Palette.grayLight[500],
  fgErrorPrimary: Palette.error[600],
  fgWarningPrimary: Palette.warning[600],
  fgSuccessPrimary: Palette.success[600],

  utility: {
    gray: { bg: Palette.grayLight[50], border: Palette.grayLight[200], text: Palette.grayLight[700] },
    brand: { bg: Palette.brand[50], border: Palette.brand[200], text: Palette.brand[700] },
    error: { bg: Palette.error[50], border: Palette.error[200], text: Palette.error[700] },
    warning: { bg: Palette.warning[50], border: Palette.warning[200], text: Palette.warning[700] },
    success: { bg: Palette.success[50], border: Palette.success[200], text: Palette.success[700] },
    'blue-light': { bg: Palette.blueLight[50], border: Palette.blueLight[200], text: Palette.blueLight[700] },
    blue: { bg: Palette.blue[50], border: Palette.blue[200], text: Palette.blue[700] },
    indigo: { bg: Palette.indigo[50], border: Palette.indigo[200], text: Palette.indigo[700] },
    purple: { bg: Palette.purple[50], border: Palette.purple[200], text: Palette.purple[700] },
    pink: { bg: Palette.pink[50], border: Palette.pink[200], text: Palette.pink[700] },
    orange: { bg: Palette.orange[50], border: Palette.orange[200], text: Palette.orange[700] },
    'gray-blue': { bg: Palette.grayBlue[50], border: Palette.grayBlue[200], text: Palette.grayBlue[700] },
  },
};

export const DarkThemeTokens: SemanticTheme = {
  mode: 'dark',
  textPrimary: Palette.grayDark[50],
  textSecondary: Palette.grayDark[300],
  textTertiary: Palette.grayDark[400],
  textQuaternary: Palette.grayDark[400],
  textWhite: Palette.white,
  textPlaceholder: Palette.grayDark[500],
  textBrandPrimary: Palette.grayDark[50],
  textBrandSecondary: Palette.brand[300],
  textErrorPrimary: Palette.error[400],
  textWarningPrimary: Palette.warning[400],
  textSuccessPrimary: Palette.success[400],

  bgPrimary: Palette.grayDark[950],
  bgSecondary: Palette.grayDark[900],
  bgTertiary: Palette.grayDark[800],
  bgActive: Palette.grayDark[800],
  bgBrandSolid: Palette.brand[600],
  bgErrorSolid: Palette.error[500],
  bgWarningSolid: Palette.warning[500],
  bgSuccessSolid: Palette.success[500],

  borderPrimary: Palette.grayDark[700],
  borderSecondary: Palette.grayDark[800],
  borderTertiary: Palette.grayDark[800],
  borderBrand: Palette.brand[400],
  borderBrandSolid: Palette.brand[500],
  borderError: Palette.error[400],

  fgBrandPrimary: Palette.brand[500],
  fgQuaternary: Palette.grayDark[400],
  fgErrorPrimary: Palette.error[500],
  fgWarningPrimary: Palette.warning[500],
  fgSuccessPrimary: Palette.success[500],

  utility: {
    gray: { bg: Palette.grayDark[900], border: Palette.grayDark[700], text: Palette.grayDark[300] },
    brand: { bg: Palette.brand[950], border: Palette.brand[800], text: Palette.brand[300] },
    error: { bg: Palette.error[950], border: Palette.error[800], text: Palette.error[300] },
    warning: { bg: Palette.warning[950], border: Palette.warning[800], text: Palette.warning[300] },
    success: { bg: Palette.success[950], border: Palette.success[800], text: Palette.success[300] },
    'blue-light': { bg: Palette.blueLight[950], border: Palette.blueLight[800], text: Palette.blueLight[300] },
    blue: { bg: Palette.blue[950], border: Palette.blue[800], text: Palette.blue[300] },
    indigo: { bg: Palette.indigo[950], border: Palette.indigo[800], text: Palette.indigo[300] },
    purple: { bg: Palette.purple[950], border: Palette.purple[800], text: Palette.purple[300] },
    pink: { bg: Palette.pink[950], border: Palette.pink[800], text: Palette.pink[300] },
    orange: { bg: Palette.orange[950], border: Palette.orange[800], text: Palette.orange[300] },
    'gray-blue': { bg: Palette.grayBlue[900], border: Palette.grayBlue[800], text: Palette.grayBlue[300] },
  },
};

export const Space = {
  xxs: 2,
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 20,
  '3xl': 24,
  '4xl': 32,
} as const;

export const Radius = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 10,
  xl: 12,
  '2xl': 16,
  full: 9999,
} as const;

export const ChartBarColors: Record<string, string> = {
  'var(--palette-brand-500)': Palette.brand[500],
  'var(--palette-blue-500)': Palette.blue[500],
  'var(--palette-indigo-500)': Palette.indigo[500],
  'var(--palette-purple-500)': Palette.purple[500],
  'var(--palette-success-500)': Palette.success[500],
  'var(--palette-orange-500)': Palette.orange[500],
  'var(--palette-warning-500)': Palette.warning[500],
  'var(--palette-pink-500)': Palette.pink[500],
  'var(--palette-error-500)': Palette.error[500],
  'var(--palette-blue-light-500)': Palette.blueLight[500],
  'var(--palette-gray-blue-500)': Palette.grayBlue[500],
  'var(--palette-gray-light-500)': Palette.grayLight[500],
};
