/* Zombie Survival 2009: levels, zombies, weapons. */
(function () {
  var W = 2600; // level width in game units (the screen shows about 960 x 540)

  var WEAPONS = {
    pistol: { name: 'Pistol', dmg: 14, rate: 0.28, clip: 12, reload: 1.0, speed: 1300, spread: 0.03, pellets: 1, color: '#ffe27a', ammo: Infinity },
    smg: { name: 'SMG', dmg: 9, rate: 0.085, clip: 30, reload: 1.4, speed: 1400, spread: 0.08, pellets: 1, color: '#ffd04a', ammo: 150 },
    shotgun: { name: 'Shotgun', dmg: 11, rate: 0.75, clip: 6, reload: 1.6, speed: 1100, spread: 0.22, pellets: 7, color: '#ffb347', ammo: 36 },
    rifle: { name: 'Rifle', dmg: 45, rate: 0.6, clip: 8, reload: 1.5, speed: 1900, spread: 0.01, pellets: 1, pierce: 3, color: '#fff3b0', ammo: 48 },
    flamer: { name: 'Flamethrower', dmg: 4, rate: 0.05, clip: 80, reload: 2.0, speed: 520, spread: 0.18, pellets: 1, range: 0.38, flame: true, color: '#ff7a1a', ammo: 240 }
  };

  // hp, speed (units/second), dmg (per second when touching), size (body scale), colours
  var ZOMBIES = {
    walker: { name: 'Walker', hp: 32, speed: 46, dmg: 14, size: 1, skin: '#8fbf5a', shirt: '#6b5a4a', score: 10 },
    runner: { name: 'Runner', hp: 20, speed: 135, dmg: 10, size: 0.9, skin: '#a7c96a', shirt: '#4a6a8a', score: 15 },
    tank: { name: 'Tank', hp: 260, speed: 32, dmg: 30, size: 1.55, skin: '#6f9a4a', shirt: '#5a3b2e', score: 50, heavy: true },
    spitter: { name: 'Spitter', hp: 40, speed: 40, dmg: 8, size: 1, skin: '#b5d14a', shirt: '#7a4a8a', score: 20, spits: true },
    exploder: { name: 'Exploder', hp: 36, speed: 62, dmg: 0, size: 1.2, skin: '#c9b44a', shirt: '#8a6a2a', score: 20, explodes: true }
  };

  // Every level: a place, 3 waves (lists of [type, count]) and a boss.
  var LEVELS = [
    { name: 'City Streets', time: 'Night 1', sky: ['#0b1630', '#2c3e6b'], ground: '#3a3a40', far: '#141d33', near: '#1f2a44', props: 'city',
      waves: [[['walker', 8]], [['walker', 10], ['runner', 3]], [['walker', 10], ['runner', 5], ['exploder', 2]]],
      boss: { name: 'The Butcher', hp: 1300, move: 'charge', skin: '#7aa04a', shirt: '#8a1f1f', size: 2.3 } },
    { name: 'Old School', time: 'Night 2', sky: ['#1b1030', '#4a2f5c'], ground: '#4a3a2e', far: '#22182e', near: '#2e2238', props: 'school',
      waves: [[['walker', 10], ['runner', 4]], [['walker', 8], ['spitter', 4], ['runner', 4]], [['walker', 12], ['runner', 6], ['exploder', 3], ['spitter', 3]]],
      boss: { name: 'Principal Rot', hp: 1700, move: 'summon', skin: '#9ab86a', shirt: '#2e3a5a', size: 2.1 } },
    { name: 'Dark Forest', time: 'Night 3', sky: ['#07140f', '#1f3d2c'], ground: '#2e3a22', far: '#0f1f17', near: '#16291c', props: 'forest',
      waves: [[['walker', 12], ['runner', 6]], [['runner', 10], ['spitter', 5], ['tank', 1]], [['walker', 14], ['runner', 8], ['exploder', 4], ['tank', 2]]],
      boss: { name: 'Swamp Hulk', hp: 2300, move: 'throw', skin: '#5a7a3a', shirt: '#3a4a2a', size: 2.6 } },
    { name: 'Shopping Mall', time: 'Night 4', sky: ['#1a0f0f', '#5a2a1f'], ground: '#5a5a5a', far: '#2a1a1a', near: '#3a2626', props: 'mall',
      waves: [[['walker', 14], ['runner', 8], ['spitter', 4]], [['runner', 12], ['exploder', 6], ['tank', 2]], [['walker', 16], ['runner', 10], ['spitter', 6], ['exploder', 5], ['tank', 3]]],
      boss: { name: 'Mega Spitter', hp: 2800, move: 'spit', skin: '#b8d04a', shirt: '#4a2a6a', size: 2.4 } },
    { name: 'Military Base', time: 'Last Night', sky: ['#120a05', '#6a3a12'], ground: '#4a4230', far: '#1e160c', near: '#2a2014', props: 'base',
      waves: [[['walker', 16], ['runner', 10], ['tank', 2]], [['runner', 14], ['spitter', 8], ['exploder', 6], ['tank', 3]], [['walker', 20], ['runner', 14], ['spitter', 8], ['exploder', 8], ['tank', 4]]],
      boss: { name: 'Experiment X', hp: 4000, move: 'all', skin: '#7ac0a0', shirt: '#1f2f3f', size: 2.8 } }
  ];

  // Platforms you can jump on (one-way, from above): [x, y, width, kind]. Ground is at y = 460.
  function platforms(props) {
    var p = [];
    var kinds = { city: ['car', 'bus', 'dumpster'], school: ['desk', 'locker', 'bus'], forest: ['log', 'rock', 'stump'], mall: ['counter', 'fountain', 'kiosk'], base: ['crate', 'tank', 'sandbag'] }[props];
    var xs = [300, 620, 980, 1300, 1640, 1960, 2280];
    xs.forEach(function (x, i) {
      var k = kinds[i % kinds.length];
      var h = { car: 70, bus: 110, dumpster: 80, desk: 60, locker: 120, log: 50, rock: 85, stump: 60, counter: 75, fountain: 65, kiosk: 105, crate: 70, tank: 105, sandbag: 55 }[k];
      var w = { car: 150, bus: 260, dumpster: 120, desk: 120, locker: 90, log: 170, rock: 130, stump: 70, counter: 180, fountain: 160, kiosk: 110, crate: 100, tank: 240, sandbag: 140 }[k];
      p.push([x, 460 - h, w, k]);
    });
    // a couple of high ledges
    p.push([760, 300, 160, 'ledge'], [1800, 300, 180, 'ledge']);
    return p;
  }

  window.ZS = { W: W, GROUND: 460, WEAPONS: WEAPONS, ZOMBIES: ZOMBIES, LEVELS: LEVELS, platforms: platforms, MAX_PLAYERS: 10 };
})();
