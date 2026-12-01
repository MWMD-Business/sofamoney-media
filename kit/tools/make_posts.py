"""Builds out/posts/<day>-<account>-<slug>/ (FINAL.mp4, cover.jpg, caption.txt) and out/posts/POSTING-PLAN.md
for the 12-reel batch. Skips reels whose FINAL.mp4 isn't rendered yet. No Demo/Example/AI text (Mohammed's rule)."""
import shutil, subprocess
from pathlib import Path
KIT = Path(__file__).resolve().parents[1]; OUT = KIT / 'out'; POSTS = OUT / 'posts'
TIME = {'sofamoney': '2:45 pm', 'safekey': '4:30 pm', 'nextalk': '6:30 pm', 'project307': '8:30 pm'}
HANDLE = {'sofamoney': '@sofamoney.official', 'safekey': '@safekeytag.official', 'nextalk': '@nextalk.official', 'project307': '@project307am'}
R = [  # day, account, slug, render name, hook, lines, question, cta, hashtags, pinned
 (1, 'sofamoney', 'friday', 'sm-room-friday', 'POV: you need €500 by Friday. 😬', ['Checked the sofa: €2.40 and the TV remote.', 'Then Sofa Money scanned the room… €1,240. 👀'],
  "What's the most valuable thing in your room right now?", 'Scan your room with Sofa Money 👉 link in bio', '#sofamoney #sidehustle #declutter #moneytips #pov', 'What would you sell first?'),
 (2, 'sofamoney', 'tree', 'sm-tree', 'POV: you just knocked over a €5,000,000 Christmas tree. 🎄💥', ["Relax. It's plastic.", 'But the baubles are from 1965… Sofa Money says ~€900. 👀'],
  'Have you got old Christmas decorations in the attic?', 'Scan your stuff with Sofa Money 👉 link in bio', '#sofamoney #christmas #vintage #declutter #pov', 'What would you do with an extra €900 this Christmas?'),
 (3, 'sofamoney', 'heli', 'sm-heli', 'POV: you just crashed a €2,000,000 helicopter. 🚁💥', ["Relax. It's a toy. From 1974.", 'Sofa Money scanned it: ~€700. Smooth landing. 😅'],
  "What's the most expensive thing you've ever broken?", 'Scan your stuff with Sofa Money 👉 link in bio', '#sofamoney #vintagetoys #declutter #sidehustle #pov', 'Which toy from your childhood do you wish you kept?'),
 (1, 'safekey', 'drain', 'sk-drain', 'POV: your phone just fell down a drain. 📱🕳️', ["Relax. You've got your keys. 🔑", "Tap your Safe Key on a mate's phone and Mom gets your location."],
  'Do you know your mom\'s number off by heart?', 'Safe Key. Coming soon 👉 link in bio', '#safekey #project307 #safety #nfc #parents', "Be honest: could you ring home without your own phone?"),
 (2, 'safekey', 'kid', 'sk-kid', "POV: your kid's phone just died… and they don't know your number. 😳", ["Relax. She's got her keys. 🔑", "One tap on a friend's phone and her location lands on yours."],
  "Does your kid know your number off by heart?", 'Safe Key. Coming soon 👉 link in bio', '#safekey #project307 #parents #safety #nfc', 'Parents: what age did your kid get their first phone?'),
 (3, 'safekey', 'town', 'sk-town', "POV: your phone died at 1 am in a town you don't know. 🌃", ["Relax. You've got your keys. 🔑", "Tap any mate's phone. Mom knows where you are."],
  'Has your phone ever died at the worst possible time?', 'Safe Key. Coming soon 👉 link in bio', '#safekey #project307 #nightout #safety #nfc', 'Worst place your phone has ever died? 👇'),
 (1, 'nextalk', '8mates', 'nt-mates', 'POV: you rang 8 mates. Nobody answered. 📵', ['Relax. Just hold to talk. 📻', 'NexTalk: your whole crew hears you, live. 8 for 8.'],
  'Who in your crew never answers the phone?', 'NexTalk. Coming soon 👉 link in bio', '#nextalk #project307 #walkietalkie #friends #pov', "Who's the slowest replier in your group? 😅"),
 (2, 'nextalk', 'groupchat', 'nt-chat', 'POV: the group chat changed the plan 6 times. 🙃', ['Relax. Just hold to talk. 📻', '"Chipper. Ten minutes." Copy. Copy. Copy.'],
  "What's the most times your group chat has changed the plan?", 'NexTalk. Coming soon 👉 link in bio', '#nextalk #project307 #groupchat #friends #pov', 'How many people are in your main group chat?'),
 (3, 'nextalk', 'voicenote', 'nt-vnote', 'POV: your mate just sent you a 9-minute voice note. 😩', ['Relax. Just hold to talk. 📻', '"Chipper?" "Yeah. Two minutes." 3 seconds. Done.'],
  "What's the longest voice note you've ever got?", 'NexTalk. Coming soon 👉 link in bio', '#nextalk #project307 #voicenote #friends #pov', 'Voice notes: love them or skip them?'),
 (1, 'project307', 'redscreen', 'p3-red', 'POV: your screen just turned red at 03:07 AM. 🔴', ["Relax. It's not a virus. It's Project 307. We build apps.", 'File 001 Sofa Money: finds money in your home.\nFile 002 Safe Key: one tap, Mom gets your location.\nFile 003 NexTalk: a walkie-talkie for your crew.'],
  'Which one would you use first?', 'Follow @project307am for what comes next.', '#project307 #startup #apps #founder #pov', 'Which of the 3 apps would you actually use?'),
 (2, 'project307', 'busfolder', 'p3-bus', 'POV: you found a folder marked CLASSIFIED on the bus. 📁', ['Relax. It was left open on purpose.', 'Inside: File 001, 002, 003. Three apps. One builder.'],
  'Would you have opened it?', 'Follow @project307am for what comes next.', '#project307 #startup #apps #founder #pov', 'What would you build if you had your own file?'),
 (3, 'project307', 'ch307', 'p3-walkie', 'POV: an unknown channel just called you: CH.307. 📻', ["Relax. It's not a hack. It's NexTalk.", 'File 003. Hold one button. Your crew hears you.'],
  'Would you answer an unknown channel?', 'Follow @project307am for what comes next.', '#project307 #nextalk #walkietalkie #apps #pov', 'What would your crew name be?'),
]
# more Sofa Money room-scan versions (same scene, different money problem), one a day after the 3-day batch
for i, (slug, hook, need) in enumerate([('xmas', 'POV: you need €300 for Christmas presents. 🎁', '€300'), ('concert', "POV: concert tickets are €250 and you're broke. 🎤", '€250'),
        ('screen', 'POV: you cracked your phone. €180 to fix the screen. 📱', '€180'), ('holiday', 'POV: your mates booked a holiday. €600 each. ✈️', '€600'),
        ('lessons', 'POV: driving lessons cost €900 and you have nothing. 🚗', '€900'), ('birthday', "POV: it's Mom's birthday tomorrow and you have €0. 🎂", '€0'),
        ('festival', 'POV: festival tickets are €350 and you have €12. 🎶', '€350'), ('bike', 'POV: you want a new bike. €700, and payday is next month. 🚲', '€700'),
        ('runners', "POV: the runners you want are €160 and you're skint. 👟", '€160'),
        ('sale', "Christmas sales aren't a deal. They're a trap. 🎄🏷️", 'A real deal')]):
    R.append((4 + i, 'sofamoney', slug, f'sm-room-{slug}', hook, ['Checked the sofa: €2.40 and the TV remote.', (f'Then Sofa Money scanned the room… {need}? You\'ve got €1,240. 👀' if slug != 'sale' else 'Want a real deal? Sell what you never use. Sofa Money found €1,240 in one room. 👀')],
              "What's the most valuable thing in your room right now?", 'Scan your room with Sofa Money 👉 link in bio', '#sofamoney #sidehustle #declutter #moneytips #pov', 'What would you sell first?'))
