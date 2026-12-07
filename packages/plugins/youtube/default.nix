# THE YOUTUBE PLUGIN'S NIX HALF — the yt-dlp it runs, as a knob, and the
# sandboxed check that the pin still takes every option the plugin passes.
#
# The pinned nixpkgs' yt-dlp, trimmed to what reading a video's metadata and
# captions needs:
#
# - No JavaScript runtime. This plugin never downloads media, and a read and
#   a caption run both answered whole without one, by hand, against public
#   videos. Every run also passes `--no-js-runtimes` (`src/ytdlp/argv.ts`),
#   so a yt-dlp of the person's own behaves the same, and the check below
#   proves the build finds none.
#
#   The cost, in yt-dlp's own words: every read prints this warning, from
#   `extractor/youtube/_video.py` in the pinned 2026.07.04, whole:
#
#     No supported JavaScript runtime could be found. Only deno is enabled by
#     default; to use another runtime add  --js-runtimes RUNTIME[:PATH]  to
#     your command/config. YouTube extraction without a JS runtime has been
#     deprecated, and some formats may be missing. See
#     https://github.com/yt-dlp/yt-dlp/wiki/EJS  for details on installing one
#
#   So yt-dlp has announced that the way this plugin runs it is on its way
#   out, and a later pin may stop reading YouTube without a runtime. Reads
#   then fail with a sentence. The fix is a runtime: nixpkgs' default, deno,
#   about 300 MiB more, never bun (yt-dlp offers bun no sandbox), and adding
#   it is a person's choice.
# - No secret storage. yt-dlp uses it only to decrypt browser cookies, which
#   this plugin never reads.
# - No ffmpeg (post-processing), AtomicParsley (thumbnail embedding) or
#   rtmpdump (RTMP downloads).
{ pkgs, ... }:
let
  ytDlp = pkgs.yt-dlp.override {
    javascriptSupport = false;
    withSecretStorage = false;
    ffmpegSupport = false;
    atomicparsleySupport = false;
    rtmpSupport = false;
  };
  executable = "${ytDlp}/bin/yt-dlp";
in
{
  # THE BINARY THE TOOLS RUN. `file` kind: one absolute executable path. An
  # empty value means no downloader, and the tools refuse in words
  # (`src/ytdlp/run.ts`). The wrapper bakes this with `--set-default`, so the
  # e2e harness can still hand the plugin its stand-in, or nothing.
  knobs.OLAI_YT_DLP = {
    kind = "file";
    path = executable;
  };
  # Offline: `src/ytdlp/surface.check.ts` asks the pinned binary for its
  # version, its option list, a parse of the read argv with the JavaScript
  # runtimes it found, and a caption run against a local metadata file.
  checks = { tree }: {
    surface = pkgs.runCommand "olai-plugin-youtube-surface"
      {
        nativeBuildInputs = [ pkgs.bun ];
      } ''
      export HOME=$TMPDIR
      cd ${tree}
      bun packages/plugins/youtube/src/ytdlp/surface.check.ts ${executable}
      mkdir -p $out
      echo "${executable}" > $out/ok
    '';
  };
}
