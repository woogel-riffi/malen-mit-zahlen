const line = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const art = d => `<svg viewBox="0 0 48 48" stroke="#4b3f86" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
export default {
  back: line('<path d="M15 5l-7 7 7 7"/>'), close: line('<path d="M6 6l12 12M18 6L6 18"/>'), tick: line('<path stroke-width="3.4" d="M5 13l5 5 9-11"/>'),
  gear: line('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.8"/><circle cx="8" cy="17" r="2.8"/>'),
  play: line('<path d="M7 5l12 7-12 7z" fill="currentColor"/>'), save: line('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'), print: line('<path d="M7 9V4h10v5M7 17H4v-8h16v8h-3M7 14h10v6H7z"/>'),
  again: line('<path d="M5 12a7 7 0 1 0 2.2-5.1L5 9M5 4v5h5"/>'), trash: line('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'), photo: line('<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.4"/>'),
  fit: art('<path fill="none" stroke="#6b5ce0" stroke-width="3.4" d="M8 17V8h9M31 8h9v9M40 31v9h-9M17 40H8v-9"/><rect x="17" y="17" width="14" height="14" rx="2" fill="#dfdbfb"/>'),
  hint: art('<path fill="#ffd257" d="M24 5a14 14 0 0 1 8 25.500c-1.500 1.200-2 2.500-2 4.500H18c0-2-.5-3.300-2-4.500A14 14 0 0 1 24 5z"/><path fill="#b9b2dc" d="M18 35h12v4c0 3-3 5-6 5s-6-2-6-5z"/><path fill="none" d="M18.500 20v2M29.500 20v2M21 26q3 2.500 6 0"/><path stroke="#fff" stroke-width="2.600" fill="none" d="M16 15q1.500-4 5-5"/>'),
  wide: art('<path fill="#c98b52" d="M21 28h6l1.500 14a4.500 4.500 0 0 1-9 0z"/><path fill="#b9b2dc" d="M10 20h28v8H10z"/><path fill="#ff8fb4" d="M10 20V7q3 4 6 0t6 0 6 0 5 0 5-1v14z"/>'),
  bucket: art('<path fill="none" d="M10 15Q24-4 38 15"/><path fill="#8fd3e8" d="M9 15h30l-4 26H13z"/><ellipse cx="24" cy="15" rx="15" ry="5" fill="#6b5ce0"/><path fill="#6b5ce0" d="M30 19v11a3 3 0 0 0 6 0V17z"/>'),
  tabPics: art('<rect x="6" y="6" width="36" height="36" rx="7" fill="#fff"/><path stroke="none" fill="#dfdbfb" d="M11 11h8v8h-8zM29 29h8v8h-8z"/><path stroke="none" fill="#ff8fb4" d="M20 11h8v8h-8z"/><path stroke="none" fill="#ffd257" d="M29 11h8v8h-8zM11 29h8v8h-8z"/><path stroke="none" fill="#6fd0c0" d="M11 20h8v8h-8zM29 20h8v8h-8z"/><path stroke="none" fill="#7d6fe6" d="M20 20h8v8h-8zM20 29h8v8h-8z"/>'),
  tabPhoto: art('<path fill="#8fd3e8" d="M5 15q0-3 3-3h7l3-5h12l3 5h7q3 0 3 3v23q0 3-3 3H8q-3 0-3-3z"/><circle cx="24" cy="26" r="9.500" fill="#fff"/><circle cx="24" cy="26" r="5.500" fill="#7d6fe6"/><circle cx="37" cy="18" r="1.600" fill="#ffd257"/>'),
  tabMine: art('<path fill="#ffe3b0" d="M24 6c11 0 19 7 19 16 0 7-6 9-11 8-4-1-6 2-4 5 2 4-1 7-6 7C12 42 5 34 5 24S13 6 24 6z"/><circle cx="16" cy="18" r="3.600" fill="#ff8fb4"/><circle cx="27" cy="14" r="3.600" fill="#7d6fe6"/><circle cx="35" cy="21" r="3.200" fill="#6fd0c0"/><circle cx="14" cy="28" r="3.600" fill="#ffb938"/>'),
};
