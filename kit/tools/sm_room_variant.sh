#!/usr/bin/env bash
# Make a new Sofa Money room-scan reel by re-rendering ONLY the parts that change (hook 0-3.8 s, punch 12.3-14.5 s)
# and splicing them into the already-rendered Friday video (same room, scan and end card). ~3x faster than a full render.
# Usage: tools/sm_room_variant.sh <v> [<v> ...]   e.g. tools/sm_room_variant.sh xmas concert
# Needs out/sm-room-friday_video.mp4 and out/sm-room-<v>_audio_raw.wav (scenes/sm-room/audio.py <v>).
cd "$(dirname "$0")/.." || exit 1
PY=.venv/bin/python; [ -x "$PY" ] || PY=.venv/Scripts/python
BASE=out/sm-room-friday_video.mp4
for v in "$@"; do
  [ -f "out/sm-room-$v-FINAL.mp4" ] && { echo "skip $v"; continue; }
  echo "== $v ($(date +%H:%M))"
  node tools/render.js "scenes/sm-room?v=$v" video 0 3.8 "out/smr-$v-a.mp4" < /dev/null > /dev/null 2>&1 || { echo "render failed: $v (hook)"; continue; }
  node tools/render.js "scenes/sm-room?v=$v" video 12.3 14.5 "out/smr-$v-c.mp4" < /dev/null > /dev/null 2>&1 || { echo "render failed: $v (punch)"; continue; }
  # frames at 30 fps: hook 0-113 (new), 114-368 (Friday), punch 369-434 (new), 435-end (Friday)
  ffmpeg -nostdin -loglevel error -y -i "out/smr-$v-a.mp4" -i "$BASE" -i "out/smr-$v-c.mp4" -filter_complex \
    "[1:v]trim=start_frame=114:end_frame=369,setpts=PTS-STARTPTS[b];[1:v]trim=start_frame=435,setpts=PTS-STARTPTS[d];[0:v][b][2:v][d]concat=n=4:v=1:a=0,format=yuv420p[v]" \
    -map "[v]" -r 30 -c:v libx264 -crf 16 -preset medium "out/sm-room-${v}_video.mp4" || { echo "splice failed: $v"; continue; }
  $PY tools/finish.py "out/sm-room-${v}_video.mp4" "out/sm-room-${v}_audio_raw.wav" "out/sm-room-$v-FINAL.mp4" < /dev/null 2>&1 | grep LUFS | tail -1
done
echo "== done ($(date +%H:%M))"
