#!/usr/bin/env bash
# Render + finish a list of reels in order, so the PC can be left on overnight.
# Each line of the queue file:  <name> <scene[?query]> <length_s> <audio_raw.wav> [tag_file 0|2|3]
#   e.g.  sm-train scenes/sm-toys?v=train 11.0 out/sm-train_audio_raw.wav
# Skips reels whose out/<name>-FINAL.mp4 already exists. With a tag file, joins out/p307-tag-<n>_video.mp4 + its audio
# on the end (30 fps, 48 kHz), then finish.py levels the whole thing to -14 LUFS.
# Usage: tools/render_queue.sh out/queue.txt
cd "$(dirname "$0")/.." || exit 1
PY=.venv/bin/python; [ -x "$PY" ] || PY=.venv/Scripts/python
while read -r name scene len audio tag; do
  [ -z "$name" ] || [ "${name:0:1}" = "#" ] && continue
  [ -f "out/$name-FINAL.mp4" ] && { echo "skip $name"; continue; }
  echo "== $name ($(date +%H:%M))"
  node tools/render.js "$scene" video 0 "$len" "out/${name}_video.mp4" < /dev/null > "out/${name}_render.log" 2>&1 || { echo "render failed: $name"; continue; }
  v="out/${name}_video.mp4"; a="$audio"
  if [ -n "$tag" ]; then
    ffmpeg -nostdin -loglevel error -y -i "$v" -i "out/p307-tag-${tag}_video.mp4" -filter_complex "[0:v]fps=30,format=yuv420p[a];[1:v]fps=30,format=yuv420p[b];[a][b]concat=n=2:v=1:a=0[v]" \
      -map "[v]" -c:v libx264 -crf 16 -preset medium "out/${name}_joined.mp4"
    ffmpeg -nostdin -loglevel error -y -i "$a" -i "out/p307-tag-${tag}_audio_raw.wav" -filter_complex "[0:a]aresample=48000,aformat=channel_layouts=stereo[a];[1:a]aresample=48000,aformat=channel_layouts=stereo[b];[a][b]concat=n=2:v=0:a=1[o]" \
      -map "[o]" "out/${name}_joined.wav"
    v="out/${name}_joined.mp4"; a="out/${name}_joined.wav"
  fi
  $PY tools/finish.py "$v" "$a" "out/$name-FINAL.mp4" < /dev/null 2>&1 | grep LUFS | tail -1
done < "$1"
echo "== queue done ($(date +%H:%M))"
