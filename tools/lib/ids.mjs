// Every mesh the game draws, by id, and what the contract says about its size.
export const MESHES = {
  0: 'hq', 1: 'bunkhouse', 2: 'accounts', 3: 'generator', 4: 'armory', 5: 'wall', 6: 'gate', 7: 'gun_nest',
  8: 'frost_cannon', 9: 'mortar_pit', 10: 'tesla_tree', 11: 'floodlight', 12: 'sentry', 13: 'nest_gun',
  14: 'frost_head', 15: 'mortar_tube', 16: 'flood_head', 17: 'sentry_head',
  20: 'pine_a', 21: 'pine_b', 22: 'rock', 23: 'wreck', 24: 'container', 25: 'crate', 26: 'pole', 27: 'fire_barrel', 28: 'ruin',
  30: 'zombie_a', 31: 'zombie_b', 32: 'zombie_c', 33: 'runner', 34: 'brute', 35: 'krampus',
  40: 'jake', 41: 'sadie', 42: 'dana', 43: 'jenny', 44: 'cortney', 45: 'megan', 46: 'ben', 47: 'hannah', 48: 'hooded', 49: 'guard',
  50: 'gift_bomb', 51: 'shell', 52: 'sleigh', 53: 'companion',
  54: 'bloater', 55: 'spitter', 56: 'caroler', 57: 'riot_santa', 58: 'ram', 59: 'tunneler', 60: 'grave_elf', 61: 'butcher', 62: 'dead_reindeer', 63: 'colossus', 64: 'choir_queen', 65: 'jack_frost',
  66: 'nutcracker', 67: 'saint_nick', 68: 'krampus_turned', 69: 'drone',
}

/** Older names the page may still ask for. */
export const ALSO = { spare: 'hooded' }

export const ZOMBIES = ['zombie_a', 'zombie_b', 'zombie_c', 'runner', 'brute', 'krampus', 'bloater', 'spitter', 'caroler', 'riot_santa', 'ram', 'tunneler', 'grave_elf', 'butcher', 'dead_reindeer', 'colossus', 'choir_queen']
/** Few at a time, so they may have more triangles and need no far version. */
export const BOSSES = ['krampus', 'butcher', 'dead_reindeer', 'colossus', 'choir_queen']
export const PEOPLE = ['jake', 'sadie', 'dana', 'jenny', 'cortney', 'megan', 'ben', 'hannah', 'hooded', 'guard', 'companion', 'jack_frost', 'nutcracker', 'saint_nick', 'krampus_turned']
export const CLIPS = ['idle', 'walk', 'run', 'attack', 'fall']

export const TEXTURES = [
  'snow', 'asphalt', 'dirty_snow', 'ice', 'corrugated', 'rust', 'paint', 'concrete', 'brick', 'planks', 'burlap',
  'canvas', 'needles', 'plain', 'rock',
]
