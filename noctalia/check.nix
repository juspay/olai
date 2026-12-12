# `services.olai.noctalia` under stubbed home-manager options, and the plugin
# it installs, checked by the Noctalia in the pinned nixpkgs: its plugin lint,
# its supported plugin API range, and its config validator over the widget
# table the module writes plus a user's config that switches the plugin on and
# puts the widget in a bar (website/docs/noctalia.md). Proves evaluation, the
# installed files and the reload script's shell; not a running Noctalia.
{ pkgs }:
let
  inherit (pkgs) lib;
  noctalia = pkgs.noctalia;

  stub = { lib, ... }:
    let
      anything = lib.mkOption { type = lib.types.attrsOf lib.types.anything; default = { }; };
    in
    {
      options = {
        home.packages = lib.mkOption { type = lib.types.listOf lib.types.package; default = [ ]; };
        home.homeDirectory = lib.mkOption { type = lib.types.str; default = "/home/alice"; };
        home.activation = anything;
        xdg.dataHome = lib.mkOption { type = lib.types.str; default = "/home/alice/.local/share"; };
        xdg.stateHome = lib.mkOption { type = lib.types.str; default = "/home/alice/.local/state"; };
        xdg.dataFile = anything;
        xdg.configFile = anything;
        systemd.user.services = anything;
        launchd.agents = anything;
        assertions = lib.mkOption { type = lib.types.listOf lib.types.unspecified; default = [ ]; };
      };
    };

  # Stands in for olai: the check reads the path env.luau names, and never
  # runs it.
  fakeOlai = pkgs.writeShellScriptBin "olai" ''
    echo "fake olai: noctalia check only" >&2
    exit 1
  '';

  evalFor = isLinux: settings: lib.evalModules {
    modules = [
      ../nix/home/module.nix
      ./module.nix
      stub
      { services.olai = { package = fakeOlai; } // settings; }
    ];
    specialArgs.pkgs = pkgs // {
      stdenv = pkgs.stdenv // {
        hostPlatform = pkgs.stdenv.hostPlatform // { inherit isLinux; isDarwin = !isLinux; };
      };
    };
  };
  failed = evaluated: builtins.filter (a: !a.assertion) evaluated.config.assertions;

  on = evalFor true { noctalia.enable = true; };
  moved = evalFor true { port = 7800; noctalia.enable = true; };
  off = evalFor true { };
  darwin = evalFor false { noctalia.enable = true; };

  files = on.config.xdg;
  plugin = files.dataFile."noctalia/plugins/olai-now".source;
  widgetToml = files.configFile."noctalia/olai-now.toml".text;
  reload = on.config.home.activation.olaiNoctaliaReload;
  # The activation line is "<script> || true".
  reloadScript = builtins.head (lib.splitString " " reload.data);

  _module =
    # The widget reads the olai the service runs, at the service's address.
    assert on.config.services.olai.noctalia.url == "http://127.0.0.1:7714";
    assert moved.config.services.olai.noctalia.url == "http://127.0.0.1:7800";
    assert plugin.passthru.manifest.id == "olai/now";
    assert lib.hasInfix ''type = "olai/now:count"'' widgetToml;
    # It never writes an array Noctalia would let replace the user's own.
    assert !(lib.hasInfix "enabled" widgetToml);
    assert !(lib.hasInfix "[bar" widgetToml);
    assert reload.after == [ "writeBoundary" ];
    assert lib.hasSuffix " || true" reload.data;
    assert failed on == [ ];
    # Off by default, and nothing installed while it is.
    assert off.config.xdg.dataFile == { };
    assert off.config.home.activation == { };
    # Refused, not dropped, where there is no Wayland shell.
    assert builtins.length (failed darwin) == 1;
    true;

  # What a user writes to switch the plugin on and place the widget, as the
  # docs page shows it.
  userToml = pkgs.writeText "config.toml" ''
    [plugins]
    enabled = ["olai/now"]

    [bar.default]
    end = ["olai_now", "tray", "clock"]
  '';
in
assert _module;
pkgs.runCommand "olai-noctalia-check"
{
  nativeBuildInputs = [ noctalia pkgs.shellcheck ];
} ''
  export HOME=$TMPDIR
  noctalia --version

  # The plugin API this Noctalia loads, from its own source.
  api=${noctalia.src}/src/scripting/plugin_api.h
  value() { sed -n "s/.*constexpr std::uint32_t $1 = \(.*\);/\1/p" "$api"; }
  current=$(value kCurrentPluginApiVersion)
  case "$current" in [0-9]*) ;; *) current=$(value "$current") ;; esac
  oldest=$(value kOldestSupportedPluginApiVersion)
  wants=${toString plugin.passthru.manifest.plugin_api}
  # A header that changed shape reads as no number, which `[ -lt ]` would
  # treat as a failed comparison and pass.
  for n in "$oldest" "$current"; do
    case "$n" in "" | *[!0-9]*) echo "cannot read the plugin API range from $api" >&2; exit 1 ;; esac
  done
  echo "plugin API: the plugin declares $wants; Noctalia loads $oldest-$current"
  if [ "$wants" -lt "$oldest" ] || [ "$wants" -gt "$current" ]; then
    echo "Noctalia would refuse to load this plugin" >&2
    exit 1
  fi

  noctalia plugins lint ${plugin}

  grep -qF '"${fakeOlai}/bin/olai"' ${plugin}/env.luau
  grep -qF '"http://127.0.0.1:7714"' ${plugin}/env.luau

  mkdir -p data/noctalia/plugins config
  cp -r ${plugin} data/noctalia/plugins/olai-now
  cp ${pkgs.writeText "olai-now.toml" widgetToml} config/olai-now.toml
  cp ${userToml} config/config.toml
  report=$(XDG_DATA_HOME=$PWD/data noctalia config validate config 2>&1)
  echo "$report"
  case "$report" in
    *WARN*|*ERROR*) echo "the widget config does not validate cleanly" >&2; exit 1 ;;
  esac

  shellcheck ${reloadScript}
  touch $out
''
