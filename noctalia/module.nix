# The Noctalia half of the home-manager module: `services.olai.noctalia`
# installs the plugin that shows olai's Now page in Noctalia's bar (./olai-now,
# built by ./default.nix) into Noctalia's local plugin directory, names its bar
# widget, and reloads it when an activation changed its files. The flake's
# `homeManagerModules.default` imports this beside ../nix/home/module.nix,
# whose `services.olai.package`, `host` and `port` it reads.
#
# It does not write `plugins.enabled` or a bar's widget list. Noctalia merges
# the *.toml files in its config directory, and an array in a later file
# replaces the earlier one whole, so a list written here would switch off the
# user's other plugins or drop the rest of their bar.
{ config, lib, pkgs, ... }:
let
  cfg = config.services.olai.noctalia;
  olai = config.services.olai;

  plugin = import ./default.nix {
    inherit pkgs;
    olai = olai.package;
    inherit (cfg) url;
  };
  inherit (plugin.passthru.manifest) id;
  installed = "${config.xdg.dataHome}/noctalia/plugins/olai-now";
  # The plugin's store path when a running Noctalia last loaded it.
  record = "${config.xdg.stateHome}/olai/noctalia-plugin";

  # Noctalia keeps a plugin's code loaded until a file it watches changes, and
  # an activation only swaps the store path behind the link, which it cannot
  # see. So when the link points somewhere new, the plugin is switched off and
  # on again through Noctalia's own IPC. Its socket is
  # $XDG_RUNTIME_DIR/noctalia-$WAYLAND_DISPLAY.sock, and an activation over ssh
  # or at boot has no WAYLAND_DISPLAY, so each socket is tried until the shell
  # answers (Noctalia's launcher leaves a socket too, which does not).
  reload = pkgs.writeShellScript "olai-noctalia-reload" ''
    export PATH=${lib.makeBinPath [ pkgs.coreutils pkgs.gnugrep ]}
    noctalia=${lib.getExe cfg.package}

    target=$(readlink -f ${lib.escapeShellArg installed}) || exit 0
    [ "$(cat ${lib.escapeShellArg record} 2>/dev/null)" = "$target" ] && exit 0
    remember() {
      mkdir -p "$(dirname ${lib.escapeShellArg record})"
      printf '%s\n' "$target" > ${lib.escapeShellArg record}
    }

    runtime=''${XDG_RUNTIME_DIR:-/run/user/$(id -u)}
    sockets=""
    listed=""
    if [ -n "''${WAYLAND_DISPLAY:-}" ]; then
      listed=$(timeout 10 "$noctalia" msg plugins list 2>/dev/null)
    fi
    if [ -z "$listed" ]; then
      for socket in "$runtime"/noctalia-*.sock; do
        [ -S "$socket" ] || continue
        sockets=1
        display=''${socket##*/noctalia-}
        listed=$(WAYLAND_DISPLAY=''${display%.sock} timeout 10 "$noctalia" msg plugins list 2>/dev/null)
        if [ -n "$listed" ]; then
          export WAYLAND_DISPLAY=''${display%.sock}
          break
        fi
      done
    fi
    if [ -z "$listed" ]; then
      # No Noctalia running: it loads the new files when it starts. A socket
      # that did not answer leaves the record alone, so the next activation
      # tries again.
      [ -n "$sockets" ] || remember
      exit 0
    fi

    # Switched off in Noctalia: it reads the new files when switched on.
    if printf '%s\n' "$listed" | grep -q '^${id} \[[^]]*\] [^ ]* enabled'; then
      timeout 10 "$noctalia" msg plugins disable ${id} >/dev/null 2>&1
      if ! timeout 10 "$noctalia" msg plugins enable ${id} >/dev/null 2>&1; then
        sleep 1
        timeout 10 "$noctalia" msg plugins enable ${id} >/dev/null 2>&1
      fi
    fi
    remember
  '';
in
{
  options.services.olai.noctalia = {
    enable = lib.mkEnableOption "the Noctalia bar widget for olai's Now page";

    url = lib.mkOption {
      type = lib.types.str;
      default = "http://${olai.host}:${toString olai.port}";
      defaultText = lib.literalExpression
        ''"http://''${config.services.olai.host}:''${toString config.services.olai.port}"'';
      example = "http://127.0.0.1:7714";
      description = ''
        The olai the widget reads the Now page from, and opens on a click.
        `services.olai.package` reads it with `olai surface now read --url`.
      '';
    };

    package = lib.mkPackageOption pkgs "noctalia" {
      extraDescription = ''
        Its command line reloads the plugin after an activation changed it.
        Use the Noctalia your desktop runs.
      '';
    };
  };

  config = lib.mkIf cfg.enable {
    assertions = [{
      assertion = pkgs.stdenv.hostPlatform.isLinux;
      message = "services.olai.noctalia needs Linux: Noctalia is a Wayland shell.";
    }];

    # Noctalia's implicit `local` plugin source.
    xdg.dataFile."noctalia/plugins/olai-now".source = plugin;

    # A widget table merges with the user's own config; a bar names it as
    # `olai_now`.
    xdg.configFile."noctalia/olai-now.toml".text = ''
      [widget.olai_now]
      type = "${id}:count"
    '';

    # After the files are linked (lib.hm.dag.entryAfter [ "writeBoundary" ]).
    home.activation.olaiNoctaliaReload = {
      after = [ "writeBoundary" ];
      before = [ ];
      data = "${reload} || true";
    };
  };
}
