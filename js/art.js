// Spot illustrations for empty states. One per screen at most.
// Grammar (research_notes/redesign/colour-research.md): rounded rects and circles only, at most 15 shapes,
// figure in ink, one category accent. Colours come from css/art.css: .a-bd backdrop (category tint),
// .a-ac accent fill, .a-ln paper with an ink edge, .a-in ink, .a-dsh a dashed ink edge.
// Lock In draws the same shapes in mono.

const svg = (cat, label, body) => `<svg class="art${cat ? ' c-' + cat : ''}" viewBox="0 0 120 90" role="img" aria-label="${label}">${body}</svg>`;
const R = (x, y, w, h, r, c, t = '') => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${t ? ` transform="${t}"` : ''}/>`;
const C = (cx, cy, r, c) => `<circle class="${c}" cx="${cx}" cy="${cy}" r="${r}"/>`;

// No meals logged yet: an empty plate, fork and knife. (Fuel, citron) 12 shapes.
export const artMeals = () => svg('food', 'An empty plate',
  C(60, 46, 38, 'a-bd') +
  C(60, 46, 25, 'a-ln') + C(60, 46, 17, 'a-ac') + C(60, 46, 17, 'a-ring') +
  R(22, 30, 3, 14, 1.5, 'a-in') + R(27, 30, 3, 14, 1.5, 'a-in') + R(20, 40, 12, 7, 3.5, 'a-in') + R(23.5, 44, 5, 28, 2.5, 'a-in') +
  R(91, 26, 8, 30, 4, 'a-in') + R(92.5, 50, 5, 22, 2.5, 'a-in') +
  C(87, 18, 3, 'a-ac') + C(96, 13, 2, 'a-ac'));

// Rest day: a resting dumbbell under a moon. (Train, cobalt) 12 shapes.
export const artRest = () => svg('train', 'A dumbbell resting under the moon',
  C(60, 46, 38, 'a-bd') +
  C(76, 27, 10, 'a-in') + C(80.5, 23, 9, 'a-bd') +
  C(40, 18, 2, 'a-ac') + C(52, 10, 1.4, 'a-ac') + C(30, 30, 1.4, 'a-ac') +
  R(14, 76, 92, 3, 1.5, 'a-in') +
  R(34, 63, 52, 6, 3, 'a-in') +
  R(26, 52, 12, 24, 4, 'a-ac') + R(26, 52, 12, 24, 4, 'a-edge') +
  R(82, 52, 12, 24, 4, 'a-ac') + R(82, 52, 12, 24, 4, 'a-edge'));

// No friends yet: you, and an open seat beside you. (No category: ink only) 9 shapes.
export const artFriends = () => svg('', 'You and an empty spot for a friend',
  C(60, 46, 38, 'a-bd') +
  C(44, 34, 10, 'a-in') + R(28, 49, 32, 30, 14, 'a-in') +
  C(78, 34, 10, 'a-dsh') + R(62, 49, 32, 30, 14, 'a-dsh') +
  C(92, 62, 10, 'a-ln') + R(87, 61, 10, 2.4, 1.2, 'a-in') + R(90.8, 57.2, 2.4, 10, 1.2, 'a-in') +
  C(60, 14, 2, 'a-in'));

// No workouts yet: a dumbbell on the floor, ready. (Train, cobalt) 11 shapes.
export const artWorkouts = () => svg('train', 'A dumbbell, ready',
  C(60, 46, 38, 'a-bd') +
  R(14, 76, 92, 3, 1.5, 'a-in') +
  R(30, 51, 60, 7, 3.5, 'a-in') +
  R(20, 38, 13, 34, 5, 'a-ac') + R(20, 38, 13, 34, 5, 'a-edge') + R(87, 38, 13, 34, 5, 'a-ac') + R(87, 38, 13, 34, 5, 'a-edge') +
  R(12, 45, 8, 20, 3, 'a-in') + R(100, 45, 8, 20, 3, 'a-in') +
  C(60, 22, 3, 'a-ac') + C(70, 16, 2, 'a-ac'));

// No cardio yet: a stopwatch. (Move, aqua) 10 shapes.
export const artCardio = () => svg('move', 'A stopwatch',
  C(60, 46, 38, 'a-bd') +
  R(54, 8, 12, 7, 3, 'a-in') + R(57.5, 13, 5, 8, 2, 'a-in') + R(80, 18, 9, 6, 3, 'a-in', 'rotate(40 84.5 21)') +
  C(60, 52, 28, 'a-ln') + C(60, 52, 21, 'a-ac') + C(60, 52, 21, 'a-ring') +
  R(58.5, 34, 3, 20, 1.5, 'a-in') + R(58.5, 50, 3, 14, 1.5, 'a-in', 'rotate(-60 60 52)') + C(60, 52, 3.5, 'a-in'));

export const ART = { meals: artMeals, rest: artRest, friends: artFriends, workouts: artWorkouts, cardio: artCardio };

// One illustration per screen: a view calls artReset() before it renders, then artOnce(fn) hands out the first one only.
let artUsed = false;
export const artReset = () => { artUsed = false; };
export const artOnce = f => { if (artUsed) return ''; artUsed = true; return f(); };
