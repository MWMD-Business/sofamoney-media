# Daily Instagram post + results report (set up 9 Dec, Mohammed said yes)

Runs every day at about 12:10 pm Irish time (lunch break; moved from 7:10 pm on 10 Dec). Instagram only: **Mohammed posts TikTok himself.**

## Each run
1. `git pull` the branch `claude/kind-edison-3nz8u7`, open `posting/queue.json`.
2. Take the first item with `posted: null` whose video is in `posting/videos/` and whose `caption` is set.
   None left: skip posting and say so in the report ("queue empty, make more videos").
   Skip items with `repost_after` set to a date that hasn't come yet. A repost whose date has come goes **first**,
   before the rest of the queue (so winners get pushed on time). Never post two videos on the same day.
3. Post it with Composio (Instagram account alias `sofamoney.official`, ig_user_id `40474593068798609`):
   - `INSTAGRAM_POST_IG_USER_MEDIA`: media_type `REELS`, `video_url`, `cover_url`, `caption`, share_to_feed true.
   - Wait until the container is ready (`INSTAGRAM_GET_POST_STATUS` with creation_id, status_code `FINISHED`, check every ~20 s, up to 5 min).
   - `INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH` with the creation_id.
   - Fill `posted` (date), `media_id`, `permalink` in queue.json, commit and push.
   - If anything fails, don't retry more than once; tell Mohammed what failed.
4. Message Mohammed straight away: "Posted <name> on Instagram: <link>. Please add the AI label now: ... > Edit > AI label."
5. Results report (short, plain words):
   - Instagram: `INSTAGRAM_GET_IG_USER_MEDIA` (ig_user_id `me`) with fields
     `id,caption,media_product_type,permalink,timestamp,like_count,comments_count,insights.metric(views,reach,saved,shares,total_interactions)`.
   - TikTok @sofamoney.official (public, no login): `GETANYAPI_TIKTOK_PROFILE_VIDEOS`
     {handle "sofamoney.official", max_cost_usd "0.02", return_fields "caption,views,likes,comments,shares,createdUtc"}.
   - Show the last 5 posts on each app (views, likes, comments, shares), what's working, and one clear call:
     keep going / switch things up (and to what).
   - Under 3 videos left in the queue: say so, so Mohammed can ask for more.
6. **Auto-manage what works (Mohammed, 14-15 Dec): every video gets judged, re-tested once, then pushed or dropped.**
   Do this every run, without asking. Keep the score in `posting/formats.md`.
   - Judge a video once it is **2+ days old** (Instagram views): **hit** = 1,000+ views, **flop** = under 300, in between = ok (leave it).
   - **Every hit and every flop gets one repost** to check it wasn't luck (only once: skip slugs ending in `-re`
     or ones that already have a `-re` copy). Add the copy to `queue.json` right after the last unposted item:
     slug `<slug>-re`, name `<name> (repost)`, `posted: null`, `repost_after` = original post date + 7 days, same `video_url`.
     - Make it look new: a **new first line** for the caption (a fresh hook, same rules: no Demo/Example/AI text,
       exactly 5 hashtags, no comment-bait unless the original had Mohammed's OK), and a **new cover** from a different
       strong frame (`ffmpeg -ss <time> -i posting/videos/<slug>.mp4 -frames:v 1 -q:v 2 posting/videos/<slug>-re.jpg`,
       text inside the 3:4 crop), `cover_url` pointing at it. Commit and push.
   - When a **repost** is 2+ days old, give the final verdict in `formats.md`:
     - repost under 300 views -> **dead**: never post it again, and add its format to "Avoid".
     - original was a hit and the repost got 600+ views -> **proven winner**: add its format to "Make more of this".
     - otherwise -> **ok**: no more reposts.
   - **Push the winners:** when fewer than 5 videos are left in the queue, or a new proven winner appears, tell Mohammed
     in the report which format to make more of, with 3 concrete new ideas in that format (viral formats, satisfying,
     a "wait for it" payoff, a big frame-0 hook that stops the scroll). New reels must follow `formats.md`.
   - Say it all in the report, in one line each: "<name>: hit, reposting on <date>", "<name>: flop, one more try on <date>",
     "<name>: dead, dropping it", "<name>: proven winner, making more like it".
