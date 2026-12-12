# The Noctalia plugin that shows olai's Now page in the bar, built for one olai:
# the four files in ./olai-now, and an env.luau beside them naming the olai
# binary that reads the page, the address it reads, and xdg-open for a click.
# Every entry `require`s env.luau by a path relative to itself, which Luau
# resolves through symlinks, so it is a real file in the same directory as the
# entries, never a link to one.
{ pkgs, olai, url }:
let
  env = pkgs.writeText "env.luau" ''
    return {
      olai = "${pkgs.lib.getExe olai}",
      url = "${url}",
      open = "${pkgs.xdg-utils}/bin/xdg-open",
    }
  '';
in
pkgs.runCommand "olai-noctalia"
{
  passthru = {
    # The manifest's own id and plugin API, for the module and the check.
    manifest = pkgs.lib.importTOML ./olai-now/plugin.toml;
  };
} ''
  mkdir $out
  cp ${./olai-now}/* $out/
  cp ${env} $out/env.luau
''
