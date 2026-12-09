#!/bin/bash
# usage: tools/render_parallel.sh <scale> <jobs> <out.mp4>
# Renders the timeline in <jobs> parallel chunks, concatenates them and muxes build/audio.wav.
set -e
cd "$(dirname "$0")/.."
SCALE=${1:-1}; JOBS=${2:-3}; OUT=${3:-build/omar_durian.mp4}
TOTAL=$(python3 -c "import json;t=json.load(open('web/timeline.json'));print(round(t['duration']*t['fps']))")
DIR=build/chunks_$SCALE; rm -rf $DIR; mkdir -p $DIR
PER=$(( (TOTAL + JOBS - 1) / JOBS ))
pids=()
for ((i=0;i<JOBS;i++)); do
  S=$((i*PER)); E=$(( (i+1)*PER )); [ $E -gt $TOTAL ] && E=$TOTAL
  node tools/render.mjs $DIR/part$i.mp4 $S $E --scale $SCALE > $DIR/log$i.txt 2>&1 &
  pids+=($!)
done
for p in "${pids[@]}"; do wait $p; done
: > $DIR/list.txt
for ((i=0;i<JOBS;i++)); do echo "file 'part$i.mp4'" >> $DIR/list.txt; done
ffmpeg -y -loglevel error -f concat -safe 0 -i $DIR/list.txt -c copy $DIR/video.mp4
ffmpeg -y -loglevel error -i $DIR/video.mp4 -i build/audio.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT"
echo "DONE $OUT"
