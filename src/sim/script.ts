import type { V3 } from '../core/math';
import { sub } from '../core/math';
import type { Enemy } from './enemy';
import type { World } from './world';

/** Story, goals and hints of level 1. */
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
    this.once('k1', n === 1, () => { w.say('concierge', 'That porter had been employee of the month for eleven years.'); w.say('biscuit', 'Well, it was shooting at us.'); });
    this.once('kg', e.kind === 'gardener', () => w.say('biscuit', 'That was a gardener. Somebody else will have to do the hedges now.'));
    this.once('kh', e.kind === 'head', () => { w.say('concierge', 'If you wish to dismiss the Head Porter, there is a form for that.'); });
    this.once('k8', n === 8, () => w.say('concierge', 'I have added a damage deposit to your bill. It is the largest we have ever charged.'));
  }
  retreats(e: Enemy) { this.once('ret', true, () => this.w.say('biscuit', `That ${e.def.name.toLowerCase()} is running off to repair itself. If we let it go, it'll be back.`)); }

  step(dt: number) {
    const w = this.w, p = w.player.p, L = w.level, st = w.stats; this.t += dt; this.stageT += dt;
    const inRoom = (k: string, r = 1) => p.dist(L.rooms[k].c) < L.rooms[k].r * r;
    const cp = (k: string, c: boolean) => this.once('cp' + k, c, () => w.saveCheck());
    switch (this.stage) {
      case 0:
        this.setGoal('Fly into the atrium');
        this.once('a', this.t > 1, () => { w.say('juno', 'Tolliver Deep, this is the rescue tug Tern. We had a call about 63 missing guests.'); w.say('concierge', 'Welcome to Tolliver Deep. No guests are missing, they are all resting. Please mind the brass on your way in.'); w.say('biscuit', "Hi, I'm Biscuit, your onboard computer. I used to run the catering, so bear with me on the combat stuff."); });
        if (inRoom('atrium', 0.98) && w.zone === 1) { this.to(1); w.saveCheck(); w.spawnGroup('atrium'); w.say('concierge', 'Our porters will take your luggage now. Please do not resist.'); w.say('biscuit', 'They hide behind those trunks. Wait until the trunk swings aside, or break it with the Gauss gun.'); }
        break;
      case 1:
        this.setGoal('Deal with the hotel staff');
        this.once('w2', this.stageT > 6 && w.alive('atrium') <= 1, () => { w.spawnGroup('atrium2', true); w.say('concierge', 'I am sending more staff to assist you.'); w.say('biscuit', 'More of them, from the staff corridor. Watch your sides, the gardeners like to sneak around.'); });
        if (this.fired.has('w2') && w.alive('atrium', 'atrium2') === 0) { this.to(2); w.saveCheck(); w.door('chute').mode = 'auto'; w.door('chute').want = true; w.say('biscuit', "That's all of them. The passenger lift is broken, but the luggage chute is open and I think we fit."); w.say('concierge', 'The luggage chute is not for guests. Please wait until the lift has been repaired.'); }
        break;
      case 2:
        this.setGoal('Take the Luggage Express');
        this.once('ch', w.zone === 2, () => { this.chuteT0 = w.time; w.saveCheck(); w.say('biscuit', 'The rings make us faster. Try not to hit the machinery.'); });
        this.once('chh', st.bumps >= 4 && this.fired.has('ch'), () => w.say('biscuit', "Ow. I hope they're more careful with the suitcases."));
        if (w.zone === 3 && p.dist(L.rooms.solarium.c) < 23) {
          this.chuteTime = w.time - this.chuteT0; st.chute = this.chuteTime; this.to(3); w.saveCheck(); this.staffPass = true; w.spawnGroup('solarium');
          w.say('biscuit', `${this.chuteTime.toFixed(1)} seconds from top to bottom. ${this.chuteTime < 13 ? "I don't think any suitcase has ever been faster." : 'Not bad for the first time.'}`);
          w.say('concierge', 'You have reached the solarium. I am afraid all the loungers have been reserved with towels.');
        }
        break;
      case 3: {
        this.setGoal(w.alive('solarium', 'solarium2') ? 'Clear the solarium, then guide the light to the lens above the north door' : 'Guide the light to the lens above the north door');
        const calm = w.alive('solarium') === 0; if (calm) { this.puzzleT += dt; this.quiet += dt; }
        this.once('pz', calm, () => { w.say('biscuit', 'We have to get that light beam to the lens over the door. Only three of the mirrors turn: gold, aqua and coral.'); w.say('biscuit', "Shoot a mirror to turn it. I'd start with the gold one in the middle."); });
        this.once('pa', w.mirrors[0].turn === w.mirrors[0].solution && calm, () => w.say('biscuit', 'Good, now the beam hits the aqua mirror. Keep going.'));
        const need = w.mirrors.find((m) => m.turn !== m.solution), names = ['gold one in the middle', 'aqua one by the west wall', 'coral one by the east wall'];
        this.once('h1', this.puzzleT > 90 && this.quiet > 12, () => w.say('biscuit', 'Follow the beam down from the ceiling. The first colored mirror that sends it the wrong way is the one to shoot.'));
        this.once('h2', this.puzzleT > 180 && !!need, () => w.say('biscuit', `Try the ${names[need!.i]}. Keep shooting it until the beam hits ${need!.i === 2 ? 'the lens' : 'the next colored mirror'}.`));
        this.once('h3', this.puzzleT > 300 && !w.solved, () => { w.say('biscuit', "I found the maintenance menu for the mirrors, so I've turned them for you. Hope that's okay."); w.solvePuzzle(); });
        if (w.solved) { this.to(4); w.saveCheck(); w.say('biscuit', "The door's open, nice work."); w.say('concierge', 'Most of our guests only complain about the light in here.'); w.spawnGroup('solarium2', true); }
        break;
      }
      case 4:
        this.setGoal('Follow the dark duct to the baggage hall');
        this.once('d', w.zone === 5, () => { w.saveCheck(); w.spawnGroup('duct'); if (!w.player.lamp) w.say('biscuit', "It's dark in here. Press {lamp} for the lamp or {flare} for a flare."); w.say('concierge', 'I have turned the lights down. Some of our staff are waiting for you in there.'); });
        if (w.zone === 6 && p.z < -252) { this.to(5); this.wave = 1; w.saveCheck(); w.spawnGroup('hall'); w.say('juno', 'Look at all these suitcases. They all have name tags, 63 of them.'); w.say('concierge', 'Please do not touch the luggage.'); }
        break;
      case 5: {
        this.setGoal('Survive the baggage hall'); const left = w.alive('hall', 'hall2', 'boss');
        if (this.wave === 1 && left <= 1 && this.stageT > 5) { this.wave = 2; w.spawnGroup('hall2', true); w.say('biscuit', "Something's coming in on belts one and two, and it isn't luggage."); }
        else if (this.wave === 2 && left === 0) { this.wave = 3; w.saveCheck(); w.spawnGroup('boss', true); w.say('concierge', 'The Head Porter will see you now. Please have your luggage ticket ready.'); w.say('biscuit', "It's got three trunks spinning around it. Shoot through the gaps, or shoot the trunks off first."); }
        else if (this.wave === 3 && left === 0) { this.to(6); w.saveCheck(); w.say('juno', "That was the last one. There's a guest registry over by the lift, let's have a look."); }
        break;
      }
      case 6:
        this.setGoal('Read the guest registry by the lift');
        if (p.dist(L.registry) < 7) { this.to(7); w.saveCheck(); w.door('exit').mode = 'auto'; w.ev.push({ t: 'solved', p: L.registry }); w.say('juno', 'All 63 guests are in here, and every entry says the same thing. Moved to a deeper floor for their own safety.'); w.say('biscuit', 'Safety from what?'); w.say('concierge', 'From leaving too early. The express lift is ready for you now.'); }
        break;
      case 7:
        this.setGoal('Take the express lift down');
        if (sub(p, L.exit.c).len() < L.exit.r && !w.done) { w.done = true; st.end = w.time; w.ev.push({ t: 'complete' }); }
        break;
    }
    // small talk
    this.once('bell', st.bell > 0, () => w.say('concierge', 'Reception will be with you shortly. I am busy having you removed.'));
    this.once('bell3', st.bell > 4, () => w.say('concierge', 'Please stop ringing the bell.'));
    this.once('dead1', st.deaths > 0 && w.player.alive, () => w.say('biscuit', "They've sent us a new ship. The cooperative would like this one back in one piece."));
    this.once('dead4', st.deaths > 3 && w.player.alive, () => w.say('biscuit', 'If it gets too much, you can change the difficulty in the pause menu.'));
    this.once('low', w.player.alive && w.player.shield < 25, () => w.say('biscuit', "The shield's getting low. Look for the lifebuoys with the cross."));
    this.once('gauss', st.gauss > 40, () => w.say('biscuit', 'I like this gun. We never had anything like it in catering.'));
    cp('x', false);
  }
}
