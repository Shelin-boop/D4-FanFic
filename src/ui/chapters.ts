import type { Chapter } from './save';
/** Names for the key board. `place` is what the brass tag says about the floor. */
export const ABOUT: Record<Chapter, { no: number; title: string; place: string }> = {
  arrivals: { no: 1, title: 'Arrivals', place: 'Lobby and solarium' },
  orchard: { no: 2, title: 'The Orchard', place: 'Hanging gardens' },
  laundry: { no: 3, title: 'The Laundry', place: 'Steam, belts and towels' },
  cold: { no: 4, title: 'Cold Stores', place: 'Kitchen supplies, minus 24 °C' },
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
