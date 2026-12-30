// The six made-up projects. All measurements are in centimetres: x from the left wall, y from the back wall, z from the floor.
// cut: true = on the near side of the cutting line, so it shows on the plan only.
const base = { wire: '#d8402a', pipe: '#2f78b8', waste: '#4c5552', trim: '#f7f5f1', line: '#1d211f', white: '#fbfaf7', linen: '#efe8df', plant: '#4d7450', steel: '#c3c9cc', glass: '#c9dcdf', glow: '#ffe2a6', sky: '#a9cfe2', book: '#d9cdbd', fruit: '#e2a13a', cane: '#dcb981', stone: '#dddcd8', tile: '#e9e4da', met: '#c39a4a', paint: '#6b7a72', floor2: '#454', rug: '#eee5da', g1: '#8d2740', g2: '#e0a22f', g3: '#1f5d5a', g4: '#d9603b', g5: '#3c3a72' };
const R = {
  living: {
    name: 'Long Wall', kind: 'home', type: 'Living room', title: 'A living room along one long wall', W: 640, H: 290, D: 400, floorP: ['terr', 'big'],
    behind: 'The television unit is behind you.',
    need: 'Seats, books and a television in one room, with a clear path from the door to the window.',
    answer: 'The sofa and a tall bookcase share the back wall, and the television sits opposite. A 1.6 m path stays open between the coffee table and the television unit.',
    vars: { wall: '#b7989f', fab: '#1f4d3d', acc: '#cf5a33', wood: '#6f4531', met: '#c39a4a', floor: '#d9d2cb', rug: '#efe6dc' },
    mats: [['wall', 'Lime plaster', 'All four walls'], ['fab', 'Cotton velvet', 'Sofa'], ['acc', 'Wool', 'Armchair and cushions'], ['wood', 'Wood veneer', 'Bookcase, table and furniture legs'], ['floor', 'Terrazzo tile, 60 x 60 cm', 'Floor'], ['met', 'Brushed metal', 'Lamps, handles and curtain rail']],
    alt: [['Mauve and green', {}], ['Sage and tan', { wall: '#a9b7a0', fab: '#a8683c', acc: '#2f4a5f', wood: '#8a6242', rug: '#f1ecdf' }], ['Ink and ochre', { wall: '#3a4a5c', fab: '#d9a13b', acc: '#b7472f', wood: '#a9764a', rug: '#dfe3e2' }]],
    lamps: [{ x: 188, z: 142, y: 40, r: 230 }, { x: 456, z: 135, y: 47, r: 210 }],
    doors: [{ s: 'r', at: 300, len: 90 }], labels: [['Sofa', 325, 60], ['Television', 325, 372], ['Books', 548, 22]],
    dims: { h: [[215, 435, 100], [478, 618, 263]], v: [[205, 0, 80]] },
    items: [
      ['window', { x: 30, z: 88, w: 110, h: 150, n: 2, bar: 44 }], ['curtain', { x: 12, z: 3, w: 25, h: 258, d: 9, rail: 146 }], ['curtain', { x: 133, z: 3, w: 25, h: 258, d: 9 }],
      ['art', { x: 243, z: 122, w: 76, h: 100, v: 1 }], ['art', { x: 331, z: 122, w: 76, h: 100, v: 0 }],
      ['bookcase', { x: 478, w: 140, h: 255, d: 35, rows: 5, cols: 3, lo: 62 }],
      ['rug', { x: 205, y: 78, w: 290, d: 185 }],
      ['plant', { x: 52, y: 22, w: 72, h: 142, d: 60, seed: 21, m: 'linen' }], ['floorlamp', { x: 168, y: 18, w: 40, h: 160, d: 40 }],
      ['sofa', { x: 215, y: 4, w: 220, h: 80, d: 90, n: 3, thr: 1, pil: [[24, 'acc', 0, -7], [52, 'wall', 26, 6], [150, 'acc', 14, 5]] }],
      ['sidetable', { x: 438, y: 28, w: 36, h: 52, d: 36 }], ['pendant', { x: 439, y: 30, z: 118, w: 34, h: 172, d: 34, sh: 34, v: 'globe' }],
      ['coffee', { x: 265, y: 139, w: 120, h: 38, d: 60 }], ['vase', { x: 340, y: 156, z: 38, w: 22, h: 48, d: 22, m: 'met', s: 0 }],
      ['armchair', { x: 452, y: 140, w: 80, h: 80, d: 78 }], ['tv', { x: 220, y: 360, w: 210, d: 40, cut: 1 }]]
  },
  cafe: {
    name: 'Fifteen Seats', kind: 'work', type: 'Café', title: 'A café with fifteen seats', W: 800, H: 330, D: 480, floorP: ['athan'],
    behind: 'The three small tables are behind you.',
    need: 'As many seats as the room can take, without slowing the queue at the counter.',
    answer: 'A wall bench for six faces three chairs, and three small tables seat the other six. All of them are on one side, so the queue has the other side to itself.',
    vars: { wall: '#efc7ba', fab: '#b8763a', acc: '#2d6a6a', wood: '#7c4a2f', paint: '#6e1f2c', tile: '#6e1f2c', met: '#c79b45', floor: '#f2e6cf' },
    mats: [['tile', 'Glazed tile, 15 x 15 cm', 'Lower wall'], ['paint', 'Fluted timber, painted', 'Counter front'], ['wall', 'Lime wash', 'Upper wall and niches'], ['fab', 'Leather', 'Bench and chairs'], ['floor', 'Athangudi cement tile', 'Floor'], ['met', 'Metal', 'Lamps and display case']],
    alt: [['Oxblood and pink', {}], ['Bottle and butter', { wall: '#f0dc9f', paint: '#1f4a3d', tile: '#1f4a3d', fab: '#a5472e', met: '#c08a3a' }], ['Navy and white', { wall: '#e9ecea', paint: '#22345a', tile: '#22345a', fab: '#c98a4b', met: '#b9bfc4' }]],
    lamps: [{ x: 455, z: 190, y: 92, r: 196 }, { x: 585, z: 190, y: 92, r: 196 }, { x: 715, z: 190, y: 92, r: 196 }, { x: 100, z: 205, y: 142, r: 181 }, { x: 215, z: 205, y: 142, r: 181 }],
    doors: [{ s: 'b', at: 110, len: 100 }, { s: 'b', at: 300, len: 440, k: 'win' }], labels: [['Counter', 155, 142], ['Bench', 585, 28]],
    dims: { h: [[40, 270, 48], [400, 770, 104]], v: [[285, 0, 105]] },
    items: [
      ['tiles', { x: 0, z: 0, w: 800, h: 122, p: 'square', o: .6, cap: 1 }],
      ['niche', { x: 415, z: 140, w: 80, h: 140 }], ['niche', { x: 545, z: 140, w: 80, h: 140 }], ['niche', { x: 675, z: 140, w: 80, h: 140 }],
      ['shelf', { x: 40, z: 172, w: 230, h: 24, d: 25, v: 'cups' }], ['shelf', { x: 40, z: 218, w: 230, h: 28, d: 25, v: 'jars' }], ['menu', { x: 296, z: 170, w: 88, h: 84 }],
      ['plant', { x: 300, y: 18, w: 76, h: 158, d: 66, seed: 9, m: 'linen' }],
      ['bench', { x: 400, y: 0, w: 370, h: 92, d: 55, seats: 6 }],
      ...[425, 555, 685].flatMap(x => [['cafetable', { x, y: 62, w: 60, h: 74, d: 60, sq: 1 }], ['chairback', { x: x + 7, y: 122, w: 46, h: 82, d: 46, c: 'fab', seats: 1 }], ['pendant', { x: x + 11, y: 74, z: 192, w: 38, h: 138, d: 36, sh: 19 }]]),
      ['counter', { x: 40, y: 110, w: 230, h: 105, d: 65 }], ['espresso', { x: 58, y: 120, z: 105, w: 68, h: 44, d: 45 }], ['pastry', { x: 158, y: 122, z: 105, w: 92, h: 46, d: 40 }],
      ['pendant', { x: 83, y: 125, z: 205, w: 34, h: 125, d: 34, sh: 17 }], ['pendant', { x: 198, y: 125, z: 205, w: 34, h: 125, d: 34, sh: 17 }],
      ...[[400, 262], [590, 262], [495, 386]].flatMap(([x, y]) => [['chair', { x, y: y + 7, w: 45, h: 80, d: 46, flip: 1, cut: 1, seats: 1 }], ['cafetable', { x: x + 48, y, w: 60, h: 74, d: 60, cut: 1 }], ['chair', { x: x + 111, y: y + 7, w: 45, h: 80, d: 46, cut: 1, seats: 1 }]])]
  },
  bedroom: {
    name: 'Cane Headboard', kind: 'home', type: 'Bedroom', title: 'A bedroom with a cane headboard', W: 420, H: 285, D: 360, floorP: ['wood'],
    need: 'A calm room with full storage that does not crowd the bed.',
    answer: 'The wardrobe goes on the side wall, with 1 m clear in front of its doors. Its end is open shelves, so you see books as you walk in, not a blank panel.',
    vars: { wall: '#2c4f57', fab: '#b5532f', acc: '#d9a441', wood: '#7a4b31', met: '#cda24f', floor: '#b07a50', rug: '#e9e0d2', cane: '#e0bd84', linen: '#f1ebe3' },
    mats: [['wall', 'Matt paint', 'All four walls'], ['cane', 'Woven cane', 'Headboard'], ['fab', 'Handloom cotton', 'Throw'], ['linen', 'Washed linen', 'Bed'], ['wood', 'Solid wood', 'Bed, side tables, wardrobe'], ['floor', 'Wood plank', 'Floor']],
    alt: [['Petrol and rust', {}], ['Clay and moss', { wall: '#c98f78', fab: '#55663f', acc: '#efe0c4', wood: '#8f5f3e', floor: '#c9a27c' }], ['Chalk and indigo', { wall: '#e6e8e4', fab: '#34457a', acc: '#c96a45', wood: '#a57a50', floor: '#cfb594' }]],
    lamps: [{ x: 52, z: 122, y: 22, r: 181 }, { x: 288, z: 122, y: 22, r: 181 }],
    doors: [{ s: 'b', at: 318, len: 85 }, { s: 'l', at: 130, len: 140, k: 'win' }], labels: [['Bed', 170, 165], ['Wardrobe', 340, 150, 90]],
    dims: { h: [[80, 260, 42]], v: [[325, 0, 115]] },
    items: [
      ['headboard', { x: 50, y: 0, w: 240, h: 115, d: 5, n: 4 }], ['art', { x: 118, z: 150, w: 104, h: 74, v: 3 }],
      ['rug', { x: 40, y: 118, w: 262, d: 165, v: 'stripe' }],
      ['night', { x: 29, y: 6, w: 46, h: 52, d: 40 }], ['night', { x: 265, y: 6, w: 46, h: 52, d: 40, g: 1 }],
      ['pendant', { x: 38, y: 8, z: 122, w: 28, h: 163, d: 28, sh: 26, v: 'cone' }], ['pendant', { x: 274, y: 8, z: 122, w: 28, h: 163, d: 28, sh: 26, v: 'cone' }],
      ['pillows', { x: 80, y: 10, z: 56, w: 180, h: 38, d: 18 }], ['cushions', { x: 80, y: 30, z: 57, w: 180, h: 27, d: 16 }],
      ['bed', { x: 80, y: 6, w: 180, h: 60, d: 205 }], ['wardrobe', { x: 360, y: 60, w: 60, h: 240, d: 180 }]]
  },
  kitchen: {
    name: 'Two Cooks', kind: 'home', type: 'Kitchen', title: 'A kitchen for two cooks', W: 460, H: 280, D: 250, floorP: ['check', 'big30'],
    behind: 'The chopping counter is behind you.',
    need: 'Two people cook at the same time, and need to stop bumping into each other.',
    answer: 'The sink and the hob share one counter, and chopping moves to a second counter opposite. The gap between the two is 1.3 m, so one person can pass behind the other.',
    vars: { wall: '#f2dd9d', paint: '#2f5480', fab: '#2f5480', acc: '#d9633f', wood: '#b98350', met: '#d0a24a', floor: '#f4f1ea', floor2: '#9db4c2', tile: '#f3ede1' },
    mats: [['paint', 'Painted shutters', 'Cabinets and tall unit'], ['stone', 'Quartz', 'Counters'], ['tile', 'Glazed tile, stacked upright', 'Wall behind the hob'], ['wall', 'Washable paint', 'Walls'], ['floor', 'Matt tile, chequered', 'Floor'], ['met', 'Metal', 'Handles, tap and lamp']],
    alt: [['Blue and butter', {}], ['Olive and white', { wall: '#eef0ea', paint: '#6c7440', floor2: '#c7c3ae', tile: '#d99a78' }], ['Brick and cream', { wall: '#f3e7d3', paint: '#a3452f', floor2: '#d8b79c', tile: '#dfe6df', met: '#b9bfc4' }]],
    lamps: [{ x: 210, z: 152, y: 40, r: 174 }, { x: 325, z: 186, y: 34, r: 181 }, { x: 74, z: 212, y: 30, r: 160 }],
    doors: [{ s: 'l', at: 78, len: 90 }], labels: [['Sink', 130, 32], ['Hob', 270, 32], ['Chopping', 292, 221], ['Fridge', 424, 34]],
    bare: { h: [[24, 124, 236]], v: [[140, 0, 112]] },
    dims: { h: [[0, 386, 24], [165, 255, 208]], v: [[70, 0, 88], [262, 88, 152]] },
    items: [
      ['tiles', { x: 0, z: 88, w: 386, h: 98, p: 'stack', o: 1 }], ['window', { x: 24, z: 112, w: 100, h: 108, n: 2 }],
      ['hood', { x: 165, y: 0, z: 152, w: 90, h: 44, d: 50 }], ['wallcab', { x: 264, y: 0, z: 186, w: 122, h: 78, d: 34, n: 2 }], ['shelf', { x: 268, y: 0, z: 138, w: 114, h: 27, d: 20, v: 'jars' }],
      ['pendant', { x: 60, y: 16, z: 212, w: 28, h: 68, d: 28, sh: 14 }],
      ['base', { x: 0, y: 0, w: 386, h: 88, d: 60, u: [45, 60, 60, 90, 65.5, 65.5], sink: 48, hob: 175 }], ['tap', { x: 62, y: 6, z: 88, w: 20, h: 28, d: 6 }], ['hob', { x: 175, y: 10, z: 88, w: 70, h: 21, d: 40 }],
      ['bowl', { x: 300, y: 18, z: 88, w: 36, h: 18, d: 30 }], ['tall', { x: 386, y: 0, w: 74, h: 230, d: 62 }],
      ['nearcounter', { x: 70, y: 190, w: 280, d: 60, v: 'prep', cut: 1 }]]
  },
  shop: {
    name: 'One Big Mirror', kind: 'work', type: 'Clothes shop', title: 'A clothes shop with one big mirror', W: 560, H: 310, D: 420, floorP: ['big'],
    behind: 'The till and trial rooms are behind you.',
    need: 'Folded and hanging clothes in one small room, with space to stand back and look at yourself.',
    answer: 'Folded clothes fill the left bay and two rails take the rest of the wall. The mirror stands between the rails, and the floor in front of it stays empty.',
    vars: { wall: '#a9c3cf', wood: '#c39a6b', met: '#2a2d2c', paint: '#24464f', fab: '#24464f', acc: '#d9603b', floor: '#b8593a' },
    mats: [['wall', 'Matt paint', 'Walls'], ['wood', 'Wood veneer', 'Shelves and display table'], ['met', 'Powder-coated steel', 'Rails and mirror frame'], ['floor', 'Matt tile, 60 x 60 cm', 'Floor']],
    alt: [['Rain blue and terracotta', {}], ['Plum and brass', { wall: '#6b3f55', wood: '#d8b88d', met: '#d0a24a', floor: '#cfc6bd' }], ['Lime white and green', { wall: '#eceee6', wood: '#9c6f48', met: '#2f5b48', floor: '#7f9385' }]],
    lamps: [86, 214, 341, 468].map(x => ({ x, z: 165, y: 30, r: 215 })),
    doors: [{ s: 'b', at: 292, len: 90 }, { s: 'b', at: 400, len: 140, k: 'win' }], labels: [['Rail', 218, 34], ['Rail', 471, 34], ['Till', 480, 318], ['Trial 1', 62, 372], ['Trial 2', 158, 372]],
    dims: { h: [[16, 136, 252], [302, 380, 222]], v: [[296, 0, 208]] },
    items: [
      ['spots', { x: 40, y: 12, z: 292, w: 480, h: 18, d: 8, n: 4 }],
      ['folds', { x: 16, y: 0, w: 120, h: 240, d: 40, rows: 6, cols: 2 }], ['shelf', { x: 156, z: 200, y: 0, w: 126, h: 32, d: 25, b: .4, seed: 15 }], ['shelf', { x: 400, z: 200, y: 0, w: 142, h: 32, d: 25, b: .45, seed: 25 }],
      ['mirror', { x: 302, y: 2, w: 78, h: 208, d: 5 }], ['rail', { x: 156, y: 6, w: 126, h: 165, d: 50, seed: 5 }], ['rail', { x: 400, y: 6, w: 142, h: 165, d: 50, seed: 14, g: ['g4', 'g1', 'g5', 'g3', 'g2'] }],
      ['plinth', { x: 128, y: 165, w: 146, h: 72, d: 70 }],
      ['trial', { x: 14, y: 318, w: 192, d: 102, cut: 1 }], ['till', { x: 420, y: 290, w: 120, d: 50, cut: 1 }]]
  },
  study: {
    name: 'Spare Corner', kind: 'home', type: 'Study', title: 'A study in a spare corner', W: 320, H: 280, D: 260, floorP: ['wood'],
    need: 'A full working desk in the smallest room of the flat.',
    answer: 'Desk, pinboard and shelves stack up on one wall, 1.7 m wide. The window stays clear beside them, so daylight comes from the side.',
    vars: { wall: '#c5c89a', block: '#7c8250', paint: '#5d6540', wood: '#a9713f', fab: '#d7552f', acc: '#e0a53a', met: '#2a2d2c', floor: '#c9a583', rug: '#efe7d6' },
    mats: [['block', 'Matt paint, darker', 'Colour block behind the desk'], ['wall', 'Matt paint, lighter', 'Walls'], ['wood', 'Wood veneer', 'Desk, shelves and chair legs'], ['fab', 'Wool felt', 'Chair'], ['linen', 'Linen', 'Pinboard'], ['floor', 'Wood plank', 'Floor']],
    alt: [['Olive and brick', {}], ['Slate and lemon', { wall: '#c8d0d6', block: '#5b6b7c', paint: '#3e4c5b', fab: '#e2bd3a', acc: '#c9583a' }], ['Rose and forest', { wall: '#ecd3cd', block: '#c98d86', paint: '#2e5444', fab: '#2e5444', acc: '#b5472f' }]],
    lamps: [{ x: 63, z: 98, y: 30, r: 174 }, { x: 110, z: 170, y: 20, r: 152 }],
    doors: [{ s: 'b', at: 215, len: 85 }], labels: [['Desk', 160, 45]],
    dims: { h: [[25, 195, 254]], v: [[208, 0, 75], [208, 75, 178]] },
    items: [
      ['block', { x: 0, z: 0, w: 212, h: 280 }], ['window', { x: 232, z: 92, w: 68, h: 135, n: 1, bar: 40 }],
      ['shelf', { x: 25, y: 0, z: 212, w: 170, h: 30, d: 24, b: .62, seed: 31 }], ['shelf', { x: 25, y: 0, z: 172, w: 170, h: 30, d: 24, b: .5, seed: 44, lit: 1 }], ['pinboard', { x: 44, z: 100, w: 120, h: 60 }],
      ['rug', { x: 32, y: 80, w: 172, d: 120, v: 'stripe' }],
      ['desk', { x: 25, y: 0, w: 170, h: 75, d: 60 }], ['desklamp', { x: 36, y: 16, z: 75, w: 46, h: 44, d: 20 }], ['laptop', { x: 97, y: 18, z: 75, w: 36, h: 25, d: 26 }],
      ['plant', { x: 236, y: 14, w: 62, h: 118, d: 56, seed: 33, m: 'acc' }], ['chairback', { x: 92, y: 66, w: 48, h: 84, d: 48, c: 'fab' }]]
  }
};
for (const k in R) { const r = R[k]; r.id = k; r.vars = { ...base, block: r.vars.wall, ...r.vars }; r.items = r.items.map(([t, i]) => ({ t, x: 0, y: 0, z: 0, d: 2, h: 1, ...i })); }
export const ROOMS = R, IDS = ['living', 'bedroom', 'study', 'cafe', 'kitchen', 'shop']; // this order fills whole rows on the Projects page
const area = r => Math.round(r.W * r.D / 929.03);
export const ft = cm => { let i = Math.round(cm / 2.54); return `${Math.floor(i / 12)}\u00a0ft${i % 12 ? `\u00a0${i % 12}\u00a0in` : ''}`; };
export const size = r => `${ft(r.W)} x ${ft(r.D)}`, sqft = r => `${area(r)} sq ft`;
export const seats = r => r.items.reduce((a, i) => a + (i.seats || 0), 0);
