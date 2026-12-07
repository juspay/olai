# THE YOUTUBE PLUGIN'S NIX HALF — the yt-dlp it runs, as a knob, and the
# sandboxed check that the pin still takes every option the plugin passes.
#
# The pinned nixpkgs' yt-dlp, trimmed to what reading a video's metadata and
# captions needs. The plugin never downloads media, so ffmpeg (post-processing),
# AtomicParsley (thumbnail embedding) and rtmpdump (RTMP downloads) are left
# out. YouTube's JavaScript challenges need a runtime: nixpkgs defaults to deno,
# and this build uses olai's own bun instead (`pkgs.bun` is olai's, from
# nix/nixpkgs.nix's overlay), which the packaged olai already carries. yt-dlp
# enables only deno unless told otherwise, so every run passes
# `--js-runtimes bun` (`src/ytdlp/argv.ts`), and the check below proves the
# build finds it.
{ pkgs, ... }:
let
  ytDlp = pkgs.yt-dlp.override {
    ffmpegSupport = false;
    atomicparsleySupport = false;
    rtmpSupport = false;
    jsRuntime = pkgs.bun;
  };
  executable = "${ytDlp}/bin/yt-dlp";
in
{
  # THE BINARY THE TOOLS RUN. `file` kind: one executable. An empty value means
  # no downloader, and the tools refuse in words (`src/ytdlp/run.ts`). The
  # wrapper bakes this with `--set-default`, so the e2e harness can still hand
  # the plugin its stand-in, or nothing.
  knobs.OLAI_YT_DLP = {
    kind = "file";
    path = executable;
  };
  # Offline: `src/ytdlp/surface.check.ts` asks the pinned binary for its
  # version, its option list, a parse of the read argv with its JavaScript
  # runtime, and a caption run against a local metadata file.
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
