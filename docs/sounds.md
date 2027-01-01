# Sounds, music and voices

| Folder | Content |
| --- | --- |
| `assets/sounds/sfx` | effects, engine, rooms, recorded echoes |
| `assets/sounds/music-<mood>` | finished pieces of music |
| `assets/voice/<chapter>` | spoken lines, one file per line id |

Everything is Ogg Opus at 48 kHz. `name.0.ogg`, `name.1.ogg` and so on are different takes of one sound and are played in random order. The volume is part of the file. Every folder has a list of its files under its own name (`sfx.json`). Anything starting with `loop_`, `air_` or `hum_` runs in a loop from 0.1 s until 0.3 s before the end, the bits outside are only there for the encoder.

`src/audio/audio.ts` decides when and how a sound is played, `rooms.ts` what a room sounds like, `music.ts` and `voices.ts` play music and speech. The frame rate test and the Christmas flight use the first version, calculated by `synth.ts` and `arcade.ts`.

None of the sounds come from a Descent game.

## Effects and rooms

Cut, pitched and layered from recordings on [Freesound](https://freesound.org). Their authors have released them under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), which allows any use without a credit. Here is one anyway. The license was read on the page of each recording on 2026-12-31. The files are the previews that Freesound offers without a login.

| Recording | Author | Used for |
| --- | --- | --- |
| [airport terminal baggage carousel.flac](https://freesound.org/s/32687/) | cognito perceptu | room: belt |
| [clinking glasses together.wav](https://freesound.org/s/32905/) | ToddBradley | magnum_get |
| [cave018.aiff](https://freesound.org/s/60540/) | kreutzkamp | room: station |
| [Crate Break 1.wav](https://freesound.org/s/66777/) | kevinkace | leather breaks, steady noise: oven, crate breaks, warn_dark |
| [backpack.wav](https://freesound.org/s/95560/) | j1987 | fabric breaks, leather breaks, leather is bumped, tub is used |
| [Chairs Break, Crash, pieces move.wav](https://freesound.org/s/115919/) | issalcake | piano breaks, wood breaks |
| [fotballPlast.wav](https://freesound.org/s/117111/) | blindmanonacid | ball is bumped |
| [wind_howl2_stereo.wav](https://freesound.org/s/117611/) | swiftoid | room: shaft |
| [Bottle Smash.aif](https://freesound.org/s/118198/) | MegaPenguin13 | glass breaks |
| [piano_chord_hit_2a.wav](https://freesound.org/s/127163/) | Daphne_in_Wonderland | piano is bumped |
| [Dainty Break.aif](https://freesound.org/s/128256/) | rebeat | porcelain breaks |
| [Drop Plate.aif](https://freesound.org/s/128266/) | rebeat | porcelain breaks |
| [Scrap and Fall.aif](https://freesound.org/s/128269/) | rebeat | porcelain breaks |
| [plastic bucket drop.wav](https://freesound.org/s/128618/) | N.A.N.I. | plastic breaks, hit on a suitcase |
| [Kill Switch (Large Breaker Switch) .WAV](https://freesound.org/s/131599/) | EchoCinematics | toss |
| [Explosion and Rubble/Debris](https://freesound.org/s/132929/) | deleted_user_1887925 | steady noise: oven |
| [water dripping 1](https://freesound.org/s/139748/) | hybu | dripping water, toss |
| [Fluorescent lamp start 4.wav](https://freesound.org/s/145114/) | gilligan_itm | lights_on, ship: kite, toss |
| [Fluorescent lamp start 2.wav](https://freesound.org/s/145116/) | gilligan_itm | ship: kite, toss |
| [piano_string_hit_long_1](https://freesound.org/s/148744/) | Daphne_in_Wonderland | piano breaks, steady noise: oven, ship: kite, magnum_get, toss |
| [piano_string_hit_medium_5](https://freesound.org/s/148766/) | Daphne_in_Wonderland | magnum_get, toss |
| [AMB_Ext_Sprinklers_001.wav](https://freesound.org/s/149239/) | conleec | fruit is bumped |
| [Plastic Hit 2.wav](https://freesound.org/s/151466/) | bellick | plastic is bumped, tub is used |
| [Slow Bubbles](https://freesound.org/s/151734/) | Eakoontz | steady noise: oven, ship: kite, magnum_get, toss |
| [SeaShell_04.wav](https://freesound.org/s/152778/) | agoniasboy | shell is bumped |
| [Lightbulb Shattering_1-2.aif](https://freesound.org/s/154468/) | lucaslara | lamp breaks |
| [SWITCH_ON_1-2.aif](https://freesound.org/s/154731/) | mistorcaveman | energy pickup |
| [Air Raid Siren](https://freesound.org/s/157463/) | cocaine | warn_volley |
| [Water 02](https://freesound.org/s/161495/) | unfa | hit_buoy, water is bumped, tub is used |
| [Insides of a Fridge 1](https://freesound.org/s/162322/) | unfa | steady noise: fridge, steady noise: oven |
| [Crash_porcelain](https://freesound.org/s/164857/) | noelpty | porcelain breaks, shell breaks |
| [Water_dripping_echoing.wav](https://freesound.org/s/166326/) | deleted_user_2104797 | dripping water, ship: kite, toss |
| [Piano C Minor Major haunting chord](https://freesound.org/s/168863/) | EKVelika | piano is used |
| [kijjaz - Swimming Pool Pump 01](https://freesound.org/s/172598/) | kijjaz | ship: kite |
| [Steam](https://freesound.org/s/174628/) | altfuture | steam, ship: jets, ship: kite, toss |
| [Ice Crack 2.wav](https://freesound.org/s/177212/) | ecfike | steady noise: oven, ice cracks, ship: kite |
| [Ice Crack 7.wav](https://freesound.org/s/177215/) | ecfike | ice cracks, ship: kite |
| [CrashingMetalAndGlass.wav](https://freesound.org/s/177959/) | Sclolex | ship: kite |
| [Coin Spill](https://freesound.org/s/184372/) | clairinski | coins breaks, steady noise: fridge |
| [submarine.mp3](https://freesound.org/s/185589/) | Squeeb | warn_volley |
| [Heavy metal light switch, flipping.wav](https://freesound.org/s/188194/) | SpliceSound | steady noise: oven, magnum_get, switch is used |
| [Basement Water Pump.flac](https://freesound.org/s/189314/) | qubodup | steady noise: oven |
| [Vending machine.wav](https://freesound.org/s/191457/) | Simply_Marta | vending is used |
| [coffee maker from hell.WAV](https://freesound.org/s/197740/) | parabolix | warn_volley |
| [ANI - Cocktail Glass - Hard 1a](https://freesound.org/s/198385/) | ani_music | magnum_get |
| [Tractor Beam / Power Generator Loop](https://freesound.org/s/200463/) | wubitog | lift, toss |
| [AMBLM wind interior howling soft.wav](https://freesound.org/s/202518/) | LudwigMueller | ship: kite, toss |
| [AMBLM wind interior howling stronger.wav](https://freesound.org/s/202519/) | LudwigMueller | room: wind, manager |
| [Big diesel engone 2.wav](https://freesound.org/s/202719/) | vumseplutten1709 | ship: kite, toss |
| [Blaster 03.wav](https://freesound.org/s/204455/) | NHumphrey | Porter shot |
| [Rusty Metal Creaking](https://freesound.org/s/207993/) | unfa | steady noise: fridge, fruit is bumped, ship: kite |
| [20131202_clattering chain_ZoomH2nXY.wav](https://freesound.org/s/209754/) | FolkaHarrie | hook_on, ship: kite, swing is used |
| [Explosion003.wav](https://freesound.org/s/211666/) | klangfabrik | explosion |
| [ceramicCups7.wav](https://freesound.org/s/214193/) | kikuchiyo | glass is bumped, lamp is bumped, porcelain is bumped, toss |
| [Walk-In Freezer Compresser Rattle Buzz.wav](https://freesound.org/s/217180/) | lolamadeus | room: freezer, steady noise: compressor |
| [Referee whistle blow, gymnasium.wav](https://freesound.org/s/218318/) | SpliceSound | steady noise: oven |
| [Glass Break](https://freesound.org/s/221528/) | unfa | glass breaks, vending breaks |
| [glass break](https://freesound.org/s/232176/) | nick121087 | crystal breaks, glass breaks, steady noise: oven, unward |
| [Wind Tunnel](https://freesound.org/s/234537/) | Electroviolence | ship: rush |
| [Long Metal Creak](https://freesound.org/s/238289/) | LoafDV | steady noise: oven, ship: kite, toss |
| [Fan_Ventilation_Stereo 5.wav](https://freesound.org/s/241681/) | addiofbaddi | room: vent, steady noise: fan |
| [Hull breach.ogg](https://freesound.org/s/244112/) | jobro | steady noise: oven |
| [Wine Glass Hit G5](https://freesound.org/s/255653/) | spectral9 | mirror turns, relays |
| [Wine Glass Hit G#4](https://freesound.org/s/255661/) | spectral9 | crystal breaks, steady noise: oven, ship: kite, magnum_get, mirror turns, relays, puzzle solved, unward |
| [Cannonball off dock, splashing, swimming.wav](https://freesound.org/s/260131/) | SpliceSound | steady noise: oven |
| [ambience winter fountain birds .wav](https://freesound.org/s/263485/) | lwdickens | ship: kite |
| [small crowd cheering](https://freesound.org/s/264377/) | HowardV | steady noise: oven |
| [StaticRings.wav](https://freesound.org/s/266676/) | nkear003 | magnum_get |
| [industrial laundry.wav](https://freesound.org/s/269042/) | schafferdavid | ship: kite |
| [VendingMachine,Purchase,Sounds.wav](https://freesound.org/s/269625/) | jaimage | vending is used |
| [Glass Clinks.wav](https://freesound.org/s/272478/) | bolcol | steady noise: oven |
| [rotary phone ring long.wav](https://freesound.org/s/274288/) | AberNStein | ship: kite |
| [breaking_glass_mirror_Audio_Technica_MB2K.wav](https://freesound.org/s/276939/) | gladkiy | crystal breaks |
| [Basketball 4](https://freesound.org/s/319761/) | zmobie | fruit is bumped |
| [Twig Snap 06.wav](https://freesound.org/s/322415/) | Glitchedtones | plant breaks |
| [Big stereo metal hit](https://freesound.org/s/329515/) | LPA134 | own ship is hit, ship: kite |
| [FXLM drone quadrocopter launch close T01 xy.wav](https://freesound.org/s/329527/) | LudwigMueller | steady noise: gardener, steady noise: head, steady noise: porter, ship: darter, warn_bellhop |
| [FXLM drone quadrocopter landing close xy.wav](https://freesound.org/s/329529/) | LudwigMueller | ship: kite |
| [Cloth Flapping On A Clothesline Thickly](https://freesound.org/s/330638/) | leonelmail | keeper, keeper_blow, ship: kite, toss |
| [Cloth Flapping On A Clothesline Gently](https://freesound.org/s/330639/) | leonelmail | ship: kite, toss, warn_volley |
| [Metal Impact 1](https://freesound.org/s/334680/) | Yoyodaman234 | own ship explodes, own ship is hit, ship: kite |
| [metal-gate-slam](https://freesound.org/s/335976/) | newagesoup | steady noise: oven, ship: kite, vanish |
| [Doerener Tunnel 01.wav by BeatsBasteln](https://freesound.org/s/345345/) | prodepha | echo in other sounds, recorded echo: tube |
| [Winding Toy 2.wav](https://freesound.org/s/346185/) | VSokorelos | warn_circle |
| [curtain.wav](https://freesound.org/s/347237/) | BraveFrog | snatch, warn_volley |
| [Switch Light 07.wav](https://freesound.org/s/348223/) | tbrook | ship: kite, menu click |
| [Water Flowing Through Close Rapids 6](https://freesound.org/s/349067/) | Yoyodaman234 | steady noise: oven |
| [Tilt Train Door Open 3A](https://freesound.org/s/349139/) | Yoyodaman234 | door, ship: kite, toss |
| [070916 Machine room server rack fans 1.wav](https://freesound.org/s/349684/) | thaighaudio | toss |
| [Mixed Whip Crack 1.wav](https://freesound.org/s/351267/) | peterbullmusic | hook_off, steady noise: oven, ship: kite |
| [Various Metal Impacts](https://freesound.org/s/361081/) | Metrolynn | metal breaks, distant clank, wreckage falling, Gauss gun impact, hit_key, hook_off, hook_on, steady noise: oven, horn is bumped, metal is bumped, ship: kite, magnum_get, hit on a machine |
| [Pillow Fight.MP3](https://freesound.org/s/367757/) | FunWithSound | fabric breaks, keeper_burst, fabric is bumped |
| [Energy Blast](https://freesound.org/s/369516/) | Kinoton | Porter shot, Cutter shot |
| [Bass Power Down](https://freesound.org/s/369520/) | Kinoton | own ship explodes, toss |
| [Vinyl Record Crackle Loop](https://freesound.org/s/371583/) | OwlStorm | ship: kite, magnum_get |
| [F Horn - sustain - A3 (MOHorn_sus_A2_v3_1.wav) by sgossner](https://freesound.org/s/373261/) | Samulis | horn is used |
| [Huge Waterfall](https://freesound.org/s/383732/) | deleted_user_7146007 | room: flood, room: shaft, steady noise: oven, ship: kite |
| [Piano slamming; close.wav](https://freesound.org/s/389670/) | TylerAM | piano is bumped |
| [METAL SFX &amp; FOLEY, long metal scrapes (empty metal canister).wav](https://freesound.org/s/392074/) | Alexbuk | ship: kite |
| [Room Tone, Soft Ventilation](https://freesound.org/s/393574/) | Kinoton | toss |
| [Electric Arc Sparks](https://freesound.org/s/393822/) | Wakerone | arc |
| [Small Mechanism Switch Stretch Servo Neumann RSM 191 Gadi Raz.wav](https://freesound.org/s/393905/) | gadiraz | caught, cork, Gardener calls, steady noise: oven, ship: kite, magnum_get, mirror turns, Head Porter shot, parts, machine moves, warn_volley |
| [Electric Sparks.wav](https://freesound.org/s/396470/) | kev_durr | lamp breaks, vending breaks, own ship explodes, energy pickup, steady noise: fridge, own ship is hit, shotdown, sparkle, toss, machine warns before a heavy shot, warn_volley |
| [Reception Bell](https://freesound.org/s/398281/) | FlashTrauma | reception bell, bellhop, finder, steady noise: oven, magnum_get, tag, toss, warn_bellhop |
| [170722_MediumFerry_BelowDeck_F.wav](https://freesound.org/s/398850/) | blaukreuz | ship: drayhorse, ship: engine, ship: thrust, new ship |
| [Fountain - Stereo Ambience](https://freesound.org/s/399027/) | MiLeuthner | room: garden, steady noise: fountain |
| [Bush weed grass cut rip tear](https://freesound.org/s/400640/) | LampEight | plant breaks, steady noise: oven, keeper_burst, fruit is bumped, plant is bumped |
| [Live Swoosh_15.wav](https://freesound.org/s/402254/) | s-cheremisinov | jump, key, snatch, Gardener shot, toss |
| [Bolt-Action Cocking.wav](https://freesound.org/s/406111/) | Yin_Yang_Jake007 | gun change |
| [Underwater Ambiance by Xemptful](https://freesound.org/s/406623/) | YoloSwaggings | steady noise: fridge, toss |
| [Tea Cups Clinking_loud.wav](https://freesound.org/s/406718/) | tlcolbe | steady noise: oven |
| [36.Chandelier_trembling.wav](https://freesound.org/s/408608/) | miguelab1998 | crystal breaks, crystal is bumped |
| [amb int air installation ventilation system drone loud](https://freesound.org/s/413268/) | corkob | room: duct |
| [Finger Snap 2.wav](https://freesound.org/s/418727/) | Lynx_5969 | warn_dark, warn_volley |
| [Spooky Vending Machine Hum](https://freesound.org/s/418793/) | jbierfeldt | steady noise: tubes, steady noise: vending, ship: kite, warn_volley |
| [1. Cutting a bush with scissors.wav](https://freesound.org/s/419608/) | 14GPanskaMacakova_Anna | steady noise: oven |
| [MetalGrowlEQuarter.wav](https://freesound.org/s/424345/) | milesperhour425 | Head Porter calls, manager |
| [Pressurized Door Opening](https://freesound.org/s/425090/) | NeoSpica | toss |
| [Sweden - Frozen Lake Ambience](https://freesound.org/s/425489/) | EpicWizard | room: ice |
| [Roomtone Warehouse Fans Vents Large](https://freesound.org/s/427861/) | leonelmail | room: hall |
| [soft impact.wav](https://freesound.org/s/427973/) | lipalearning | fruit is bumped, ship: kite |
| [Distant rifle shot with reverb.wav](https://freesound.org/s/431824/) | moosegravy | buoy |
| [Large Splash](https://freesound.org/s/436792/) | roboroo | steady noise: oven, toss |
| [G19-07-Submarine Alert.wav](https://freesound.org/s/438204/) | craigsmith | toss |
| [G27-11-Ship Creaks.wav](https://freesound.org/s/438357/) | craigsmith | ship: kite, toss |
| [G32-11-Sparks from Panel.wav](https://freesound.org/s/438495/) | craigsmith | steady noise: fridge |
| [G39-23-Steam Hiss.wav](https://freesound.org/s/438640/) | craigsmith | magnum_get |
| [G39-24-Steam Hiss.wav](https://freesound.org/s/438641/) | craigsmith | steam, ship: kite |
| [G45-24-Submarine Interior Engine Room.wav](https://freesound.org/s/438726/) | craigsmith | room: station, ship: drayhorse |
| [G45-30-Submarine Hatch Opening.wav](https://freesound.org/s/438732/) | craigsmith | steady noise: oven, lifeguard, ship: kite |
| [Rushing-Through-Canal-Lock_03_StereoXY_192000.wav](https://freesound.org/s/439232/) | Sonicquinn | room: flood, steady noise: oven, lifeguard, ship: kite |
| [Rikochet V1 Light 1](https://freesound.org/s/440653/) | SeanSecret | bounce, caught, ricochet, shotdown |
| [Rikochet V2_Medium 2](https://freesound.org/s/440657/) | SeanSecret | bounce, caught, ricochet, shotdown |
| [Rikochet V2 Medium 1](https://freesound.org/s/440658/) | SeanSecret | ricochet |
| [Rikochet V1 Light 3](https://freesound.org/s/440659/) | SeanSecret | bounce, caught, ricochet, shotdown |
| [Spaceship Blaster](https://freesound.org/s/440663/) | SeanSecret | Cutter shot |
| [Heavy Anti Air Blaster](https://freesound.org/s/440664/) | SeanSecret | Porter shot |
| [Rocket 02.wav by LilMati](https://freesound.org/s/441500/) | MATRIXXX_ | Hound missile launch |
| [Flyby](https://freesound.org/s/442955/) | qubodup | toss |
| [Robot moves his arm.wav](https://freesound.org/s/448375/) | Audionauten | Gardener calls, ship: kite |
| [Bolt Lock 3](https://freesound.org/s/448410/) | LordForklift | ship: kite |
| [handbell_a#.flac](https://freesound.org/s/448500/) | Faranta | finder, warn_volley |
| [Squeaky Toy 4.wav](https://freesound.org/s/448823/) | arc241 | duck is bumped, toss |
| [flare fire into sky with tail.wav](https://freesound.org/s/450833/) | kyles | flare, steady noise: oven, ship: kite |
| [ice cracks big.flac](https://freesound.org/s/452244/) | kyles | ice cracks |
| [moving floor escalator mechanical close3.flac](https://freesound.org/s/452510/) | kyles | ship: kite |
| [neon sign buzz close nice detail 2 pitches +1st one has cool zap jolt in.flac](https://freesound.org/s/452512/) | kyles | steady noise: tubes, ship: kite, toss |
| [Heavy Gate Metal 01 (underground bunker of civil defense, Vsetin City, Club Vesmir)](https://freesound.org/s/452780/) | ALEFF-ATMOS | steady noise: oven, ship: kite, toss |
| [laundromat washers washing machines close rinse cycle2.flac](https://freesound.org/s/454451/) | kyles | ship: kite |
| [noisy industrial factory ambience2 with releases.flac](https://freesound.org/s/455816/) | kyles | room: laundry |
| [Branches Breaking (loop).wav](https://freesound.org/s/460249/) | PaulOcone | plant breaks, fruit is bumped |
| [boiler room, furnace, coal fire, open and close metal door, lock, latch, crack, squeak - Stereo preview.wav](https://freesound.org/s/460774/) | be_a_hero_not_a_patriot | ship: kite |
| [boiler room, old pressure wheel turn 1 - Stereo preview.wav](https://freesound.org/s/460779/) | be_a_hero_not_a_patriot | steady noise: oven, ship: kite |
| [boiler room, medium ambience, pipe and steam, close up - Stereo preview.wav](https://freesound.org/s/460780/) | be_a_hero_not_a_patriot | room: steam, steady noise: oven, ship: kite |
| [boiler room, loud steam hiss, ambience - Stereo preview.wav](https://freesound.org/s/460781/) | be_a_hero_not_a_patriot | room: steam, ship: kite |
| [Cuckoo Clock Ticking.aif](https://freesound.org/s/462929/) | DiArchangeli | manager, vanish |
| [Gun_Pickup.wav](https://freesound.org/s/464529/) | pcmac | pickup |
| [Match Strike, 2x](https://freesound.org/s/468076/) | Kinoton | flare, ship: kite |
| [Squeaky Toy #1](https://freesound.org/s/468443/) | Breviceps | toss |
| [Underwater Deep Impact](https://freesound.org/s/470084/) | Sheyvan | toss |
| [Shotgun Shot 03.wav by LilMati](https://freesound.org/s/473846/) | MATRIXXX_ | Gauss gun shot |
| [Print Shop Conveyor 1](https://freesound.org/s/474448/) | ecfike | ship: kite |
| [Vinyl Noise, Crackles for Looping](https://freesound.org/s/474813/) | f-r-a-g-i-l-e | steady noise: oven, magnum_get |
| [Impact: Wood 3 - Small Block](https://freesound.org/s/475272/) | Sheyvan | cork, fruit is bumped, wood is bumped |
| [Impact: Metal Plate](https://freesound.org/s/476121/) | Sheyvan | Gauss gun impact, lamp is bumped, ship: kite, hit on a machine |
| [Electric Shot, Or Death Sound Effect by LilMati](https://freesound.org/s/476469/) | MATRIXXX_ | Gauss gun shot |
| [Knuckles Bone Crack 1_1](https://freesound.org/s/477635/) | Joao_Janz | coral breaks |
| [Knuckles Bone Crack 1_2](https://freesound.org/s/477640/) | Joao_Janz | coral breaks |
| [Automatic watering system.wav](https://freesound.org/s/477853/) | joltin_joe_castaldo | fruit is bumped |
| [bubbles.loop.ogg](https://freesound.org/s/478652/) | xUMR | magnum, magnum_get, warn_volley |
| [Gong_Rolls_SS_TC1_HQ.wav](https://freesound.org/s/478942/) | SkibkaMusic | chapter done |
| [R19-39-Steam Hiss.wav](https://freesound.org/s/479296/) | craigsmith | magnum_get |
| [R27-12-Heavy Splashing in Water.wav](https://freesound.org/s/480852/) | craigsmith | ship: kite |
| [Metallic groan long.wav](https://freesound.org/s/481787/) | Crinkem | Head Porter calls, lifeguard, ship: kite, Porter calls, toss, swing is used |
| [R22-39-Big Ratchet in Large Room.wav](https://freesound.org/s/481888/) | craigsmith | steady noise: fridge, ship: kite, magnum_get, toss, warn_circle, warn_volley |
| [R20-16-Mechanical Clock Tick-Tocks.wav](https://freesound.org/s/482772/) | craigsmith | finder, ship: kite, manager |
| [R20-21-Telephone Rings - Metal Bell.wav](https://freesound.org/s/483339/) | craigsmith | ship: kite, magnum_get |
| [Centerfire Rifle Gun Shot 02.wav by LilMati](https://freesound.org/s/483536/) | MATRIXXX_ | explosion, Gauss gun shot |
| [Charge up](https://freesound.org/s/483883/) | SamsterBirdies | machine warns before a heavy shot |
| [Bone Cracking 1_5](https://freesound.org/s/484025/) | Joao_Janz | coral breaks, shell breaks, ship: kite |
| [Wooden Desk Hit 3_10](https://freesound.org/s/485235/) | Joao_Janz | fruit is bumped, wood is bumped, ship: kite, magnum_get |
| [Coin Drop - 4](https://freesound.org/s/485720/) | SpaceJoe | finder, keeper, keeper_blow, keeper_gulp, parts, shotdown, snatch, tag, warn_volley |
| [Coins Drop - 6](https://freesound.org/s/485755/) | SpaceJoe | hit_coin, steady noise: fridge, tip |
| [squeaky toy](https://freesound.org/s/486956/) | nathanmanaker | steady noise: oven, squeal, duck is used, warn_volley |
| [Refrigerator _02.wav](https://freesound.org/s/487860/) | BenDrain | ship: kite |
| [bathroom room tone with vent D100 ORTF.wav](https://freesound.org/s/488749/) | Archos | room: vent |
| [Creaking Metal.wav](https://freesound.org/s/489442/) | Soapuel | steady noise: oven |
| [10 - straightening the laundry - flick.wav](https://freesound.org/s/497164/) | 16FPanskaLelkova_Veronika | ship: kite |
| [liner gangplank groaning.WAV](https://freesound.org/s/500008/) | phonoflora | building groans, Head Porter calls, steady noise: oven, lifeguard, ship: kite, ship: strain, Porter calls, toss |
| [washing machine spinning and pumping out](https://freesound.org/s/501286/) | JappeHallunken | ship: kite |
| [Piano Slam](https://freesound.org/s/502551/) | Rvgerxini | piano breaks |
| [Electric Hoist.wav](https://freesound.org/s/502699/) | tosha73 | finder |
| [CINEMATIC IMPACT_Big Rise.wav](https://freesound.org/s/502773/) | NESS_Hi-Standard_2008 | toss |
| [Foley - Dropping bag of glass marbles](https://freesound.org/s/503668/) | RavenWolfProds | keeper |
| [Rock Dropped on Stone 1_3](https://freesound.org/s/504386/) | Joao_Janz | stone is bumped, hit on a wall |
| [Rock Dropped on Stone 1_1](https://freesound.org/s/504388/) | Joao_Janz | coral breaks, hit_key, coral is bumped, stone is bumped, relays, hit on a wall |
| [Rock Dropped on Stone 1_2](https://freesound.org/s/504389/) | Joao_Janz | porcelain is bumped, stone is bumped, hit on a wall |
| [Crowd walla](https://freesound.org/s/504906/) | knufds | room: vault |
| [Spaceship Idle / Machine / Background / UFO](https://freesound.org/s/505414/) | Beetlemuse | ship: engine, toss, warn_volley |
| [Metallic / mechanical sound (Clings and Clangs)](https://freesound.org/s/505669/) | Breviceps | pickup |
| [Robot / Mech movement](https://freesound.org/s/505670/) | Breviceps | caught, steady noise: oven, lift, ship: kite, Porter calls, machine moves, warn_volley |
| [Suburban Atmos sprinkler and birds.wav](https://freesound.org/s/505959/) | jedg | room: garden, toss |
| [Big Splash.wav](https://freesound.org/s/506157/) | sifujordan | steady noise: oven, toss |
| [Crossbar Timing Relays.wav](https://freesound.org/s/513818/) | 115VAC | room: relays, duty_off, duty_on, keeper, lights_off, lights_on, ship: kite, relays, toss |
| [relays-rhythm.aiff](https://freesound.org/s/513885/) | kasparsj | ship: kite, relays |
| [Ball Single Bounce Concrete #1](https://freesound.org/s/514640/) | freesoundMozardes | steady noise: oven, ball is bumped |
| [Deep Whoosh #4](https://freesound.org/s/516893/) | Kinoton | boost, jump, ship: kite, speed ring, toss, warn_dash |
| [Glitchy Robot Scream - 19.wav](https://freesound.org/s/518768/) | Creat142100 | Gardener calls, Porter calls |
| [Steam_trap_short_burst.wav](https://freesound.org/s/520071/) | Engineer_815 | boost, Hound missile launch, ship: kite, toss |
| [air_blast_piston_small_0_7s.wav](https://freesound.org/s/521494/) | typeoo | steady noise: oven, jump, keeper_blow, keeper_burp, Head Porter shot, shotdown, Gardener shot |
| [air_hiss_hollow_reverberant2_turbine_loop.wav](https://freesound.org/s/521503/) | typeoo | finder, keeper, magnum_get, warn_keeper |
| [Concrete SMASH 2](https://freesound.org/s/522099/) | magnuswaker | stone breaks, Gauss gun impact, hit_buoy, steady noise: oven |
| [Radio Buzz / Squelch 1](https://freesound.org/s/522164/) | magnuswaker | radio off |
| [Steam Pipe Blowout](https://freesound.org/s/523065/) | magnuswaker | steam, keeper_burst, ship: kite, magnum, magnum_get, warn_volley |
| [Gun Hammer Click](https://freesound.org/s/523087/) | magnuswaker | no ammunition, Gauss gun shot, magnum_get |
| [Bomb Explosion by LilMati](https://freesound.org/s/523365/) | MATRIXXX_ | large explosion |
| [Radio Sign Off / Squelch](https://freesound.org/s/524205/) | JovianSounds | radio on |
| [Pool Water.wav](https://freesound.org/s/524498/) | Krizin | room: garden, room: pool |
| [PlasticImpactA2.wav](https://freesound.org/s/525093/) | jomse | plastic breaks, hit on a suitcase |
| [PlasticImpactA8.wav](https://freesound.org/s/525095/) | jomse | hit on a suitcase, plastic is bumped |
| [PlasticImpactB2.wav](https://freesound.org/s/525102/) | jomse | hit on a suitcase, plastic is bumped |
| [Servo Glitch 4.wav](https://freesound.org/s/527231/) | Brett_Lavallee | ship: kite, machine moves |
| [Squeaky_Metal_Door_Bolt_Twist_192_Mono.wav](https://freesound.org/s/528426/) | Sonicquinn | magnum_get |
| [Sci-Fi Bass Blast](https://freesound.org/s/528816/) | magnuswaker | Cutter shot, magnum |
| [Clothesline metallic squeak](https://freesound.org/s/530036/) | AlexLane | ship: kite, magnum_get |
| [Wrench Clanking](https://freesound.org/s/530074/) | magnuswaker | steady noise: fridge |
| [POOL CANONBALL DIVE 4](https://freesound.org/s/530152/) | tbsounddesigns | water breaks, steady noise: oven |
| [Chik-Chak 1 (Gun Slide)](https://freesound.org/s/530225/) | magnuswaker | finder, lockon, magnum_get, pickup, gun change, snatch, squeal, warn_volley |
| [Elevator ride](https://freesound.org/s/530308/) | GreatCorn | room: lift |
| [Grinding Gears and Steady Clinking.wav](https://freesound.org/s/535021/) | Ted_Erski | finder, Gardener calls, keeper, ship: kite |
| [Locking Metal Deadbolt on Wood Door](https://freesound.org/s/537740/) | steeltowngaming | steady noise: fridge, steady noise: oven, ship: kite, toss, ward |
| [Coins Fall 4.mp3](https://freesound.org/s/537927/) | belanhud | coins breaks, vending breaks, coins is bumped, vending is bumped |
| [CARD SHUFFLE.mp3](https://freesound.org/s/538525/) | escobarrb26 | ship: kite, toss |
| [Rocket Blast](https://freesound.org/s/540091/) | magnuswaker | boost, buoy, Hound missile launch, ship: kite, Head Porter shot |
| [Hydraulic Door 1](https://freesound.org/s/540240/) | Sheyvan | door, ship: kite |
| [GASP_Explosion_2.wav](https://freesound.org/s/542025/) | Rob_Marion | explosion |
| [OWI_Crystalclass shatter.wav](https://freesound.org/s/542565/) | matthewHoldenSound | crystal breaks, glass breaks |
| [Start-up Sound - U.S. Army M1A1 Tank - Gas Turbine Engine.mp3](https://freesound.org/s/542582/) | adr1911 | ship: kite, toss |
| [Deep Metal Hull Scrape.mp3](https://freesound.org/s/543627/) | belanhud | steady noise: oven, ship: kite, toss |
| [drone dji spark.mp3](https://freesound.org/s/545161/) | andreauomogatto | finder, keeper, keeper_burp, ship: kite, warn_keeper |
| [boxing mitt punches strike thud whack.wav](https://freesound.org/s/545523/) | rsellick | hit_buoy, steady noise: oven |
| [growler glass clink rattle.wav](https://freesound.org/s/545563/) | rsellick | steady noise: oven |
| [Futuristic gun shot.wav by Wax_vibe](https://freesound.org/s/546625/) | Daniel-ms | Gardener shot, tip |
| [Turbine plane SFX .wav](https://freesound.org/s/547050/) | szegvari | ship: darter, ship: kite, ship: thrust |
| [Laboratory plasmaphysics.wav](https://freesound.org/s/548213/) | werneristes | energy pickup |
| [Foley_Stones_Falls_Debris_Stereo_DR05.wav](https://freesound.org/s/550342/) | Nox_Sound | large explosion |
| [Glass Shatter 6.wav](https://freesound.org/s/554569/) | Greg_Surr | glass breaks |
| [Chik-Chak 2](https://freesound.org/s/555059/) | magnuswaker | fruit is bumped |
| [Charge Up](https://freesound.org/s/555060/) | magnuswaker | lift, toss, machine warns before a heavy shot, warn_volley |
| [Rotary Dial 7 by cookies+policy](https://freesound.org/s/556478/) | cookies+policy | ship: kite |
| [Rotary Phone Pick up and Hang up Hard by cookies+policy](https://freesound.org/s/556492/) | cookies+policy | steady noise: oven, magnum_get |
| [Power Switch Off by cookies+policy](https://freesound.org/s/556626/) | cookies+policy | ship: kite, toss |
| [Wheelchair Hydraulic 1.wav](https://freesound.org/s/557323/) | maxlacaria | ship: kite |
| [Dropping Bag.wav](https://freesound.org/s/557381/) | JakeEaton | leather breaks, leather is bumped, ship: kite, swing is used, warn_volley |
| [Mech Power-up](https://freesound.org/s/557593/) | Breviceps | energy pickup, reserve, new ship, puzzle solved, toss |
| [Deep Whoosh #5](https://freesound.org/s/558827/) | Kinoton | speed ring |
| [Fluorescent Lightbulb Break.wav](https://freesound.org/s/558969/) | sandb1ns | lamp breaks |
| [Foley_Impact_Metal_Fence_Mono.wav](https://freesound.org/s/561043/) | Nox_Sound | ship: kite |
| [TIJERAS PODAR PRUNING SHEARS](https://freesound.org/s/563654/) | fernandogisbert | steady noise: oven |
| [20180227_Under thin ice.wav](https://freesound.org/s/563978/) | cabled_mess | ice cracks |
| [Small Explosion by Jakegwizdak](https://freesound.org/s/565481/) | JakeGwizdak | explosion, chapter done, keeper_burst, keeper_gulp, ship: kite, crate breaks, sparkle, toss |
| [Turbine Loop by Jakegwizdak](https://freesound.org/s/565492/) | JakeGwizdak | ship: kite |
| [Lightbulb Break 1.wav](https://freesound.org/s/565637/) | jc.sg | lamp breaks, ship: kite |
| [Lightbulb Break 3.wav](https://freesound.org/s/565638/) | jc.sg | lamp breaks |
| [inside a car wash](https://freesound.org/s/567690/) | Valo | ship: kite |
| [IR_artisan_garage_B2_01_balloon_stereo](https://freesound.org/s/568072/) | kirkpatrick.live | echo in other sounds, recorded echo: garage |
| [Wood Rummage 1 (1)](https://freesound.org/s/568407/) | Sheyvan | fruit is bumped |
| [Impact: Small Stone 1 (1)](https://freesound.org/s/568424/) | Sheyvan | ship: kite |
| [swish/whoosh 2](https://freesound.org/s/568835/) | JSilverSound | ship: kite, toss |
| [Metal Impact Container 1 4.wav](https://freesound.org/s/569406/) | Sheyvan | own ship bumps into something, ship: kite |
| [Metal Impact Container 1 3.wav](https://freesound.org/s/569407/) | Sheyvan | ship: kite |
| [Metal Impact Container 1 1.wav](https://freesound.org/s/569409/) | Sheyvan | own ship bumps into something, caught, distant clank, own ship is hit, ship: kite, hit on a machine |
| [Metal Impact Container 1 5.wav](https://freesound.org/s/569413/) | Sheyvan | ship: kite |
| [Metal Container Impact Wood Deep 1](https://freesound.org/s/569464/) | Sheyvan | own ship bumps into something, ship: kite, toss |
| [Metal Container Impact Wood Deep 5](https://freesound.org/s/569468/) | Sheyvan | hit on a suitcase |
| [Stone Impact Rubble Debris 1](https://freesound.org/s/569497/) | Sheyvan | hit on a wall |
| [Stone Impact Rubble Debris 3](https://freesound.org/s/569499/) | Sheyvan | stone breaks, Gauss gun impact, hit on a wall |
| [Stone Impact Rubble Debris 7](https://freesound.org/s/569503/) | Sheyvan | stone breaks, Gauss gun impact, keeper_gulp, hit on a wall |
| [Stone Impact Rubble Debris 8](https://freesound.org/s/569504/) | Sheyvan | Gauss gun impact, keeper_gulp, hit on a wall |
| [Stone Impact Rubble Debris 12](https://freesound.org/s/569508/) | Sheyvan | stone breaks, Gauss gun impact, keeper_gulp, hit on a wall |
| [Wood Break Planks Multiple 6](https://freesound.org/s/569691/) | Sheyvan | wood breaks, crate breaks |
| [Wood Break Planks Multiple 8](https://freesound.org/s/569693/) | Sheyvan | crate breaks |
| [Gravel Stone Dirt Debris Falling Small 1 6](https://freesound.org/s/569739/) | Sheyvan | keeper_blow, keeper_burst |
| [Metal Door Slam Heavy Reverb 1](https://freesound.org/s/570004/) | Sheyvan | own ship bumps into something, steady noise: oven, vending is bumped, ship: kite, ward |
| [Metal Impact Railing Hit Deep Reverb 3](https://freesound.org/s/570006/) | Sheyvan | distant clank, Head Porter calls, jump, ship: kite |
| [Metal Impact Railing Hit Deep Reverb 1](https://freesound.org/s/570008/) | Sheyvan | distant clank |
| [Sci-Fi Door Closing](https://freesound.org/s/570761/) | snappeastudios | door |
| [Flyby3.wav](https://freesound.org/s/572213/) | BaDoink | speed ring |
| [Nfld harbor water cave 09.flac](https://freesound.org/s/575269/) | TRP | room: dock |
| [S_O_1_Rocks_Falling_05.wav](https://freesound.org/s/576108/) | Tim_Verberne | coral breaks, stone breaks, steady noise: oven, ship: kite |
| [radio speaker noise 2.WAV](https://freesound.org/s/577431/) | martian | duty_off, duty_on, ship: kite, magnum_get, radio off, radio on |
| [Airplane interior rumble smaller plane 5 8 12.flac](https://freesound.org/s/577480/) | TRP | toss |
| [Balloon in my hallway 2IR.wav](https://freesound.org/s/579129/) | jonsept | echo in other sounds, recorded echo: room |
| [car wash drying process.wav](https://freesound.org/s/579307/) | piwilliwillski | ship: kite |
| [Pressure Hiss](https://freesound.org/s/581083/) | magnuswaker | keeper_blow, magnum, magnum_get, toss, warn_volley |
| [Metal Flap Magnet.flac](https://freesound.org/s/582620/) | Slivinson | ship: kite, toss |
| [Stereo Kenmore front loading household dryer.wav](https://freesound.org/s/582740/) | itinerantmonk108 | ship: kite |
| [Metal Chain Kette.wav](https://freesound.org/s/583199/) | tom_a73 | steady noise: oven, ship: kite |
| [Main_breaker_on-4000_amps.wav](https://freesound.org/s/583862/) | Engineer_815 | lights_on, ship: kite, reserve, warn_keeper |
| [Main_breaker_off-4000_amps.wav](https://freesound.org/s/583863/) | Engineer_815 | steady noise: oven, lights_off, toss |
| [Weapons Plasma Shot 01](https://freesound.org/s/584193/) | unfa | Cutter shot, magnum |
| [Weapons Plasma Shot 02](https://freesound.org/s/584194/) | unfa | Cutter shot, magnum |
| [Weapons Plasma Shot 04](https://freesound.org/s/584196/) | unfa | Cutter shot, magnum |
| [IR_Church_Small_5m_Stereo.wav](https://freesound.org/s/585739/) | Nox_Sound | echo in other sounds, recorded echo: hall |
| [IR_LivingRoom_5m_Stereo.wav](https://freesound.org/s/585743/) | Nox_Sound | echo in other sounds |
| [20 Key chain.m4a](https://freesound.org/s/585855/) | Gabriel_Ospina | key, manager, warn_keys |
| [Scrap metal dropping / crashing](https://freesound.org/s/587443/) | SamsterBirdies | large explosion, metal breaks, vending breaks, own ship explodes, wreckage falling |
| [Explosion large](https://freesound.org/s/587886/) | SamsterBirdies | large explosion, explosion, own ship explodes, Gauss gun impact, steady noise: oven |
| [Crowd Talking Discussion Concert Hall Ambiance 3.mp3](https://freesound.org/s/588387/) | FunWithSound | toss |
| [Huge explosion](https://freesound.org/s/591998/) | SamsterBirdies | large explosion, own ship explodes, steady noise: oven, ship: kite |
| [EP-322_One_Shot_Vibraphone_C_High_mf_legato_01.wav](https://freesound.org/s/593536/) | jonwalter43 | caught, chapter done, goal reached, ship: kite, relays, puzzle solved |
| [Jumping on balloon21100214.wav](https://freesound.org/s/594509/) | werrie.f_ | steady noise: oven, keeper_burp, keeper_gulp, magnum, magnum_get, toss, warn_volley |
| [Sea shells.WAV](https://freesound.org/s/595630/) | Lian3 | shell is bumped |
| [Warbly Alien Spaceship Engine.wav](https://freesound.org/s/609467/) | DeVern | toss |
| [Old Phone Ringing](https://freesound.org/s/610191/) | BennettFilmTeacher | ship: kite, magnum_get |
| [Nespresso](https://freesound.org/s/610547/) | qubodup | toss |
| [Evil clothes dryer (middle)](https://freesound.org/s/613183/) | xkeril | room: laundry, finder |
| [Washing_Machine_Filling_Up_01.flac by wwstudioswastaken](https://freesound.org/s/616294/) | Foleyhaven | ship: kite |
| [Fridge, freezer, hum, convenience store, shop (2012).wav](https://freesound.org/s/616829/) | TRP | room: relays, room: vault, steady noise: fridge, ship: kite, toss |
| [Duck Toy Squeak Dog Toy Sound Effect .wav](https://freesound.org/s/620460/) | yodaman170 | steady noise: oven, squeal, duck is used |
| [Cannon explosion sound 2](https://freesound.org/s/621001/) | SamsterBirdies | explosion, Gauss gun shot, Gauss gun impact |
| [Cannon explosion sound 3](https://freesound.org/s/621002/) | SamsterBirdies | explosion, Gauss gun shot, Gauss gun impact |
| [Cannon explosion sound 4](https://freesound.org/s/621003/) | SamsterBirdies | explosion, buoy, Cutter shot, Gauss gun shot, Gauss gun impact, magnum |
| [Hovercraft Khivus-6 iddle.wav](https://freesound.org/s/626781/) | Walking.With.Microphones | steady noise: head, steady noise: porter |

## Music

The hotel has a waltz of its own. It was written for this game by Claude (Anthropic) and is played note by note with recordings of real instruments: [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios, Sam Gossner (CC0 1.0) and [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)).

| File | Used for |
| --- | --- |
| `mus_theme` | title |
| `mus_quiet` | sequences and conversations |
| `mus_hotel.0`, `mus_end`, `hum_gramophone` | the band in the hotel bar: loudspeakers, the bill, the old record |
| `mus_boss` | the Night Manager |
| `mus_fight.3` | fights, next to the three recorded pieces |
| `mus_escape` | the way out |
| `mus_home` | the ending |
| `mus_farewell` | the farewell in chapter 7 |

These pieces are by other musicians. Shortened, brought to the same loudness and re-encoded for the game, otherwise unchanged.

| Piece | Artist | License | Used for |
| --- | --- | --- | --- |
| [Digital Lightning](https://freemusicarchive.org/music/Cloudkicker/Little_histories/) | Cloudkicker | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | fights |
| [Chameleon](https://freemusicarchive.org/music/Cloudkicker/Little_histories/) | Cloudkicker | CC BY 4.0 | fights |
| [Sky Guide](https://freemusicarchive.org/music/Cloudkicker/Little_histories/) | Cloudkicker | CC BY 4.0 | fights |
| [Now You Are Here](https://freemusicarchive.org/music/Sergey_Cheremisinov/Charms/) | Sergey Cheremisinov | CC BY 4.0 | flying around |
| [Fog](https://freemusicarchive.org/music/Sergey_Cheremisinov/Northern_Citys_Secret/) | Sergey Cheremisinov | CC BY 4.0 | flying around |
| [Not Going Anywhere](https://opengameart.org/content/not-going-anywhere) | marcelofg55 | CC BY 4.0 | flying around |
| [Distant Horizon](https://opengameart.org/content/distant-horizon) | marcelofg55 | CC BY 4.0 | dark rooms |
| [Factory ambiance](https://opengameart.org/content/factory-ambiance) | yd | CC0 1.0 | dark rooms |
| [Green Salon](https://opengameart.org/content/green-salon) | Yubatake, opengameart.org | CC BY 4.0 | the hotel's loudspeakers |

Licenses of Not Going Anywhere, Distant Horizon and Factory ambiance are taken from the metadata of public datasets, because their own pages could not be read.

## Voices

All voices are synthetic. They were made with [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2) by OpenBMB (Apache License 2.0). Each character's voice was created from a written description, no recording of a real person was used as a model.
