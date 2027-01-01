import type { ChapterId } from '../level/types';
import type { World } from './world';

/** The activities of the house: what there is to try beside the way, three on every floor. Nothing in the chapters knows about them, they are read off the scripts. What was tried once stays on the list. */
export interface Activity {
  id: string; chapter: ChapterId; name: string; /** where, and what to do */ text: string; /** what the guest file says about it afterwards */ note: string;
  did(s: any, w: World): boolean; /** the mark a campaign keeps of it */ fact?: string;
}
const fact = (k: string) => ({ fact: k, did: (_: any, w: World) => !!w.campaign.facts[k] }), once = (k: string) => (s: any) => !!s.did?.(k);
export const ACTIVITIES: Activity[] = [
  { id: 'bell', chapter: 'arrivals', name: 'Ringing for service', text: 'Atrium, reception desk. After the fifth time we will ask you to stop.', note: 'Rang five times. We heard the first one.', did: (_, w) => w.stats.bell >= 5 },
  { id: 'belt', chapter: 'arrivals', name: 'Luggage carousel, fast', text: 'Baggage hall. The button has two speeds. The second one was never meant for guests.', note: 'Used the fast setting. We are still collecting suitcases.', did: (s) => s.carousels.reduce((a: number, c: any) => a + c.lost, 0) > 2 },
  { id: 'room', chapter: 'arrivals', name: 'Viewing a room', text: 'Atrium, up on the gallery. One door is open for you.', note: 'Looked at a room. Did not ask for the price.', did: once('room') },
  { id: 'gnomes', chapter: 'orchard', name: 'Meeting of the gnomes', text: 'Juice hall, behind one of the hedges. Look away for a moment, then look again.', note: 'Attended as an observer. The minutes mention her twice.', did: (s) => s.meeting?.looked > 0 },
  { id: 'sun', chapter: 'orchard', name: 'Weather on request', text: 'Terraces. Day, evening, night or rain. To order, shoot the sun.', note: 'Shot the sun. It took it well.', did: once('sun') },
  { id: 'seeds', chapter: 'orchard', name: 'Seeds, self-service', text: 'Seed library. A shot opens a drawer. Open ten. What grows is what it says on the label.', note: 'Opened ten drawers. Left ten open.', did: (s) => s.seeds?.opened >= 10 },
  { id: 'socks', chapter: 'laundry', name: 'Pairing socks', text: 'Lost socks. Eight hang on the line. They used to be four pairs.', note: "Found four pairs. Mr. Quist's is not one of them. We are still looking.", did: (s) => s.pairs.found >= 4 },
  { id: 'uniform', chapter: 'laundry', name: 'Uniform fitting', text: 'Workshop. We went by your voice, so please check the sleeves.', note: 'The sleeves are short. We have written it down.', ...fact('laundry_uniform') },
  { id: 'wash', chapter: 'laundry', name: 'Starting all eight', text: 'Wash hall. Every big washing machine has a START button. There are eight.', note: 'Started all eight. Left before they were finished.', did: (s) => s.pressed.size >= 8 },
  { id: 'cream', chapter: 'cold', name: 'Ice cream for adults', text: 'Bell room. The tune is on the board in the ice cream room. Contains rum.', note: "Played table nine's order without a mistake.", did: (s) => s.cream.t > 6 },
  { id: 'piano', chapter: 'cold', name: 'Defrosting the piano', text: 'Rail hall, in one of the blocks of ice. Weapons count as tools here.', note: 'The piano is free. It will need a day before it can play.', did: (s) => s.ice.list[0].hp <= 0 },
  { id: 'bowl', chapter: 'cold', name: 'Soup, kept warm', text: 'Bakery, in the oven. It has been ready for a while.', note: 'Looked at the soup. Did not eat it. We will warm it up again.', ...fact('cold_bowl') },
  { id: 'massage', chapter: 'baths', name: 'Massage, three o\'clock', text: 'Quiet room. Hold still under the rollers. With a full shield there is little for us to do.', note: 'A little tense around the engines. Better now.', did: once('massage') },
  { id: 'duck', chapter: 'baths', name: 'The duck', text: 'The Grand Bath. Please do not shoot the duck.', note: 'Shot the duck. We had asked nicely.', did: once('duck') },
  { id: 'locker', chapter: 'baths', name: 'Your locker', text: 'Changing rooms. We have sixty-three guests and sixty-four lockers.', note: 'Says she can swim. Left the water wings.', ...fact('baths_locker') },
  { id: 'calls', chapter: 'switchboard', name: 'An hour as operator', text: 'Telephone exchange, as soon as the Night Manager is off duty. Eight calls are waiting. Fly to the lamp that blinks.', note: 'Put eight calls through. We have offered her the night shift.', ...fact('operator') },
  { id: 'telex', chapter: 'switchboard', name: 'Reading the telex', text: 'Long Distance, at the end. There is a message for you. It was sent more than once.', note: 'Read all nineteen. They say the same.', ...fact('switchboard_telex') },
  { id: 'halo', chapter: 'switchboard', name: 'Chandelier, falling', text: 'Telephone exchange. Each one hangs on one chain. It goes on the bill.', note: 'One chandelier. See bill.', did: (s) => s.fall.some((f: any) => f.done) },
  { id: 'slides', chapter: 'black', name: 'Slide evening', text: 'Laboratory. Five pictures, unless the night watch comes first.', note: 'Saw all five. Did not fall asleep.', did: (s, w) => s.reel.i === 4 && w.lamp('slides').on },
  { id: 'vend', chapter: 'black', name: 'Vending machine', text: 'Canteen. Give it a push.', note: 'Got something out of it. The staff would like to know how.', did: once('vend') },
  { id: 'wheels', chapter: 'black', name: 'Exercise for four', text: 'Pump room. Four flywheels, all turning at the same time.', note: 'Had all four turning. There is light in the gallery again.', did: once('wheels') },
  { id: 'chess', chapter: 'haul', name: 'Chess with a porter', text: 'Staff room. Please play to the end. The porter has been waiting.', note: 'Lost. The porter was very polite about it.', did: (s) => s.chess.over },
  { id: 'grand', chapter: 'haul', name: 'Piano, by ear', text: 'Reception, lower level. A light bump is enough.', note: 'Played the piano with a ship. It was recognizably a piano.', did: (_, w) => (w.props.get('piano')?.nextUse ?? 0) > 0 },
  { id: 'hook', chapter: 'haul', name: 'Your coat hook', text: 'Staff room. Your name is on it.', note: 'Has found her hook. We take that as a yes.', ...fact('haul_peg') },
];
export const activitiesOf = (c: ChapterId) => ACTIVITIES.filter((a) => a.chapter === c);
/** What has just been tried for the first time. Needs no more than a look every now and then. */
export function attended(c: ChapterId, had: string[], w: World): Activity[] { return w.drone && c !== 'black' ? [] : activitiesOf(c).filter((a) => { try { return !had.includes(a.id) && a.did(w.script as any, w); } catch { return false; } }); }
