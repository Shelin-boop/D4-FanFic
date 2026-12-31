# Sounds

The game plays the files in `assets/sounds` (Ogg Opus, 48 kHz stereo). `name.0.ogg`, `name.1.ogg` and so on are different takes of one sound and are played in turn. The volume is part of the file. Anything starting with `loop_` or `mus_` runs in a loop from 0.1 s until 0.3 s before the end, the bits outside are only there for the encoder. `npm run build` packs everything into `dist/index.html`.

`src/audio/audio.ts` decides when and how a sound is played. The frame rate test and the Christmas flight use the first version, calculated by `src/audio/synth.ts` and `src/audio/arcade.ts`.

None of the sounds come from a Descent game.

## Effects

Cut, pitched and layered from recordings on [Freesound](https://freesound.org). Their authors have released them under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), which allows any use without a credit. Here is one anyway. The licenses are the ones listed in the [freesound-laion-640k](https://huggingface.co/datasets/benjamin-paine/freesound-laion-640k) dataset, read on 2026-12-31.

| Recording | Author | Used for |
| --- | --- | --- |
| [Crate Break 1](https://freesound.org/people/kevinkace/sounds/66777/) | kevinkace | crate or suitcase breaks |
| [Power Down](https://freesound.org/people/noirenex/sounds/159399/) | noirenex | own ship explodes |
| [Ice Crack 2](https://freesound.org/people/ecfike/sounds/177212/) | ecfike | ice cracks |
| [Ice Crack 7](https://freesound.org/people/ecfike/sounds/177215/) | ecfike | ice cracks |
| [Blaster 01](https://freesound.org/people/NHumphrey/sounds/204433/) | NHumphrey | shot of a Gardener |
| [Blaster 03](https://freesound.org/people/NHumphrey/sounds/204455/) | NHumphrey | shot of a Porter or the Head Porter |
| [Explosion003](https://freesound.org/people/klangfabrik/sounds/211666/) | klangfabrik | machine or missile explodes, Head Porter explodes |
| [Wine Glass Hit G5](https://freesound.org/people/spectral9/sounds/255653/) | spectral9 | mirror turns |
| [Wine Glass Hit G#4](https://freesound.org/people/spectral9/sounds/255661/) | spectral9 | mirror turns |
| [Big stereo metal hit](https://freesound.org/people/LPA134/sounds/329515/) | LPA134 | own ship is hit |
| [Metal Impact 1](https://freesound.org/people/Yoyodaman234/sounds/334680/) | Yoyodaman234 | own ship is hit |
| [Energy Blast](https://freesound.org/people/Kinoton/sounds/369516/) | Kinoton | Cutter, shot of a Porter or the Head Porter |
| [Bass Power Down](https://freesound.org/people/Kinoton/sounds/369520/) | Kinoton | own ship explodes |
| [Room Tone, Soft Ventilation](https://freesound.org/people/Kinoton/sounds/393574/) | Kinoton | air vents |
| [Small Mechanism Switch Stretch Servo Neumann RSM 191 Gadi Raz](https://freesound.org/people/gadiraz/sounds/393905/) | gadiraz | exploding parcel of the Head Porter, mirror turns |
| [Reception Bell](https://freesound.org/people/FlashTrauma/sounds/398281/) | FlashTrauma | reception bell |
| [Energy impact 2](https://freesound.org/people/ihitokage/sounds/413218/) | ihitokage | own ship is hit, ammunition, shield and energy |
| [MetalGrowlEQuarter](https://freesound.org/people/milesperhour425/sounds/424345/) | milesperhour425 | voice of the Head Porter |
| [Sweden - Frozen Lake Ambience](https://freesound.org/people/EpicWizard/sounds/425489/) | EpicWizard | ice in the distance |
| [G10-07-Constant Jet Noise - Interior](https://freesound.org/people/craigsmith/sounds/437922/) | craigsmith | engine under load |
| [Spaceship Blaster](https://freesound.org/people/SeanSecret/sounds/440663/) | SeanSecret | Cutter |
| [Rocket 02](https://freesound.org/people/MATRIXXX_/sounds/441500/) | MATRIXXX\_ | Hound missile, boost |
| [Robot moves his arm](https://freesound.org/people/Audionauten/sounds/448375/) | Audionauten | voice of a Gardener, machine moves |
| [flare fire into sky with tail](https://freesound.org/people/kyles/sounds/450833/) | kyles | flare |
| [Gun Pickup](https://freesound.org/people/pcmac/sounds/464529/) | pcmac | ammunition |
| [Match Strike, 2x](https://freesound.org/people/Kinoton/sounds/468076/) | Kinoton | flare |
| [Impact: Metal Plate](https://freesound.org/people/Sheyvan/sounds/476121/) | Sheyvan | hit on a machine |
| [Electric Shot](https://freesound.org/people/MATRIXXX_/sounds/476469/) | MATRIXXX\_ | Gauss gun (shot) |
| [Metallic groan long](https://freesound.org/people/Crinkem/sounds/481787/) | Crinkem | voice of the Head Porter |
| [Metalic groan](https://freesound.org/people/Crinkem/sounds/481788/) | Crinkem | voice of a Porter |
| [Centerfire Rifle Gun Shot 02](https://freesound.org/people/MATRIXXX_/sounds/483536/) | MATRIXXX\_ | machine or missile explodes, Head Porter explodes |
| [Charge up](https://freesound.org/people/SamsterBirdies/sounds/483883/) | SamsterBirdies | machine is about to shoot |
| [MetalImpactAgainstRock03](https://freesound.org/people/falcospizaetus/sounds/489920/) | falcospizaetus | hit on a wall |
| [MetalImpactAgainstRock06](https://freesound.org/people/falcospizaetus/sounds/489923/) | falcospizaetus | hit on a wall |
| [Spaceship Idle / Machine / Background / UFO](https://freesound.org/people/Beetlemuse/sounds/505414/) | Beetlemuse | engine |
| [Robot / Mech movement](https://freesound.org/people/Breviceps/sounds/505670/) | Breviceps | voice of a Porter, machine moves |
| [Deep Whoosh #4](https://freesound.org/people/Kinoton/sounds/516893/) | Kinoton | boost ring in the chute, boost |
| [Glitchy Robot Scream - 19](https://freesound.org/people/Creat142100/sounds/518768/) | Creat142100 | voice of a Porter, voice of a Gardener |
| [Steam trap short burst](https://freesound.org/people/Engineer_815/sounds/520071/) | Engineer\_815 | Hound missile |
| [Radio Buzz / Squelch 1](https://freesound.org/people/magnuswaker/sounds/522164/) | magnuswaker | radio off |
| [Bullet - Concrete Hit (1)](https://freesound.org/people/FilmmakersManual/sounds/522400/) | FilmmakersManual | hit on a wall |
| [Bullet - Concrete Hit (3)](https://freesound.org/people/FilmmakersManual/sounds/522402/) | FilmmakersManual | Gauss gun (impact), hit on a wall |
| [Shotgun - Cocking (1)](https://freesound.org/people/FilmmakersManual/sounds/522485/) | FilmmakersManual | changing guns |
| [Semi Auto Pistol - Pistol Slide Cocking (1)](https://freesound.org/people/FilmmakersManual/sounds/522488/) | FilmmakersManual | changing guns |
| [Bullet - Metal Hit (3)](https://freesound.org/people/FilmmakersManual/sounds/522507/) | FilmmakersManual | Gauss gun (shot), hit on a machine |
| [Bullet - Metal Hit (4)](https://freesound.org/people/FilmmakersManual/sounds/522508/) | FilmmakersManual | Gauss gun (shot), hit on a machine |
| [Bullet - Metal Hit (4)](https://freesound.org/people/FilmmakersManual/sounds/522509/) | FilmmakersManual | Gauss gun (shot), Gauss gun (impact), hit on a machine |
| [Bullet - Metal Hit (1)](https://freesound.org/people/FilmmakersManual/sounds/522510/) | FilmmakersManual | Gauss gun (shot), Gauss gun (impact), hit on a machine |
| [Light Machine Gun (M249) - Single Shot (1)](https://freesound.org/people/FilmmakersManual/sounds/522529/) | FilmmakersManual | Gauss gun (shot) |
| [Bullet - Ricochet (1)](https://freesound.org/people/FilmmakersManual/sounds/522551/) | FilmmakersManual | ricochet |
| [Bullet - Ricochet (2)](https://freesound.org/people/FilmmakersManual/sounds/522553/) | FilmmakersManual | ricochet |
| [Bomb Explosion](https://freesound.org/people/MATRIXXX_/sounds/523365/) | MATRIXXX\_ | Head Porter explodes |
| [Powerup 08](https://freesound.org/people/MATRIXXX_/sounds/523648/) | MATRIXXX\_ | shield and energy, back at the checkpoint |
| [Powerup 07](https://freesound.org/people/MATRIXXX_/sounds/523649/) | MATRIXXX\_ | shield and energy |
| [Item](https://freesound.org/people/MATRIXXX_/sounds/523755/) | MATRIXXX\_ | ammunition |
| [Radio Sign Off / Squelch](https://freesound.org/people/JovianSounds/sounds/524205/) | JovianSounds | radio on |
| [PlasticImpactA2](https://freesound.org/people/jomse/sounds/525093/) | jomse | hit on a suitcase |
| [PlasticImpactA8](https://freesound.org/people/jomse/sounds/525095/) | jomse | hit on a suitcase |
| [PlasticImpactB2](https://freesound.org/people/jomse/sounds/525102/) | jomse | hit on a suitcase |
| [Servo Glitch 4](https://freesound.org/people/Brett_Lavallee/sounds/527231/) | Brett\_Lavallee | machine moves |
| [Servo Glitch 2](https://freesound.org/people/Brett_Lavallee/sounds/527233/) | Brett\_Lavallee | voice of a Gardener |
| [Weapon Revolver Hammer Mono](https://freesound.org/people/Nox_Sound/sounds/540065/) | Nox\_Sound | out of ammunition |
| [Rocket Blast](https://freesound.org/people/magnuswaker/sounds/540091/) | magnuswaker | exploding parcel of the Head Porter |
| [Hydraulic Door 1](https://freesound.org/people/Sheyvan/sounds/540240/) | Sheyvan | door |
| [GASP Explosion 2](https://freesound.org/people/Rob_Marion/sounds/542025/) | Rob\_Marion | machine or missile explodes |
| [Futuristic gun shot](https://freesound.org/people/Daniel-ms/sounds/546625/) | Daniel-ms | shot of a Porter or the Head Porter, shot of a Gardener |
| [Charge Up](https://freesound.org/people/magnuswaker/sounds/555060/) | magnuswaker | machine is about to shoot |
| [Mech Power-up](https://freesound.org/people/Breviceps/sounds/557593/) | Breviceps | back at the checkpoint |
| [Deep Whoosh #5](https://freesound.org/people/Kinoton/sounds/558827/) | Kinoton | boost ring in the chute |
| [Room Tone, Corridor, Howling Wind](https://freesound.org/people/Kinoton/sounds/558840/) | Kinoton | wind |
| [UI Hover](https://freesound.org/people/unfa/sounds/565131/) | unfa | menu click |
| [Small Explosion](https://freesound.org/people/JakeGwizdak/sounds/565481/) | JakeGwizdak | Hound missile, crate or suitcase breaks |
| [Metal Impact Container 1 5](https://freesound.org/people/Sheyvan/sounds/569413/) | Sheyvan | hit on a machine |
| [Metal Container Impact Wood Deep 1](https://freesound.org/people/Sheyvan/sounds/569464/) | Sheyvan | touching a wall |
| [Metal Container Impact Wood Deep 5](https://freesound.org/people/Sheyvan/sounds/569468/) | Sheyvan | hit on a suitcase |
| [Stone Impact Rubble Debris 1](https://freesound.org/people/Sheyvan/sounds/569497/) | Sheyvan | Gauss gun (impact) |
| [Wood Break Planks Multiple 6](https://freesound.org/people/Sheyvan/sounds/569691/) | Sheyvan | crate or suitcase breaks |
| [Wood Break Planks Multiple 8](https://freesound.org/people/Sheyvan/sounds/569693/) | Sheyvan | crate or suitcase breaks |
| [Metal Door Slam Heavy Reverb 1](https://freesound.org/people/Sheyvan/sounds/570004/) | Sheyvan | touching a wall |
| [Sci-Fi Door Closing](https://freesound.org/people/snappeastudios/sounds/570761/) | snappeastudios | door |
| [UI sci fi sound](https://freesound.org/people/andy12w12w/sounds/572903/) | andy12w12w | new task |
| [Hydraulic Door SciFi withDecompression Torp Arved](https://freesound.org/people/AudioTorpedo/sounds/581369/) | AudioTorpedo | door |
| [UI Confirm](https://freesound.org/people/unfa/sounds/584184/) | unfa | menu click |
| [Weapons Plasma Shot 01](https://freesound.org/people/unfa/sounds/584193/) | unfa | Cutter, hit on a wall, shot of a Gardener |
| [Weapons Plasma Shot 02](https://freesound.org/people/unfa/sounds/584194/) | unfa | Cutter |
| [Weapons Plasma Shot 04](https://freesound.org/people/unfa/sounds/584196/) | unfa | Cutter |
| [Scrap metal dropping / crashing](https://freesound.org/people/SamsterBirdies/sounds/587443/) | SamsterBirdies | machine or missile explodes, Head Porter explodes, own ship explodes |
| [Explosion large](https://freesound.org/people/SamsterBirdies/sounds/587886/) | SamsterBirdies | Gauss gun (impact), machine or missile explodes, own ship explodes |
| [Huge explosion](https://freesound.org/people/SamsterBirdies/sounds/591998/) | SamsterBirdies | Head Porter explodes |
| [Cannon explosion sound 2](https://freesound.org/people/SamsterBirdies/sounds/621001/) | SamsterBirdies | Gauss gun (impact), machine or missile explodes |
| [Cannon explosion sound 4](https://freesound.org/people/SamsterBirdies/sounds/621003/) | SamsterBirdies | Gauss gun (impact) |

## Music

`mus_calm`, `mus_fight` and `mus_dark` are three arrangements of the same 16 bars and run side by side, the game fades between them. `solved` and `complete` are the two short jingles. All were written for this game and played with the FluidR3 GM sound font. Two drum sounds in `mus_fight` are CC0 recordings: [bass drum](https://freesound.org/people/Zajo/sounds/4832/) by Zajo and [snare drum](https://freesound.org/people/menegass/sounds/100058/) by menegass.

FluidR3 GM is under the MIT license:

```
Copyright (c) 2000-2002, 2008 Frank Wen
Copyright (c) 2008 Toby Smithe

Permission is hereby granted, free of charge, to any person
obtaining a copy of this software and associated documentation
files (the "Software"), to deal in the Software without
restriction, including without limitation the rights to use,
copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.
```
