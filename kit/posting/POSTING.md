# Daily Instagram post + results report (set up 9 Dec, Mohammed said yes)

Runs every day at about 12:10 pm Irish time (lunch break; moved from 7:10 pm on 10 Dec). Instagram only: **Mohammed posts TikTok himself.**

## Each run
1. `git pull` the branch `claude/kind-edison-3nz8u7`, open `posting/queue.json`.
2. Take the first item with `posted: null` whose video is in `posting/videos/` and whose `caption` is set.
   None left: skip posting and say so in the report ("queue empty, make more videos").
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
