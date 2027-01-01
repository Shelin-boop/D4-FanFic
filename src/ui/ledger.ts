/** The most expensive guests in the history of the house. The player climbs this list with the sum of all bills. No imports: the tests run this file in Node. */
export interface Entry { name: string; why: string; bill: number }
export const LEDGER: Entry[] = [
  { name: 'The Ormsby wedding', why: 'Two bands, one chandelier.', bill: 412600 },
  { name: 'The Society of Amateur Locksmiths', why: 'Every door on three floors. They were very proud.', bill: 268300 },
  { name: 'Professor Lionel Quill', why: 'Wanted to know whether the windows would hold. They did. His boat did not.', bill: 181450 },
  { name: 'Madame Oriane Delacourt', why: 'Brought her own piano. Left with ours.', bill: 124000 },
  { name: 'The Pellegrini twins, aged six', why: 'Found the fire extinguishers.', bill: 88720 },
  { name: 'Captain Ambrose Tull', why: 'Moored in the fountain.', bill: 61300 },
  { name: 'Mr. and Mrs. Vandersloot', why: 'Honeymoon. Nobody asked.', bill: 39950 },
  { name: 'An inspector from the brewery', why: 'Came to count the bottles. Lost count.', bill: 21800 },
  { name: 'Cornelius Babb', why: 'Practiced golf in the corridor. Handicap 31.', bill: 11240 },
  { name: 'A choir of forty', why: 'All the glasses. It was the high C.', bill: 4700 },
  { name: 'Edwin Plume', why: 'Dropped a lamp. Still writes to apologize, every Christmas.', bill: 85 },
];
/** 1 is the most expensive one of all. 0 for somebody who has not paid for anything yet. */
export const placeOf = (bill: number) => (bill > 0 ? LEDGER.filter((e) => e.bill > bill).length + 1 : 0);
export const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
/** How the bill ends when this stay has moved the guest up the list. */
export const climbed = (was: number, now: number): string | null => (now && (!was || now < was) ? (now === 1 ? 'You are now the most expensive guest this house has ever had.' : `You are now the ${nth(now)} most expensive guest this house has ever had.`) : null);
