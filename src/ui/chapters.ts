import type { Chapter } from './save';
/** Names for the key board. `place` is what the brass tag says about the floor. */
export const ABOUT: Record<Chapter, { no: number; title: string; place: string }> = {
  arrivals: { no: 1, title: 'Arrivals', place: 'Lobby and beach' },
  orchard: { no: 2, title: 'The Orchard', place: 'Hanging gardens' },
  laundry: { no: 3, title: 'The Laundry', place: 'Steam, belts and towels' },
  cold: { no: 4, title: 'Cold Stores', place: 'Kitchen supplies, 40 below' },
  baths: { no: 5, title: 'The Baths', place: 'Pools and palm court' },
  switchboard: { no: 6, title: 'The Switchboard', place: 'Telephone exchange' },
  black: { no: 7, title: 'The Black Level', place: 'Not on the lift buttons' },
  haul: { no: 8, title: 'The Long Haul', place: 'The vault and the shaft' },
};
/** Colors of the speakers in subtitles, log and portraits. */
export const VOICES: Record<string, { name: string; color: string }> = {
  biscuit: { name: 'Biscuit', color: '#f0bd6d' }, concierge: { name: 'Concierge', color: '#ffa477' }, juno: { name: 'Juno', color: '#7ff3e2' },
  hollis: { name: 'Hollis', color: '#c5d9a4' }, night: { name: 'Night Manager', color: '#ffb04a' }, fink: { name: 'Walburga Fink', color: '#f2c9d4' },
};
export const voiceOf = (who: string) => VOICES[who] ?? { name: /^guest/.test(who) ? 'Guest' : who ? who[0].toUpperCase() + who.slice(1) : 'Radio', color: '#cfd8ff' };

/** What the house has to say while a floor is loading. Words in braces become the key the player has chosen. */
export const NOTICES: Record<Chapter, string> = {
  arrivals: 'Lost your way? Press {crumbs} and follow the crumbs. Please do not eat them.',
  orchard: 'Every bill comes with a workshop. Spare parts from broken machines pay for the work.',
  laundry: 'There is a camera in the pause menu. Postcards are free of charge.',
  cold: 'A flare blinds a machine for a moment. Press {flare}, then be somewhere else.',
  baths: 'Damaged machines leave to repair themselves. Guests are asked not to follow them.',
  switchboard: 'Every floor has its own stamps. The pause menu tells you how yours are doing.',
  black: 'There are no notices for this floor.',
  haul: 'Most things in this house can be towed. Press {tow}. Most of them should not be.',
};
/** For floors the player has finished before. */
export const KNOWN = [
  'Your best flight comes along as a second ship if you ask for it at check-in.',
  'No lights, more staff, faster staff. The house calls this adventure travel.',
  'Overtime is under Extras. The machines go on until you do not.',
  '{view} shows your ship from outside. So that is where the dents are.',
];
