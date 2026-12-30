// Pixel icons for the tab bar, in the style of the fox. Built into js/tab-icons.js by build-pictures.mjs
import { e, r } from './engine.mjs';
const W = '#ffffff';
export default [
  { id: 'kamera', n: 60, ink: '#40182a', f(g) {
    g.s('#f2596b', r(16, 14, 16, 12, 3), { h: 1, d: 2 });
    g.s('#4fb3e0', 'M34 24L39 12Q40 9 44 9H64Q68 9 69 12L74 24Z', { h: 2, d: 3 });
    g.s('#4fb3e0', r(3, 21, 94, 66, 10), { h: 3, d: 5 }); g.s('#fff1df', 'M0 38H100V50H0Z', { clip: 1 });
    g.s('#5d2a35', e(50, 54, 28), { h: 2, d: 3 }); g.s('#fff1df', e(50, 54, 22), { h: 0, d: 3 }); g.s('#7d6fe6', e(50, 54, 15.500), { h: 2, d: 4 });
    g.s(W, e(44.500, 48, 4.600), { o: 0, h: 0, d: 0 }); g.s(W, e(56, 60, 2.200), { o: 0, h: 0, d: 0 });
    g.s('#ffc23f', e(85, 31, 5), { h: 0, d: 0 });
  } },
  { id: 'palette', n: 60, ink: '#40182a', f(g) {
    g.s('#e8b277', 'M50 10C76 10 96 26 96 47C96 62 84 66 72 63C62 61 58 68 62 76C66 86 58 92 46 91C20 89 4 72 4 50C4 27 24 10 50 10Z', { h: 3, d: 5 });
    for (const [x, y, c] of [[25, 38, '#f2596b'], [47, 25, '#ffc23f'], [72, 30, '#54c08a'], [20, 60, '#4fb3e0'], [39, 76, '#8a6fe6']]) g.s(c, e(x, y, 9.200, 8.600), { h: 1, d: 2 });
    g.s('#5d2a35', e(82, 48, 5.500, 4.600), { h: 0, d: 0 });
    g.s('#ee7a34', 'M93 60L99 66L66 97L58 99L61 91Z', { h: 1, d: 2 }); g.s('#5d2a35', 'M56 88L70 100H54Z', { clip: 1 });
  } },
];