import sys
if sys.argv[1:] == ['toys']:   # 14-day toy-crash batch (Dec): python tools/make_posts.py toys -> out/posts-toys/
    POSTS = OUT / 'posts-toys'
    T14 = [('sleigh', "Santa's €50,000,000 sleigh", '🛷', '1962', '€1,200', 'Ho ho, hold on.'), ('bus', 'a €1,000,000 double-decker', '🚌', '1964', '€950', 'Next stop: €950.'),
           ('icecream', 'an €800,000 ice cream van', '🍦', '1967', '€780', "That's sweet."), ('rocket', 'a €90,000,000 rocket', '🚀', '1957', '€1,600', 'To the moon.'),
           ('tank', 'a €10,000,000 tank', '💥', '1963', '€850', 'Mission complete.'), ('sub', 'a €40,000,000 submarine', '🌊', '1969', '€700', 'Deep pockets.'),
           ('shuttle', 'a €200,000,000 space shuttle', '🚀', '1981', '€650', "Houston, we're rich."), ('police', 'a €250,000 police car', '🚓', '1966', '€900', 'Case closed.'),
           ('ambulance', 'a €400,000 ambulance', '🚑', '1960', '€750', 'Full recovery.'), ('balloon', 'a €3,000,000 hot-air balloon', '🎈', '1968', '€600', 'Prices are rising.'),
           ('steamboat', 'a €6,000,000 steamboat', '🚢', '1955', '€1,100', 'Full steam ahead.'), ('robot', 'a €5,000,000 robot', '🤖', '1956', '€2,400', 'Beep boop.'),
           ('monster', 'a €2,000,000 monster truck', '🛻', '1985', '€500', 'Monster profit.'), ('digger', 'a €600,000 digger', '🚜', '1972', '€550', 'Struck gold.')]
    QS = [("What's the most expensive thing you've ever broken?", 'Which toy from your childhood do you wish you kept?'),
          ("What's the oldest toy still in your house?", "What's sitting in your attic right now?"),
          ('Would you sell it or keep it?', 'Be honest: what would you scan first?')]
    R = [(i + 1, 'sofamoney', v, f'sm-{v}', f'POV: you just crashed {what}. {e}💥', [f"Relax. It's a toy. From {y}.", f'Sofa Money scanned it: ~{val}. {p} 😅'],
          QS[i % 3][0], 'Scan your stuff with Sofa Money 👉 link in bio', '#sofamoney #vintagetoys #declutter #sidehustle #pov', QS[i % 3][1])
         for i, (v, what, e, y, val, p) in enumerate(T14)]
