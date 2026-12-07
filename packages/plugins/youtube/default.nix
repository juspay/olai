# THE YOUTUBE PLUGIN'S NIX HALF — the yt-dlp it runs, as a knob, and the
# sandboxed check that the pin still takes every option the plugin passes.
#
# The pinned nixpkgs' yt-dlp, trimmed to what reading a video's metadata and
# captions needs:
#
# - No JavaScript runtime. YouTube's JavaScript challenges guard media
#   formats, and this plugin never downloads media: a read and a caption run
#   both answered whole without one, by hand, against public videos. Every run
#   also passes `--no-js-runtimes` (`src/ytdlp/argv.ts`), so a yt-dlp of the
#   person's own behaves the same, and the check below proves the build finds
#   none.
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
