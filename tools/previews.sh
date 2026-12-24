#!/bin/bash
# Render the loading images from the same scene, including its baked visibility atlas.
# Start Vite and install Playwright with Chromium before running this script.
set -eu
# Arguments: output, pixel width, pixel height, camera Y, target Y, gate height.
node tools/snap.cjs public/studio.webp 2700 1800 1.317 0.77 4.6
node tools/snap.cjs public/tablet.webp 1536 1920 1.637 1.074 5.038
node tools/snap.cjs public/portrait.webp 1080 2430 1.927 1.35 8.1225