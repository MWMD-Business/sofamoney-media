// Nickname filter. Blocks swear words, slurs and disguised ones (leetspeak, spaces, repeated letters, joke names)
// while letting silly names through. Innocent words that contain a bad string (Scunthorpe, classic) are allowed.

// Matched anywhere in the name once spaces/symbols are gone. Doubled letters must stay doubled (so "niger" != the slur).
const ANYWHERE = [
  'fuck', 'fuk', 'fuq', 'fvck', 'fcuk', 'phuck', 'phuk', 'fck', 'motherf', 'shit', 'sht', 'cunt', 'kunt', 'nigger', 'nigga', 'niga', 'faggot', 'fagot',
  'wank', 'bitch', 'biatch', 'bastard', 'dickhead', 'cocksuck', 'asshole', 'arsehole', 'asshat', 'dumbass', 'jackass', 'bollock', 'twat', 'slut',
  'whore', 'retard', 'porn', 'penis', 'vagina', 'dildo', 'jizz', 'spunk', 'bellend', 'knob', 'hitler', 'nazi', 'kike', 'raghead', 'towelhead',
  'tranny', 'pedo', 'paedo', 'nonce', 'rapist', 'siegheil', 'heilhitler', 'kkk', 'pussy', 'clit', 'boner', 'blowjob', 'handjob', 'cum',
  // joke names that hide a swear when read out loud
  'sofaking', 'sofakin', 'mikehunt', 'mikehawk', 'mikeoxlong', 'oxlong', 'hughjass', 'hughjazz', 'hughgrection', 'bendover', 'seymourbutt',
  'seemorebutt', 'jablome', 'dixienormous', 'dixienormus', 'philmcracken', 'jackmehoff', 'mehoff', 'mikelitoris', 'ivanatinkle', 'hugginkiss', 'anitapee',
];
// Only blocked as a whole word: these letters also turn up inside normal words (class, cocktail, Essex).
const WORD = ['ass', 'arse', 'tit', 'tits', 'titty', 'cock', 'dick', 'sex', 'anal', 'anus', 'rape', 'prick', 'spic', 'chink', 'paki', 'coon',
  'dyke', 'homo', 'negro', 'wog', 'gook', 'fag', 'fags', 'hoe', 'hoes', 'nob', 'piss', 'crap', 'damn', 'boob', 'boobs', 'balls', 'nut', 'nuts', 'jap', 'gay'];
// Innocent words that contain a blocked string. They are cut out before matching.
const ALLOW = ['scunthorpe', 'classic', 'class', 'assist', 'assassin', 'bass', 'pass', 'grass', 'glass', 'mass', 'brass', 'lass', 'sass', 'assess', 'asset',
  'cocktail', 'cockpit', 'peacock', 'hancock', 'cockatoo', 'cockerel', 'dickens', 'shiitake', 'shitake', 'therapist', 'analyst', 'canal', 'penistone',
  'cucumber', 'circumstance', 'document', 'cumulus', 'cumbria', 'scum', 'accumulate', 'spice', 'raccoon', 'cocoon', 'tycoon', 'pakistan', 'montenegro',
  'essex', 'sussex', 'middlesex', 'sextant', 'grape', 'drape', 'rapeseed', 'retardant', 'title', 'titan', 'constitut', 'knobbly', 'pedometer', 'pedal',
  'pedestrian', 'encyclopedia', 'torpedo', 'expedition', 'speedo', 'clitheroe', 'buttons', 'nutmeg', 'doughnut', 'peanut', 'walnut', 'coconut', 'hazelnut'];
const RESERVED = ['admin', 'administrator', 'moderator', 'official', 'sofamoney', 'staff', 'support', 'team', 'project307'];

const LEET = { '0': 'o', '2': 'z', '3': 'e', '4': 'a', '5': 's', '6': 'g', '7': 't', '8': 'b', '9': 'g', '@': 'a', '$': 's', '€': 'e', '£': 'l', '+': 't', '!': 'i', '¡': 'i' };
// "1" and "|" can be an i or an l, so both readings are checked.
const READINGS = ['i', 'l'];

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// a run of one letter matches 1+ copies; a doubled letter must stay doubled ("fuuuck" hits, "niger" does not hit the slur)
const toRe = w => w.match(/(.)\1*/g).map(r => r.length > 1 ? esc(r[0]) + '{2,}' : esc(r) + '+').join('');
const ANY_RE = ANYWHERE.map(w => new RegExp(toRe(w)));
const WORD_RE = WORD.map(w => new RegExp('^' + toRe(w) + '$'));
const ALLOW_RE = new RegExp(ALLOW.map(toRe).join('|'), 'g');
const RES_RE = RESERVED.map(w => new RegExp(toRe(w)));

function letters(s, one) {
  return [...s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()]
    .map(c => c === '1' || c === '|' ? one : LEET[c] ?? c).join('')
    .replace(/ph/g, 'f').replace(/vv/g, 'w').replace(/[^a-z ]/g, ' ');
}

// Returns null if fine, or a short reason.
export function checkNickname(raw) {
  const name = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 3 || name.length > 20) return 'Use 3 to 20 characters.';
  if (!/^[\p{L}\p{N} ._'-]+$/u.test(name)) return 'Letters, numbers, spaces and . _ \' - only.';
  if (!/\p{L}/u.test(name)) return 'Add at least one letter.';
  for (const one of READINGS) {
    const spaced = letters(name, one);
    // join runs of single letters ("f u c k" -> "fuck") so spacing tricks become one word
    const words = spaced.split(' ').filter(Boolean).reduce((a, w) => {
      if (w.length === 1 && a.length && a.single) a[a.length - 1] += w; else a.push(w);
      a.single = w.length === 1; return a;
    }, []);
    const squashed = spaced.replace(/ /g, '');
    const cleaned = squashed.replace(ALLOW_RE, '_');
    if (ANY_RE.some(r => r.test(cleaned))) return 'That name is not allowed. Keep it fun, not rude.';
    if (words.some(w => WORD_RE.some(r => r.test(w)))) return 'That name is not allowed. Keep it fun, not rude.';
    if (RES_RE.some(r => r.test(squashed))) return 'That name is reserved.';
  }
  return null;
}

export const nickKey = s => String(s).trim().toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');

const ADJ = ['Captain', 'Sir', 'Lady', 'Big', 'Lucky', 'Golden', 'Cosy', 'Sneaky', 'Mighty', 'Comfy', 'Turbo', 'Sleepy', 'Brave', 'Dusty', 'Shiny'];
const NOUN = ['Couch', 'Cushion', 'Sofa', 'Lamp', 'Beanbag', 'Footstool', 'Armchair', 'Rug', 'Remote', 'Teapot', 'Drawer', 'Hamster', 'Biscuit', 'Slipper', 'Duvet'];
export function randomNickname(rand = Math.random) {
  const pick = a => a[Math.floor(rand() * a.length)];
  return `${pick(ADJ)} ${pick(NOUN)} ${10 + Math.floor(rand() * 90)}`;
}
