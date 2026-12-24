#!/usr/bin/env bash
# Rebuilds artifacts/video.mp4 and artifacts/poster.png from source. Needs only node (>=18) and ffmpeg.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p artifacts build
node src/music.mjs build/music.wav
node src/scene.mjs | ffmpeg -v error -y \
  -f rawvideo -pix_fmt rgb24 -s 1080x1080 -r 24 -i - \
  -i build/music.wav \
  -map 0:v -map 1:a \
  -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -profile:v high -tune animation \
  -c:a aac -b:a 192k -ar 44100 \
  -movflags +faststart -shortest artifacts/video.mp4
# poster: the finale (lit tree, sleigh crossing the moon)
ffmpeg -v error -y -ss 44.0 -i artifacts/video.mp4 -frames:v 1 -update 1 artifacts/poster.png
ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,pix_fmt,sample_rate,channels -of compact artifacts/video.mp4
