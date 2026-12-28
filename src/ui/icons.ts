const drawing = {
  fire: '<path d="M12 22c-5 0-8-3-8-8 0-2 .8-4 2.1-5.7.1 2 1.2 3.1 2.6 3.7C8.1 7.8 12 6.8 11 2c5 2.5 9 7.2 9 12 0 5-3.4 8-8 8Z"/><path d="M9 21c-1.5-3 2-5 3-8 1 3 4.5 5 3 8"/>',
  flood: '<path d="m3 10 9-7 9 7M6 8v5m12-5v5M2 15q2.5-3 5 0t5 0 5 0 5 0M2 20q2.5-3 5 0t5 0 5 0 5 0"/>',
  film: '<rect x="2" y="4" width="20" height="16" rx="3"/><path fill="currentColor" d="M10 9v6l5-3z"/>',
  fullscreen: '<path d="M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6"/>',
  windowed: '<path d="M9 3v6H3M21 9h-6V3M3 15h6v6M15 21v-6h6"/>',
  rotate:
    '<rect x="6" y="5" width="12" height="15" rx="2" transform="rotate(-45 12 12)"/><path d="M15 2h5a2 2 0 0 1 2 2v3m0 0-2-2m-11 17H4a2 2 0 0 1-2-2v-3m0 0 2 2"/>',
  back: '<path d="M20 12H4m7 7-7-7 7-7"/>',
  display: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M12 17v4m-4 0h8"/>',
  hand: '<path d="M6 12V6a1.6 1.6 0 0 1 3.2 0v4-6a1.6 1.6 0 0 1 3.2 0v6-5a1.6 1.6 0 0 1 3.2 0v6-3a1.6 1.6 0 0 1 3.2 0v7c0 4-2.8 7-6 7h-1q-3 0-5-3l-4-6q-1-3 2-2l2 2"/>',
  eye: '<path d="M2 12s3-6 10-6 10 6 10 6-3 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  pair: '<path d="M3 20v-3a5 5 0 0 1 5-5h1a5 5 0 0 1 5 5v3m0-16a4 4 0 0 1 0 7m3 2q4 1 4 5v2"/><circle cx="8" cy="7" r="3.4"/>',

  audio: '<path d="M11 4 5.8 8H2v8h3.8l5.2 4zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  muted: '<path d="M11 4 5.8 8H2v8h3.8l5.2 4zM16 9l6 6m0-6-6 6"/>',
  globe:
    '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.1" ry="9.5"/><path d="M2.5 12h19"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  still: '<path d="M2 8h9a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M5 16h8a3 3 0 1 1-3 3"/>',
  exit: '<path d="M6 6l12 12M6 18 18 6"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  practice: '<path d="m1 9 11-5 11 5-11 5L1 9Zm4 2v6c5 3.5 9 3.5 14 0v-6m3-1v7"/>',
  simulation: '<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/><circle cx="12" cy="12" r="3.6"/>',
  location:
    '<path d="M19 10c0 4.4-7 11-7 11S5 14.4 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/>',
  drag: '<path d="M8 11V5a2 2 0 1 1 4 0v5-2a2 2 0 1 1 4 0v3-1a2 2 0 1 1 4 0v5a6 6 0 0 1-6 6h-3c-2 0-3.5-1.5-5-3L3 14a2 2 0 0 1 3-2l2 2v-3Z"/>',
  tick: '<path d="m4 12 5 5L20 6"/>',
  retry: '<path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/>',
  quake: '<path d="M2 20h20M4 17V7l6-3 1 5-2 2 2 3-1 3zM16 5l4 2v10h-6l1-4-2-2 3-3z"/>',
  pain: '<path d="M2 9c0-5.5 6-7 10-2.8C16 2 22 3.5 22 9c0 5.2-6 9.2-10 12-2.1-1.5-4.4-3.2-6.5-5.5"/><path d="M2 12h5l2-3 2.5 6 2.5-4 1 1h3"/>',
  arrest: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m13 7-4 6h4l-2 4 5-6h-4z"/>',
  settings:
    '<path d="M4 6h7m5 0h4M4 12h3m5 0h8M4 18h9m5 0h2"/><circle cx="13" cy="6" r="2.1"/><circle cx="9" cy="12" r="2.1"/><circle cx="15" cy="18" r="2.1"/>',
  pause: '<path stroke-width="4" d="M8 6v12M16 6v12"/>',
  phone:
    '<path d="M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4c0 .7-.5 1.5-2 1.5C10 21.5 2.5 14 2.5 5Q2.5 3 4 3Z"/>',
  camera: '<path d="M2 8L7 8 9 5h6l2 3h5v12H2z"/><circle cx="12" cy="13" r="3.5"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 4 3l-1 1v1m0 3v.2"/>',
  play: '<path fill="currentColor" d="M7 4v16l13-8z"/>',
  house: '<path d="M3 10l9-7 9 7v11h-6v-7H9v7H3z"/>',
  talk: '<path d="M16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12M3 8h5l5-4v16l-5-4H3z"/>',
  crouch:
    '<circle cx="14" cy="4" r="2"/><path d="M15 20H8l-3-4 5-2 1-6 4 1 3 6M9 10l-5 2M10 14l4 2 4 4"/>',
  cross: '<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6l3 2"/>',
  bolt: '<path d="M14 2 4 14h7l-1 8 10-12h-7z"/>',
  move: '<path d="M2 12h20M12 2v20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>',
  info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6m0-10v.2"/>',
  warn: '<path d="m12 3 10 17H2zM12 9v4m0 3v.1"/>',
  enter: '<path d="M20 5v10H4m5-5-5 5 5 5"/>',
};
export type Icon = keyof typeof drawing;
export function icon(name: keyof typeof drawing) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${drawing[name]}</svg>`;
}
