#!/usr/bin/env bash
# Downloads the original clip from Google Drive and makes an H.264 proxy Remotion can decode.
set -euo pipefail
cd "$(dirname "$0")/.."
ID="1On5sSCErC1UXUfCRos0VOJ_hkTLzkADp"
mkdir -p public
if [ ! -f public/source.mov ]; then
  curl -fSL -o public/source.mov "https://drive.usercontent.google.com/download?id=${ID}&export=download&confirm=t"
fi
# HEVC 60fps -> H.264 60fps, audio untouched apart from AAC re-encode
ffmpeg -v error -y -i public/source.mov -c:v libx264 -preset medium -crf 16 -pix_fmt yuv420p \
  -c:a aac -b:a 256k -movflags +faststart public/source.mp4
echo "public/source.mp4 ready"
