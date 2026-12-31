// Crisp zero-lag native CSS SVG cursors matching the 3D white/thick-black-edge arrow set.
// No RAF loop, no trailing easing, normal cursor on touch devices automatically.

function toCursorUrl(svgBody: string, hotX = 5, hotY = 3, fallback = 'default'): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${svgBody}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hotX} ${hotY}, ${fallback}`;
}

// Extruded 3D white arrow with thick black outline (matching the reference sheet)
const BASE_ARROW = `
  <path d="M7.5 4.8L23.5 14.4L15.4 16.9L12.6 25.2L7.5 4.8Z" fill="#0a0a0b" stroke="#0a0a0b" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M5.2 3.2L21.2 12.8L13.1 15.3L10.3 23.6L5.2 3.2Z" fill="#ffffff" stroke="#0a0a0b" stroke-width="2.1" stroke-linejoin="round"/>
`;

export const CURSOR_DEFAULT = toCursorUrl(BASE_ARROW, 5, 3, 'default');

export const CURSOR_POINTER = toCursorUrl(
  `
  <circle cx="5.2" cy="3.2" r="2.8" fill="none" stroke="#0a0a0b" stroke-width="1.3" stroke-dasharray="12 5"/>
  <circle cx="5.2" cy="3.2" r="4.6" fill="none" stroke="#0a0a0b" stroke-width="0.9" stroke-dasharray="6 4"/>
  ${BASE_ARROW}
  `,
  5,
  3,
  'pointer'
);

export const CURSOR_DRAG = toCursorUrl(
  `
  <path d="M2 7.5V2H7.5" fill="none" stroke="#0a0a0b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
  ${BASE_ARROW}
  `,
  5,
  3,
  'grab'
);

export const CURSOR_DRAGGING = toCursorUrl(
  `
  <path d="M2.5 8V2.5H8" fill="none" stroke="#0a0a0b" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M7.1 5.4L22.2 14.5L14.5 16.8L11.9 24.6L7.1 5.4Z" fill="#0a0a0b" stroke="#0a0a0b" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M5.8 4L20.8 13L13.2 15.3L10.6 23L5.8 4Z" fill="#ffffff" stroke="#0a0a0b" stroke-width="2" stroke-linejoin="round"/>
  `,
  5,
  3,
  'grabbing'
);

export const CURSOR_RESIZE = toCursorUrl(
  `
  <path d="M2 2L8 8M2 2H5.5M2 2V5.5M8 8H4.5M8 8V4.5" fill="none" stroke="#0a0a0b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  <g transform="translate(3,3)">${BASE_ARROW}</g>
  `,
  6,
  6,
  'nwse-resize'
);

export const CURSOR_ROTATE = toCursorUrl(
  `
  <path d="M2.5 6A5 5 0 1 1 8.5 3" fill="none" stroke="#0a0a0b" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M8.5 1V4H5.5" fill="none" stroke="#0a0a0b" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  <g transform="translate(2,2)">${BASE_ARROW}</g>
  `,
  6,
  5,
  'alias'
);

export const CURSOR_TEXT = toCursorUrl(
  `
  <path d="M2.5 2H6.5M4.5 2V11M2.5 11H6.5" fill="none" stroke="#0a0a0b" stroke-width="1.6" stroke-linecap="round"/>
  <g transform="translate(3,1)">${BASE_ARROW}</g>
  `,
  4,
  6,
  'text'
);

export const CURSOR_LOADING = toCursorUrl(
  `
  <path d="M2 2H7.5M2 10H7.5M2.6 2L4.75 6L6.9 2M2.6 10L4.75 6L6.9 10" fill="none" stroke="#0a0a0b" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
  <g transform="translate(3,1)">${BASE_ARROW}</g>
  `,
  5,
  4,
  'wait'
);

export const CURSOR_SUCCESS = toCursorUrl(
  `
  <path d="M5 0.5L6.1 3.7L9.3 4.8L6.1 5.9L5 9.1L3.9 5.9L0.7 4.8L3.9 3.7Z" fill="#0a0a0b"/>
  <g transform="translate(3,2)">${BASE_ARROW}</g>
  `,
  5,
  4,
  'default'
);

export const CURSOR_CSS_VARS: Record<string, string> = {
  '--cur-default': CURSOR_DEFAULT,
  '--cur-pointer': CURSOR_POINTER,
  '--cur-drag': CURSOR_DRAG,
  '--cur-dragging': CURSOR_DRAGGING,
  '--cur-resize': CURSOR_RESIZE,
  '--cur-rotate': CURSOR_ROTATE,
  '--cur-text': CURSOR_TEXT,
  '--cur-loading': CURSOR_LOADING,
  '--cur-success': CURSOR_SUCCESS,
};
