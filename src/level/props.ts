import { ARRIVALS_KINDS } from './arrivals-props';
import { LAUNDRY_KINDS } from './laundry-props';
import { SWITCHBOARD_KINDS } from './switchboard-props';
import SIZES from './props.json';

/** What a piece of furniture is made of and how it behaves. Models and sizes: props.json, picture of all of them: docs/furniture.jpg */
export interface PropKind {
  /** kind of sound and splinters */ what: 'glass' | 'crystal' | 'lamp' | 'porcelain' | 'wood' | 'metal' | 'plastic' | 'leather' | 'plant' | 'fabric' | 'stone' | 'shell' | 'coral' | 'paper';
  /** kg. Up to 60 the ship pushes it aside, heavier things stop the ship unless it boosts */ mass: number;
  hp: number; /** breaks when it hits something with this speed, m/s */ crash: number;
  /** hangs on a wall or a ceiling: does not fall until something hits it */ hangs?: boolean;
  /** never moves, but can break */ fixed?: boolean; /** nothing collides with it */ soft?: boolean;
  /** answers when it is touched or hit */ use?: string; /** own sound of a bump */ knock?: string; bounce?: number;
}
type K = PropKind;
const wood = (mass: number, hp: number, o: Partial<K> = {}): K => ({ what: 'wood', mass, hp, crash: 13, ...o }), seat = (mass: number, hp: number, o: Partial<K> = {}): K => ({ what: 'leather', mass, hp, crash: 17, ...o });
const china = (mass: number, hp = 3, o: Partial<K> = {}): K => ({ what: 'porcelain', mass, hp, crash: 3.2, ...o }), glass = (mass: number, hp = 2, o: Partial<K> = {}): K => ({ what: 'glass', mass, hp, crash: 2.8, ...o });
const metal = (mass: number, hp: number, o: Partial<K> = {}): K => ({ what: 'metal', mass, hp, crash: 16, ...o }), lamp = (mass: number, hp = 6, o: Partial<K> = {}): K => ({ what: 'lamp', mass, hp, crash: 3.5, ...o });
const plant = (mass: number, hp = 14, o: Partial<K> = {}): K => ({ what: 'plant', mass, hp, crash: 6, ...o }), cloth = (mass: number, hp = 20, o: Partial<K> = {}): K => ({ what: 'fabric', mass, hp, crash: 30, ...o });
const reef = (mass: number, hp = 12, o: Partial<K> = {}): K => ({ what: 'coral', mass, hp, crash: 4, ...o }), shell = (mass: number, hp = 8, o: Partial<K> = {}): K => ({ what: 'shell', mass, hp, crash: 4, ...o }), fish: K = { what: 'plastic', mass: 6, hp: 10, crash: 7, hangs: true };
const paper: K = { what: 'paper', mass: 1, hp: 4, crash: 40 }, flat: Partial<K> = { fixed: true, soft: true, hangs: true };