POSTS.mkdir(parents=True, exist_ok=True); plan = []
for day, acc, slug, name, hook, lines, q, cta, tags, pin in R:
    assert len(tags.split()) == 5, (slug, tags)          # Instagram drops the # from the 6th hashtag on
    src = OUT / f'{name}-FINAL.mp4'
    if not src.exists(): print('not rendered yet:', name); continue
    d = POSTS / f'day{day}-{acc}-{slug}'; d.mkdir(exist_ok=True); shutil.copy(src, d / 'FINAL.mp4')
    subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-ss', '0.3', '-i', str(src), '-frames:v', '1', '-q:v', '2', str(d / 'cover.jpg')], check=True)
    (d / 'caption.txt').write_text(f"{hook}\n\n" + '\n'.join(lines) + f"\n\n{q}\n\n{cta}\n\n{tags}\n\n=== PINNED COMMENT ===\n{pin}\n\n"
        f"=== POSTING NOTES ===\n- Account: {HANDLE[acc]} (check the account switcher). Day {day}, about {TIME[acc]}.\n- Cover: cover.jpg. AI label ON (Advanced settings).\n- Reply to comments in the first 30 minutes.\n", encoding='utf-8')
    plan.append((day, TIME[acc], HANDLE[acc], d.name)); print('ok', d.name)
order = list(TIME)
plan.sort(key=lambda p: (p[0], order.index([k for k, v in HANDLE.items() if v == p[2]][0])))
md = ['# Posting plan', '', 'One reel per account per day. Check the account switcher before every post.', '',
      '| Day | Time | Account | Folder | Caption |', '|---|---|---|---|---|']
md += [f'| {d} | {t} | {h} | `{f}/` | `{f}/caption.txt` |' for d, t, h, f in plan]
md += ['', '**Every post:** use cover.jpg, paste the caption (5 hashtags), AI label ON, reply to comments in the first 30 minutes.',
       'Bios: sofamoney.netlify.app · safekeytag.netlify.app · nextalkwalkie.netlify.app.',
       'After 24 hours, compare views and watch time with the fire engine reel (1,595 views, 8.0 s).']
(POSTS / 'POSTING-PLAN.md').write_text('\n'.join(md) + '\n', encoding='utf-8')
