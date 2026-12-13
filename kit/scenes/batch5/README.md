# Batch 5: five quick Sofa Money reels (saved for later, not rendered)

One scene, five stories: `?v=cake` (Is it cake?), `heli` (Helicopter on the roof), `shark` (Shark in the bath),
`sofa` (The angry sofa), `pawn` (POV: pawnshop). 9.5 s each, text + sounds, narrator line at 5.4 s (vo/ is made).
Simple shapes, low cost. Test frames: `test-frames.jpg`. Ideas list: `../../docs/ideas-50.md`.

To finish one (example: cake), when Mohammed needs videos:
1. `node tools/render.js "scenes/batch5?v=cake" video 0 9.5 out/b5-cake_video.mp4`
2. Write `audio.py` (not made yet): copy `scenes/sm-fit/audio.py`, use T={twist:3.0,scan:4.6,price:5.0,vo:5.4,end:7.9,total:9.5},
   add `vo/<v>.wav` at T.vo with voice=True, nightvision.wav at T.scan, cash.wav at T.price.
3. `tools/finish.py`, then caption (5 hashtags, AI label ON) and add to `posting/queue.json`.