export const KINDS: Record<string, PropKind> = {
  club: seat(28, 45), clubRed: seat(28, 45), clubTeal: seat(28, 45), sofa: seat(55, 80), sofaTeal: seat(55, 80), armchair: seat(26, 45), sidechair: wood(9, 26), bistro: wood(6, 20), stool: metal(12, 40), bench: seat(18, 40), deck: wood(14, 30), cushion: cloth(1, 14),
  table: wood(24, 45), coffee: wood(26, 45), side: wood(9, 26), counter: wood(400, 260, { fixed: true }), pianoGrand: wood(380, 240, { use: 'piano' }), shelf: wood(130, 100), shelfB: wood(130, 100), shelfC: wood(130, 100), cabinet: wood(110, 90), rack: wood(160, 120, { fixed: true, hangs: true }), wallshelf: wood(8, 24, { hangs: true }),
  banker: lamp(2), torch: lamp(9, 8), tablelamp: lamp(3), sconce: lamp(2, 6, { hangs: true, fixed: true }), pendant: lamp(4, 6, { hangs: true }), chandelier: { what: 'crystal', mass: 90, hp: 40, crash: 3, hangs: true }, bulb: lamp(1, 3, { hangs: true }),
  palm: plant(30, 26), fern: plant(4), broad: plant(8), blade: plant(6), flowers: plant(2, 6), ivy: plant(3, 12, { ...flat }), topiary: plant(34, 26), orchid: plant(2, 6), pot: china(14, 12), clay: china(12, 12), urn: { what: 'stone', mass: 90, hp: 50, crash: 6 },
  case1: seat(12, 26), case2: seat(12, 26), case3: seat(14, 26), case4: seat(14, 26), trunk: seat(30, 40), hatbox: cloth(2, 12), cart: metal(38, 60), umbrellas: metal(6, 24), hat1: cloth(0.4, 10), hat2: cloth(0.4, 10), hat3: cloth(0.4, 10), hat4: cloth(0.4, 10), hatstand: wood(7, 24),
  duck: { what: 'plastic', mass: 0.6, hp: 30, crash: 60, use: 'duck', knock: 'duck', bounce: 0.6 }, beachball: { what: 'plastic', mass: 0.4, hp: 8, crash: 60, knock: 'ball', bounce: 0.82, use: 'leak' }, swimring: { what: 'plastic', mass: 0.8, hp: 14, crash: 60, bounce: 0.5, use: 'leak' }, submarine: metal(50, 70, { use: 'sonar' }), bucket: metal(2, 30, { use: 'water', bounce: 0.35 }),
  cup: china(0.4, 1), bottle1: glass(1), bottle2: glass(1), bottle3: glass(1), bottle4: glass(1), coupe: glass(0.3, 1), espresso: metal(24, 40, { use: 'espresso' }), cake: china(2, 4), cloche: glass(1.5, 2), register: metal(28, 40, { use: 'coins' }), gramophone: wood(9, 40, { use: 'gramophone' }), phone: { what: 'plastic', mass: 3, hp: 30, crash: 12, use: 'phone' }, typewriter: metal(10, 40, { use: 'typewriter' }), globe: wood(9, 36, { use: 'globe' }), helmet: metal(18, 50), sax: metal(3, 26, { use: 'horn' }), stereo: { what: 'plastic', mass: 12, hp: 40, crash: 10, use: 'radio' }, harp: shell(3),
  clock: wood(5, 24, { hangs: true, what: 'glass', use: 'clock' }), longcase: wood(60, 50, { use: 'longcase' }), extinguisher: metal(9, 24, { hangs: true, crash: 60, bounce: 0.45, use: 'extinguisher' }), ashtray: metal(14, 40), vending: metal(260, 110, { use: 'vending' }), postbox: metal(70, 80, { use: 'post' }), rope: metal(9, 40), burner: { what: 'plastic', mass: 1, hp: 6, crash: 6 },
  poster1: { ...paper, ...flat }, poster2: { ...paper, ...flat }, poster3: { ...paper, ...flat }, poster4: { ...paper, ...flat }, curtain: cloth(6, 30, { ...flat }), banner: cloth(3, 26, { ...flat }), rug: cloth(12, 400, { ...flat }), rail: metal(24, 60, { fixed: true }), newel: metal(26, 70, { fixed: true }), door: wood(40, 60, { fixed: true, hangs: true }),
  pane: glass(40, 10, { fixed: true, hangs: true, crash: 90 }), showcase: glass(14, 8, { fixed: true, hangs: true, crash: 90 }), books: { ...paper, mass: 4, hp: 20 }, paper: { ...paper, soft: true }, menu: paper, bell: metal(1, 40, { use: 'bell' }),
  vaseA: china(6), vaseB: china(6), vaseC: china(6), vaseD: china(6), ewer: china(3, 4, { use: 'water' }), kylix: china(2), carved: wood(12, 30), panel: { ...paper, ...flat }, relay: metal(3, 20, { use: 'sparks' }), galvano: metal(4, 20, { use: 'sparks' }),
  puffer: shell(2, 6), jaw: shell(8, 14), crab: shell(3), staghorn: reef(10), elkhorn: reef(10), antler: reef(10), plate: reef(9), brain: { what: 'stone', mass: 30, hp: 30, crash: 7 }, mushroom: reef(5), redcoral: reef(8), cupcoral: reef(6), cauli: reef(8), cactus: reef(8), needle: reef(8), rose: reef(8), cone: shell(1), helmetshell: shell(4), slitshell: shell(2), murex: shell(2), starfish: shell(0.5, 4), spiral: shell(2), ammonite: { what: 'stone', mass: 16, hp: 26, crash: 7 }, clam: shell(20, 20), fossil: { what: 'stone', mass: 12, hp: 24, crash: 7 }, tooth: shell(2), thorny: shell(1), comb: shell(1),
  fishTrigger: fish, fishButterfly: fish, fishWrasse: fish, fishSnapper: fish, manta: fish, sunfish: fish, fishBox: fish, fishTang: fish, fishBat: fish, fishEmperor: fish, fishLion: fish, fishRegal: fish, whaleshark: { ...fish, mass: 60, hp: 60 }, hammerhead: { ...fish, mass: 30, hp: 40 }, fishMandarin: fish, fishIdol: fish, fishYellow: fish,
  // the Orchard
  tomatoes: plant(40, 24), sunflowers: plant(14, 12), lettuce: plant(3, 6), cabbage: plant(4, 8), lavender: plant(5, 8), roses: plant(8, 10), marigolds: plant(2, 5), orangetree: plant(48, 30), vine: plant(3, 12, { ...flat }), gardenbench: wood(38, 40), wheelbarrow: metal(26, 40), wateringcan: metal(3, 20, { use: 'water' }), beehive: wood(22, 40, { use: 'bees' }), gnome: china(9, 8), seedlings: plant(3, 6), claypots: china(9, 5), applebasket: wood(9, 14), spade: metal(3, 24), beanbox: wood(6, 40), libraryladder: wood(30, 40), hosereel: metal(28, 40, { use: 'hose' }),
};
Object.assign(KINDS, ARRIVALS_KINDS, LAUNDRY_KINDS, SWITCHBOARD_KINDS);
export type PropName = keyof typeof SIZES;
type Size = { lo: [number, number, number]; hi: [number, number, number] };
/** Corners of the model in meters, before `s`. The origin is on the floor in the middle, for hanging things where they are fixed. */
export const sizeOf = (m: string): Size => (SIZES as unknown as Record<string, Size>)[m];
export const isProp = (m: string) => m in SIZES;
