// Every number that decides how the game feels. Distances are in ground units (a character is about 1 wide), times in seconds.
// The server and the phones both read this file, so they always agree.
export const TICKS = 30;                                     // the game moves this many times a second
export const STEP = 1 / TICKS;

export const ARENA = { u: 21, v: 14 };                       // half the width and half the depth of every map
export const MOST = 12;                                      // players in one arena
export const FINAL = 3;                                      // this many or fewer fight each other instead of in teams

export const PLAYER = {
  speed: 6.2, away: 1.35,                                    // walking up or down the screen is sped up, because the ground is seen at an angle
  r: .42,                                                    // how much room a body needs
  hit: { side: .8, below: .8, above: 1.3 },                  // how close a shot has to pass: as wide as the ring around the feet, and more behind, because the body stands up
  hearts: 6,
};
export const SHOT = { r: .16, from: .3 };
/** What you can shoot with. Everybody starts with the spark and never runs out of it; the others lie around the map. */
export const WANDS = {
  spark:  { speed: 15, range: 12, wait: .42, damage: 1, fan: [0] },
  triple: { speed: 15, range: 8.5, wait: .6, damage: 1, fan: [-.2, 0, .2], ammo: 8 },
  long:   { speed: 27, range: 21, wait: .95, damage: 2, fan: [0], ammo: 5 },
  blast:  { speed: 11, range: 11, wait: 1, damage: 2, fan: [0], ammo: 4, splash: 2.3 },
};
export const GIFTS = { kinds: ['triple', 'long', 'blast', 'heart', 'heart'], first: 3, every: 7, most: 6, heal: 2, reach: 1 };
export const BACK = { after: 3, safe: 1.5 };                 // Most Knockouts: back after 3 seconds, then unharmed for a moment
export const HEAL = { after: 4, every: 1.5 };                // Most Knockouts: hearts return when nobody has hit you for a while
export const TIME = { count: 3, knockouts: 180, ring: 45, shut: 40, burn: 1 };   // the ring starts to close after 45 seconds and is shut 40 seconds later
export const RING = 27;                                      // the ring at its widest, outside every corner
export const SKINS = ['knight', 'fox', 'panda', 'frog', 'fairy', 'demon', 'dracula', 'dragon', 'unicorn', 'yeti', 'phoenix', 'minotaur'];
export const MODES = ['standing', 'knockouts'];

/** Angles travel as whole numbers from 0 to 1023. */
export const packAngle = a => ((Math.round(a / (2 * Math.PI) * 1024) % 1024) + 1024) % 1024;
export const openAngle = n => n / 1024 * 2 * Math.PI;
