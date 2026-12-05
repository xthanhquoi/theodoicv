const paths = {
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  book:'<path d="M12 6v15M3 4c4-1 7 0 9 2 2-2 5-3 9-2v15c-4-1-7 0-9 2-2-2-5-3-9-2z"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  inbox:'<path d="M4 4h16l2 10v5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-5zM2 14h6l2 3h4l2-3h6M12 6v6m-2-2 2 2 2-2"/>',
  list:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M10 8h6m-6 4h6m-6 4h6M7 8h.01M7 12h.01M7 16h.01"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert:'<path d="m10.3 4.8-7.9 14a1 1 0 0 0 .9 1.5h17.4a1 1 0 0 0 .9-1.5l-7.9-14a2 2 0 0 0-3.4 0Z"/><path d="M12 10v4m0 3h.01"/>',
  file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
  check:'<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  logout:'<path d="M12 4H5v16h7m1-12 4 4-4 4m-4-4h12"/>',
  user:'<circle cx="12" cy="7" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  history:'<path d="M3 12a9 9 0 1 1 3 6.7M3 7v5h5m4-4v4l3 2"/>',
  spark:'<path d="M12 2.5 14.6 9l6.9 3-6.9 2.7-2.6 6.8-2.7-6.8L2.5 12l6.8-3z"/>',
};
export const icon = name => name ? `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>` : '';
export const sticker = (name, color='wine') => `<span class="sticker sticker-${color}" aria-hidden="true"><span class="sticker-back"></span><span class="sticker-front">${icon(name)}</span><span class="sticker-spark">${icon('spark')}</span></span>`;
