#!/bin/bash
# TikTok intro: 4 clips from finished reels (2.25 s each) with overlays, then the end card (3 s). Run from kit/.
set -e
ffmpeg -loglevel error -y \
 -ss 3.5 -t 2.25 -i out/Glass-Sofa-FINAL.mp4 -ss 6.3 -t 2.25 -i out/Under-The-Floorboard-FINAL.mp4 \
 -ss 7.0 -t 2.25 -i out/Glass-House-FINAL.mp4 -ss 2.0 -t 2.25 -i out/Infinite-Sofa-FINAL.mp4 \
 -loop 1 -t 3 -i out/tt_end.png -i out/tt_ov0.png -i out/tt_ov1.png -i out/tt_ov2.png -i out/tt_ov3.png \
 -filter_complex "\
[0:v]fps=30,scale=1080:1920,setsar=1[a0];[a0][5:v]overlay=0:0,setpts=PTS-STARTPTS[v0];\
[1:v]fps=30,scale=1080:1920,setsar=1[a1];[a1][6:v]overlay=0:0,setpts=PTS-STARTPTS[v1];\
[2:v]fps=30,scale=1080:1920,setsar=1[a2];[a2][7:v]overlay=0:0,setpts=PTS-STARTPTS[v2];\
[3:v]fps=30,scale=1080:1920,setsar=1,split[s3][b3];[b3]crop=520:80:280:1485,boxblur=14:2[bl3];[s3][bl3]overlay=280:1485[a3];[a3][8:v]overlay=0:0,setpts=PTS-STARTPTS[v3];\
[4:v]fps=30,scale=1080:1920,setsar=1,format=yuv420p,zoompan=z='1.12-0.12*min(on/12\,1)':d=1:s=1080x1920:fps=30[v4];\
[v0][v1][v2][v3][v4]concat=n=5:v=1[v]" -map "[v]" -c:v libx264 -crf 16 -pix_fmt yuv420p -r 30 out/tt-intro_video.mp4
