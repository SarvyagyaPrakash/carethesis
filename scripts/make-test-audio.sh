#!/usr/bin/env bash
# Makes a short English test recording with the Mac's built-in voice (no downloads needed).
set -euo pipefail
mkdir -p scripts/fixtures
say -o scripts/fixtures/hello-en.aiff "Hello. My head hurts and I have a mild fever since yesterday."
afconvert -f WAVE -d LEI16@16000 -c 1 scripts/fixtures/hello-en.aiff scripts/fixtures/hello-en.wav
rm scripts/fixtures/hello-en.aiff
echo "Created scripts/fixtures/hello-en.wav"
