import type { V3 } from '../core/math';
import { sub } from '../core/math';
import type { Enemy } from './enemy';
import type { World } from './world';

/** Story, goals and hints of level 1. Everything the player is told comes from here. */
export class Script {
  stage = 0; staffPass = false; goal = ''; chuteT0 = 0; chuteTime = 0;
  private fired = new Set<string>(); private t = 0; private stageT = 0; private puzzleT = 0; private quiet = 0; private wave = 0;
  constructor(private w: World) {}

  private once(k: string, c: boolean, f: () => void) { if (c && !this.fired.has(k)) { this.fired.add(k); f(); return true; } return false; }
  private setGoal(s: string) { if (this.goal !== s) { this.goal = s; this.w.ev.push({ t: 'goal', text: s }); } }
  private to(stage: number) { this.stage = stage; this.stageT = 0; }
  touched() { this.quiet = 0; }

  target(): V3 | null {
    const w = this.w, L = w.level, near = () => { let b: Enemy | null = null, bd = 1e9; for (const e of w.enemies) if (e.hp > 0) { const d = e.p.dist(w.player.p); if (d < bd) { bd = d; b = e; } } return b?.p ?? null; };
    switch (this.stage) {
      case 0: return L.rooms.atrium.c;
      case 1: return near() ?? L.rooms.atrium.c;
      case 2: return L.rooms.solarium.c;
      case 3: { const m = w.mirrors.find((x) => x.turn !== x.solution); return m ? m.c : L.puzzle.target; }
      case 4: return L.rooms.hall.c;
      case 5: return near() ?? L.registry;
      case 6: return L.registry;
      default: return L.exit.c;
    }
  }

  killed(e: Enemy) {
    const w = this.w, n = Object.values(w.stats.kills).reduce((a, b) => a + b, 0);
    this.once('k1', n === 1, () => { w.say('concierge', 'Oh dear. That porter was employee of the month. For eleven years.'); w.say('biscuit', 'It was also shooting at us. Small detail.'); });
    this.once('kg', e.kind === 'gardener', () => w.say('biscuit', 'Gardener down. The hedges will remember this.'));
    this.once('kh', e.kind === 'head', () => { w.say('concierge', 'You have dismissed the Head Porter. I will need that in writing.'); });
    this.once('k8', n === 8, () => w.say('concierge', 'A small damage deposit has been added to your bill. By small, I mean historic.'));
  }
  retreats(e: Enemy) { this.once('ret', true, () => this.w.say('biscuit', `That ${e.def.name.toLowerCase()} is running off to repair itself. Rude. Clever, but rude.`)); }

