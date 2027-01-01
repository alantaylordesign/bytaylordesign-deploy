# Hero video

The looping background video at the top of the home page.

| File | What it is |
| --- | --- |
| `hero2-crossfaded-1080-av1-44crf-30s.mp4` | The main video (AV1). Used by every browser that can play AV1. |
| `hero2-crossfaded-1080-vp9-40crf-30s.webm` | Backup (VP9), mostly for Safari on devices that can't play AV1. |
| `hero-poster2.jpg.webp` | Still image. Shown while the video loads, on phones, and to visitors who prefer reduced motion. |
| `hero-poster2.jpg` | Original of the still image. Not used on the site. |
| `output-1080-33crf-30s.webm` | Source for converting. 1080p, 60fps, 30 seconds, not looped. Not used on the site. |

## Converting the video

You need [ffmpeg](https://ffmpeg.org/) with SVT-AV1 and libvpx. On a Mac, `brew install ffmpeg`
includes both.

Run these from `assets/video`, in the same terminal window. Start with the loop settings, which both
videos share:

```sh
LOOP="
  [0:v]trim=start_frame=60,setpts=PTS-STARTPTS,fps=60,settb=1/60[main];
  [1:v]trim=end_frame=60,setpts=PTS-STARTPTS,fps=60,settb=1/60[start];
  [main][start]xfade=transition=fade:duration=1:offset=28,format=yuv420p[v]"
```

The video starts one second in, and its last second fades into the second that was skipped, so the
end matches the start and the loop has no visible jump. That's why the source goes in twice below,
and why a 30-second source makes a 29-second video.

### Main video (AV1)

Takes about a minute or less on a recent Mac.

```sh
ffmpeg -y -i output-1080-33crf-30s.webm -i output-1080-33crf-30s.webm \
  -filter_complex "$LOOP" -map "[v]" -an \
  -c:v libsvtav1 -preset 4 -crf 44 -g 300 -pix_fmt yuv420p10le -svtav1-params tune=0 \
  -movflags +faststart \
  hero2-crossfaded-1080-av1-44crf-30s.mp4
```

### Backup video (VP9)

Takes a few minutes. The first pass only studies the video, and the second one writes the file.

```sh
ffmpeg -y -i output-1080-33crf-30s.webm -i output-1080-33crf-30s.webm \
  -filter_complex "$LOOP" -map "[v]" -an \
  -c:v libvpx-vp9 -b:v 0 -crf 40 -g 300 -row-mt 1 -tile-columns 2 -threads 8 \
  -cpu-used 4 -pass 1 -f null /dev/null

ffmpeg -y -i output-1080-33crf-30s.webm -i output-1080-33crf-30s.webm \
  -filter_complex "$LOOP" -map "[v]" -an \
  -c:v libvpx-vp9 -b:v 0 -crf 40 -g 300 -row-mt 1 -tile-columns 2 -threads 8 \
  -cpu-used 1 -pass 2 \
  hero2-crossfaded-1080-vp9-40crf-30s.webm

rm ffmpeg2pass-0.log
```

## Changing the size or quality

Change `-crf` (in both passes for VP9). Lower means better quality and a bigger file. The two
formats use different scales, so the same number doesn't mean the same quality.

| AV1 `-crf` | Size | | VP9 `-crf` | Size |
| --- | --- | --- | --- | --- |
| 38 | 6.6 MB | | 36 | 8.1 MB |
| 44 (used now) | 4.6 MB | | 40 (used now) | 6.3 MB |
| 50 | 3.4 MB | | 44 | 5.0 MB |

Keep both at 1080p and 60fps, and check the result playing full width on a large screen. Problems
that don't show in a small preview or a still frame are easy to see there.

## Putting a new version on the site

Browsers keep these files for a year, so a changed video needs a new address. In `index.html`, either
raise the `?v=` number on the video's `<source>` or use a new filename.

Cloudflare Pages doesn't accept files over 25 MB, so keep larger originals out of this folder.
