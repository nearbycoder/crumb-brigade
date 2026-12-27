#!/bin/sh
# Convert individual ImageGen masters into browser textures. Keep alpha on all sprite sheets.
set -eu
cd "$(dirname "$0")/.."
out=docs/assets/art
mkdir -p "$out" docs/media
magick source/art/cover.png -strip -quality 94 -sampling-factor 4:4:4 -interlace Plane docs/media/cover.jpg
for image in feast order run soup pastry service road home crest gear party rivals bosses; do
    quality=90
    case "$image" in
        feast|home) quality=94;;
        crest|gear|party|rivals|bosses) quality=92;;
    esac
    magick "source/art/$image.png" -strip -quality "$quality" -define webp:method=6 "$out/$image.webp"
done
for scene in run soup pastry service road; do
    magick "source/art/$scene.png" -resize 256x128 -strip -quality 80 "$out/map-$scene.webp"
done
magick source/art/crest.png -resize 720x -strip -quality 88 "$out/bookplate.webp"
# Individual CSS icons use the same aligned cells as the game renderer.
i=0
for icon in crumbs spice heart book pot map swords bell shield; do
    magick source/art/kit.png -crop "418x418+$((i%3*418))+$((i/3*418))" +repage -resize 172x172 -strip -quality 93 "$out/$icon.webp"
    i=$((i+1))
done
i=0
for icon in pip pat jam pepper; do
    magick source/art/party.png -crop "627x627+$((i%2*627))+$((i/2*627))" +repage -resize 220x220 -strip -quality 93 "$out/$icon.webp"
    i=$((i+1))
done
magick source/art/party.png -crop 627x627+0+0 +repage -resize 180x180 -strip docs/icon.png
magick source/art/gear.png -crop 418x418+418+836 +repage -resize 240x240 -strip -quality 94 "$out/plate.webp"
magick source/art/gear.png -crop 418x418+0+836 +repage -resize 220x220 -strip -quality 94 "$out/recruit.webp"
magick source/art/rivals.png -crop 418x418+0+0 +repage -strip -quality 92 "$out/pea.webp"
magick source/art/bosses.png -crop 654x626+600+628 +repage -resize 340x340 -strip -quality 92 "$out/cloche.webp"