  step(dt: number) {
    const w = this.w, p = w.player.p, L = w.level, st = w.stats; this.t += dt; this.stageT += dt;
    const inRoom = (k: string, r = 1) => p.dist(L.rooms[k].c) < L.rooms[k].r * r;
    const cp = (k: string, c: boolean) => this.once('cp' + k, c, () => w.saveCheck());
    switch (this.stage) {
      case 0:
        this.setGoal('Fly into the atrium');
        this.once('a', this.t > 1, () => { w.say('juno', 'Tolliver Deep, this is rescue tug Tern. We got a call about 63 missing guests.'); w.say('concierge', 'Welcome! Nobody is missing. Everybody is... resting. Do come in, mind the brass.'); w.say('biscuit', 'Biscuit here, your onboard computer. Formerly catering. I have never seen a combat manual, but I have run a buffet.'); });
        if (inRoom('atrium', 0.98) && w.zone === 1) { this.to(1); w.saveCheck(); w.spawnGroup('atrium'); w.say('concierge', 'Our porters will now help you with your luggage. And your hull.'); w.say('biscuit', 'They hide behind their trunks. Shoot when the trunk swings open, or let the Gauss gun do the talking.'); }
        break;
      case 1:
        this.setGoal('Deal with the hotel staff');
        this.once('w2', this.stageT > 6 && w.alive('atrium') <= 1, () => { w.spawnGroup('atrium2', true); w.say('concierge', 'Sending more staff. We pride ourselves on service.'); w.say('biscuit', 'Company from the staff corridor. Gardeners like to come around the side.'); });
        if (this.fired.has('w2') && w.alive('atrium', 'atrium2') === 0) { this.to(2); w.saveCheck(); w.door('chute').mode = 'auto'; w.door('chute').want = true; w.say('biscuit', 'All quiet. The passenger lift is out, but the luggage chute is open. It says luggage only. I vote we are luggage.'); w.say('concierge', 'Please do not enter the luggage chute. It is very fast and I would have to be impressed.'); }
        break;
      case 2:
        this.setGoal('Take the Luggage Express');
        this.once('ch', w.zone === 2, () => { this.chuteT0 = w.time; w.saveCheck(); w.say('biscuit', 'Fly through the rings for speed. Do not fly through the machinery. That is the whole briefing.'); });
        this.once('chh', st.bumps >= 4 && this.fired.has('ch'), () => w.say('biscuit', 'Fragile, says the sticker on the box. We are not that box.'));
        if (w.zone === 3 && p.dist(L.rooms.solarium.c) < 23) {
          this.chuteTime = w.time - this.chuteT0; st.chute = this.chuteTime; this.to(3); w.saveCheck(); this.staffPass = true; w.spawnGroup('solarium');
          w.say('biscuit', `Express delivery in ${this.chuteTime.toFixed(1)} seconds. ${this.chuteTime < 13 ? 'The record was held by a hatbox. Was.' : 'A hatbox holds the record, but we have better manners.'}`);
          w.say('concierge', 'The solarium. The loungers are reserved. All of them. By towels.');
        }
        break;
      case 3: {
        this.setGoal(w.alive('solarium', 'solarium2') ? 'Clear the solarium, then guide the light to the lens above the north door' : 'Guide the light to the lens above the north door');
        const calm = w.alive('solarium') === 0; if (calm) { this.puzzleT += dt; this.quiet += dt; }
        this.once('pz', calm, () => { w.say('biscuit', 'That lens wants the light beam. Forget the pretty mirrors, only three can turn: gold, aqua and coral.'); w.say('biscuit', 'Shoot a mirror to turn it. Start with the gold one in the middle.'); });
        this.once('pa', w.mirrors[0].turn === w.mirrors[0].solution && calm, () => w.say('biscuit', 'Gold hits aqua. See, optics is just billiards with better lighting.'));
        const need = w.mirrors.find((m) => m.turn !== m.solution), names = ['gold one in the middle', 'aqua one by the west wall', 'coral one by the east wall'];
        this.once('h1', this.puzzleT > 90 && this.quiet > 12, () => w.say('biscuit', 'Hint: follow the beam from the ceiling. The first mirror it hits wrongly is the one to shoot.'));
        this.once('h2', this.puzzleT > 180 && !!need, () => w.say('biscuit', `Clearer hint: shoot the ${names[need!.i]} until the beam reaches the next colored mirror.`));
        this.once('h3', this.puzzleT > 300 && !w.solved, () => { w.say('biscuit', 'I have asked the mirrors nicely. They moved. No need to thank me, a medal is fine.'); w.solvePuzzle(); });
        if (w.solved) { this.to(4); w.saveCheck(); w.say('biscuit', 'Door open! You did that. I only talked.'); w.say('concierge', 'Remarkable. Most guests just complain about the light.'); w.spawnGroup('solarium2', true); }
        break;
      }
      case 4:
        this.setGoal('Follow the dark duct to the baggage hall');
        this.once('d', w.zone === 5, () => { w.saveCheck(); w.spawnGroup('duct'); if (!w.player.lamp) w.say('biscuit', 'Dark in here. L for the lamp, F for a flare. F also works as decoration.'); w.say('concierge', 'I turned the lights down for your comfort. And for the ambush.'); });
        if (w.zone === 6 && p.z < -252) { this.to(5); this.wave = 1; w.saveCheck(); w.spawnGroup('hall'); w.say('juno', 'Suitcases. Dozens of them. All packed, all labeled. Sixty-three names.'); w.say('concierge', 'Nobody touches the luggage!'); }
        break;
      case 5: {
        this.setGoal('Survive the baggage hall'); const left = w.alive('hall', 'hall2', 'boss');
        if (this.wave === 1 && left <= 1 && this.stageT > 5) { this.wave = 2; w.spawnGroup('hall2', true); w.say('biscuit', 'Belts one and two are running. That is not luggage.'); }
        else if (this.wave === 2 && left === 0) { this.wave = 3; w.saveCheck(); w.spawnGroup('boss', true); w.say('concierge', 'I am sending the Head Porter. Please have your ticket ready.'); w.say('biscuit', 'Three trunks, spinning. Hit it between them. Or remove them. I believe in you and also in the Gauss gun.'); }
        else if (this.wave === 3 && left === 0) { this.to(6); w.saveCheck(); w.say('juno', 'Clear. There is a guest registry by the lift. Let us have a look.'); }
        break;
      }
      case 6:
        this.setGoal('Read the guest registry by the lift');
        if (p.dist(L.registry) < 7) { this.to(7); w.saveCheck(); w.door('exit').mode = 'auto'; w.ev.push({ t: 'solved', p: L.registry }); w.say('juno', 'Sixty-three guests. All marked the same: moved to a deeper floor, for their own safety.'); w.say('biscuit', 'Safety from what?'); w.say('concierge', 'From checking out too early. The express lift is ready. Do hold on to your crumbs.'); }
        break;
      case 7:
        this.setGoal('Take the express lift down');
        if (sub(p, L.exit.c).len() < L.exit.r && !w.done) { w.done = true; st.end = w.time; w.ev.push({ t: 'complete' }); }
        break;
    }
    // small talk
    this.once('bell', st.bell > 0, () => w.say('concierge', 'Yes? You rang? I am rather busy having you removed.'));
    this.once('bell3', st.bell > 4, () => w.say('concierge', 'Stop ringing the bell.'));
    this.once('dead1', st.deaths > 0 && w.player.alive, () => w.say('biscuit', 'New ship, same us. The cooperative keeps a list. We are now on it.'));
    this.once('dead4', st.deaths > 3 && w.player.alive, () => w.say('biscuit', 'You can lower the difficulty in the pause menu. I will not tell anyone. I will tell everyone.'));
    this.once('low', w.player.alive && w.player.shield < 25, () => w.say('biscuit', 'Shield is thin. Thinner than hotel soup. Look for the white and orange boxes.'));
    this.once('gauss', st.gauss > 40, () => w.say('biscuit', 'I do like that Gauss gun. It has the confidence of a dinner gong.'));
    cp('x', false);
  }
}
