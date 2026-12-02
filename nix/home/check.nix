# Evaluate a sample `services.olai` configuration against the home-manager
# module without pulling home-manager itself: the options this module reads
# and writes are stubbed, then the resulting systemd / launchd config is
# asserted. Proves evaluation + the argv and supervisor knobs; does not
# prove a real home-manager activation or a live process.
{ pkgs, module }:
let
  inherit (pkgs) lib;

  # Minimal stand-ins for the home-manager options the module touches.
  stub = { lib, ... }: {
    options = {
      home.packages = lib.mkOption {
        type = lib.types.listOf lib.types.package;
        default = [ ];
      };
      home.homeDirectory = lib.mkOption {
        type = lib.types.str;
        default = "/home/alice";
      };
      systemd.user.services = lib.mkOption {
        type = lib.types.attrsOf lib.types.anything;
        default = { };
      };
      launchd.agents = lib.mkOption {
        type = lib.types.attrsOf lib.types.anything;
        default = { };
      };
      # The module refuses `environmentFile` on Darwin rather than dropping it,
      # so the check needs somewhere for that refusal to land.
      assertions = lib.mkOption {
        type = lib.types.listOf lib.types.unspecified;
        default = [ ];
      };
    };
  };

  # A throwaway package so this check does not wait on the real olai build.
  # The flake wires the real package via mkDefault; here we only care that
  # getExe lands in argv.
  fakeOlai = pkgs.writeShellScriptBin "olai" ''
    echo "fake olai — hm-module check only" >&2
    exit 1
  '';

  mkPkgs = { isLinux, isDarwin }: pkgs // {
    stdenv = pkgs.stdenv // {
      hostPlatform = pkgs.stdenv.hostPlatform // {
        inherit isLinux isDarwin;
      };
    };
  };

  evalFor = platform: settings: lib.evalModules {
    modules = [
      module
      stub
      {
        services.olai = {
          enable = true;
          package = fakeOlai;
          dataDir = "/home/alice/outlines";
          # host/port left at defaults so the asserts below pin them.
        } // settings;
      }
    ];
    specialArgs.pkgs = mkPkgs platform;
  };

  linux = evalFor { isLinux = true; isDarwin = false; } { };
  darwin = evalFor { isLinux = false; isDarwin = true; } { };

  linuxService = linux.config.systemd.user.services.olai;
  darwinAgent = darwin.config.launchd.agents.olai;
  exe = lib.getExe fakeOlai;

  # --- Linux (systemd) ---------------------------------------------------
  # ExecStart is one escaped string (`lib.escapeShellArgs`). hasInfix is a
  # regex match and refuses store-path contexts, so discard context on the
  # executable path before searching.
  execStart = linuxService.Service.ExecStart;
  exePlain = builtins.unsafeDiscardStringContext exe;
  execPlain = builtins.unsafeDiscardStringContext execStart;
  _linux =
    assert linuxService.Unit.Description == "olai web view";
    assert linuxService.Service.Restart == "always";
    assert linuxService.Service.RestartSec == "1s";
    # Effect runMain exits 130 on SIGTERM; without this, clean stops are failed.
    # Kept with Restart=always: a stray SIGTERM must come back, and a
    # systemctl stop must not land the unit in failed.
    assert linuxService.Service.SuccessExitStatus == 130;
    assert linuxService.Install.WantedBy == [ "default.target" ];
    assert lib.hasInfix exePlain execPlain;
    assert lib.hasInfix " web " execPlain;
    assert lib.hasInfix "/home/alice/outlines" execPlain;
    assert lib.hasInfix "--port 7714" execPlain;
    assert lib.hasInfix "--host 127.0.0.1" execPlain;
    # Policy is authored in the vault, never in supervisor argv.
    assert !(lib.hasInfix "--commit" execPlain);
    assert !(lib.hasInfix "--push" execPlain);
    assert !(lib.hasInfix "--plugins" execPlain);
    assert !(lib.hasInfix "--extra-plugins" execPlain);
    assert !(lib.hasInfix "--without-plugins" execPlain);
    assert linux.config.home.packages == [ fakeOlai ];
    # Logging policy also belongs in the vault.
    assert !(linuxService.Service ? Environment);
    # Darwin path must not fire on Linux.
    assert linux.config.launchd.agents == { };
    true;

  # --- only bootstrap and environment options remain ---------------------
  _removed =
    assert builtins.attrNames linux.options.services.olai ==
      [ "agents" "dataDir" "enable" "environmentFile" "host" "package" "port" ];
    true;

  # --- the environment agents inherit ------------------------------------
  # No EnvironmentFile unless one was named: an empty setting is not a file
  # systemd should be told to read.
  withEnvFile = evalFor { isLinux = true; isDarwin = false; }
    { environmentFile = "/home/alice/.config/olai/env"; };
  darwinEnvFile = evalFor { isLinux = false; isDarwin = true; }
    { environmentFile = "/home/alice/.config/olai/env"; };
  failed = evaluated:
    builtins.filter (a: !a.assertion) evaluated.config.assertions;
  _env =
    assert !(linuxService.Service ? EnvironmentFile);
    assert !(darwinAgent.config ? EnvironmentVariables);
    assert withEnvFile.config.systemd.user.services.olai.Service.EnvironmentFile
      == "/home/alice/.config/olai/env";
    # Nothing else moved: the file is an addition to the unit, not a rewrite,
    assert withEnvFile.config.systemd.user.services.olai.Service.Restart == "always";
    # ... and launchd, which has no such knob, REFUSES rather than dropping it.
    assert failed linux == [ ];
    assert failed darwin == [ ];
    assert builtins.length (failed darwinEnvFile) == 1;
    true;

  # --- an agent's own copy, on BOTH supervisors --------------------------
  # The one environment option macOS has: `environmentFile` is systemd's, so
  # without this there is no way under the module to point a Mac's olai at a
  # copy of your own — and on a machine agent-distro publishes nothing for,
  # no way to run these agents at all.
  seated = {
    OLAI_OPENCODE = "/home/alice/bin/opencode";
    # "" is that engine switched off, and it must survive as a set-but-empty
    # value rather than being dropped on the way to either supervisor.
    OLAI_CODEX = "";
  };
  linuxAgents = evalFor { isLinux = true; isDarwin = false; } { agents = seated; };
  darwinAgents = evalFor { isLinux = false; isDarwin = true; } { agents = seated; };
  strangerNames = evalFor { isLinux = true; isDarwin = false; }
    { agents = { OPENAI_API_KEY = "sk-nope"; }; };
  _agents =
    # Unset: neither supervisor is told anything, which is what the policy
    # assertions above read.
    assert !(linuxService.Service ? Environment);
    assert !(darwinAgent.config ? EnvironmentVariables);
    # systemd takes `NAME=value` lines, in the attrset's own (sorted) order.
    assert linuxAgents.config.systemd.user.services.olai.Service.Environment == [
      "OLAI_CODEX="
      "OLAI_OPENCODE=/home/alice/bin/opencode"
    ];
    # Nothing else moved: the environment is an addition to the unit.
    assert linuxAgents.config.systemd.user.services.olai.Service.Restart == "always";
    # launchd takes literal values, and gets the SAME pair, the empty one included.
    assert darwinAgents.config.launchd.agents.olai.config.EnvironmentVariables == seated;
    assert darwinAgents.config.launchd.agents.olai.config.RunAtLoad == true;
    assert failed linuxAgents == [ ];
    assert failed darwinAgents == [ ];
    # A name that is not olai's own is REFUSED rather than published: a plist
    # lives in the world-readable store.
    assert builtins.length (failed strangerNames) == 1;
    # ... and the sentence names what was refused.
    assert lib.hasInfix "OPENAI_API_KEY" (builtins.head (failed strangerNames)).message;
    true;

  # --- Darwin (launchd) --------------------------------------------------
  args = darwinAgent.config.ProgramArguments;
  _darwin =
    assert darwinAgent.enable == true;
    assert darwinAgent.config.RunAtLoad == true;
    # launchd.plist(5): SuccessfulExit=false restarts on a non-zero exit,
    # so a 130 (Effect's SIGTERM) already comes back. Crashed=true is the
    # signal-death arm.
    assert darwinAgent.config.KeepAlive.SuccessfulExit == false;
    assert darwinAgent.config.KeepAlive.Crashed == true;
    assert darwinAgent.config.StandardOutPath == "/home/alice/Library/Logs/olai.out.log";
    assert darwinAgent.config.StandardErrorPath == "/home/alice/Library/Logs/olai.err.log";
    assert args == [
      exe
      "web"
      "/home/alice/outlines"
      "--port"
      "7714"
      "--host"
      "127.0.0.1"
    ];
    assert darwin.config.home.packages == [ fakeOlai ];
    # Linux path must not fire on Darwin.
    assert darwin.config.systemd.user.services == { };
    true;
in
assert _linux;
assert _darwin;
assert _removed;
assert _env;
assert _agents;
pkgs.runCommand "olai-hm-module-check" { } ''
  echo "services.olai module evaluates (linux systemd + darwin launchd)"
  echo "  ... and policy options are absent from both supervisors"
  echo "  ... and environmentFile reaches the unit on Linux, and is refused on Darwin"
  echo "  ... and agents sets an engine's own variable on BOTH supervisors, empty included"
  echo "  ... and no other environment is set on either supervisor"
  touch $out
''
