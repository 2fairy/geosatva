const paths = {
  frame: '<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 0L7 12l5 10 5-10-5-10M3 7l4 5h10l4-5M3 17l4-5m10 0 4 5"/>',
  house: '<path d="m2 11 10-8 10 8M5 9v11h5v-7h4v7h5V9"/>',
  glass: '<path d="m12 2 8.7 5v10L12 22l-8.7-5V7Z M8 13l5-5m-2 8 5-5"/>',
  more: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></g>',
  save: '<path d="M4 3h12l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1Z M7 3v6h9V3 M7 21v-8h10v8"/>',
  folder: '<path d="M3 18V6a2 2 0 0 1 2-2h5l2 3h6a2 2 0 0 1 2 2v2 M3 18l3-7h16l-3 8H4a1 1 0 0 1-1-1Z"/>',
  reset: '<path d="M3 5v6h6 M3 11a9 9 0 1 1 2 7"/>',
  unfold: '<path d="m8 7 4-4 4 4M5 10h14M5 14h14m-11 3 4 4 4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  up: '<path d="m6 11 6-6 6 6M12 5v14"/>',
  undo: '<path d="m10 5-6 6 6 6m-6-6h10a5 5 0 0 1 5 5v2"/>',
  fit: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  scaleBlock: '<path d="m3 11 9-5 9 5-9 5-9-5Zm0 0v4l9 5 9-5v-4m-9 5v4"/>',
  section: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3v18m0-9 8-4.5"/>',
  faces: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" fill="currentColor" stroke="none"/>',
  panel: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M15 5v14"/>',
  layers: '<path d="m12 4 9 5-9 5-9-5 9-5Zm-8 9 8 5 8-5"/>',
  row: '<rect x="2.5" y="8" width="5" height="8" rx="1"/><rect x="9.5" y="8" width="5" height="8" rx="1"/><rect x="16.5" y="8" width="5" height="8" rx="1"/>',
  court: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  temple: '<path d="M3 19v-5l4-3m14 8v-5l-4-3M7 19v-8l5-7 5 7v8M3 19h18"/>',
  shape: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/>',
  joint: '<path d="M11 7h-3a5 5 0 0 0 0 10h3m2-10h3a5 5 0 0 1 0 10h-3m-5-5h8"/>',
  rail: '<path d="m3 15 13-9 5 3-13 9-5-3Zm5 3v2l13-9V9"/>',
  drop: '<path d="m12 3-5.5 8.5a6.5 6.5 0 1 0 11 0L12 3Z"/>',
  runoff: '<path d="m3 14 15-8m-8 12 10-5m-6-2 6 2-2 5M5 4l-2 3a2.4 2.4 0 0 0 4 0Z"/>',
  ruler: '<path d="m4 15 11-11 5 5L9 20l-5-5Zm5-5 2 2m1-5 2 2m-8 4 2 2"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>'
};
for (const el of document.querySelectorAll('[data-icon]')) {
  el.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + paths[el.dataset.icon] + '</svg>');
}
