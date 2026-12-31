// The headset version: the whole game once more in its own program, vr.js. The normal game never loads it.
import './storage';
import './fontspy';
import './tour';
import { game } from '../main';
import { Vr } from './vr';

const vr = new Vr(game); (window as any).VR = vr;
