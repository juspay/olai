# home-manager module for `olai web` (systemd user unit on Linux, launchd
# agent on macOS). The flake's `homeManagerModules.default` imports this and
# fills in `package`; nothing here names a store path.
{ config, lib, pkgs, ... }:
let
  cfg = config.services.olai;

  # The command is `../runtime.nix` — the same module the flake exposes as
  # `lib`, so this service and a container cannot drift; this file adds only
  # the supervisor.
  runtime = import ../runtime.nix { inherit lib; };

  webArgs = runtime.webArgs {
    package = cfg.package;
    inherit (cfg) dataDir host port;
  };
  # The names `agents` may carry: olai's own variables, and no others. A
  # launchd plist is in the world-readable store and a systemd unit's
  # `Environment=` shows in `systemctl show`, so a key or a stranger's
  # variable arriving here is refused rather than published.
  strangers = lib.filter (name: builtins.match "OLAI_[A-Z0-9_]+" name == null) (lib.attrNames cfg.agents);
in
{
  options.services.olai = {
    enable = lib.mkEnableOption "olai web view";

    package = lib.mkOption {
      type = lib.types.package;
      description = "The olai package to serve with.";
    };

    dataDir = lib.mkOption {
      # str, not path: these are the user's outlines. A path literal would
      # copy them into the read-only store and `web` would watch the copy.
      type = lib.types.str;
      example = lib.literalExpression ''"''${config.home.homeDirectory}/outlines"'';
      description = ''
        Directory of outlines to serve (*.olai and *.md, read recursively).
        Required — a user unit has no ambient home to fall back on.
      '';
    };

    host = lib.mkOption {
      type = lib.types.str;
      default = runtime.defaultHost;
      description = "Address to listen on. olai has no auth; keep this loopback (or behind Tailscale).";
    };

    agents = lib.mkOption {
      # str values, not packages: what an engine's variable names is the
      # PROGRAM to run (`<package>/bin/opencode`), and "" is that engine
      # switched off — neither of which a `package` can say.
      type = lib.types.attrsOf lib.types.str;
      default = { };
      example = lib.literalExpression ''
        {
          OLAI_OPENCODE = "''${pkgs.opencode}/bin/opencode";
          OLAI_CODEX = "";
        }
      '';
      description = ''
        Which copy of a coding agent this olai runs, as the engine's own
        variable: `OLAI_OPENCODE`, `OLAI_CODEX`, `OLAI_CLAUDE`, `OLAI_OMP`,
        `OLAI_PI`, `OLAI_AGY`. A path is that copy; the empty string switches that
        engine off; a variable left out means olai downloads the agent itself
        the first time a conversation with it starts.

        IT IS SET ON BOTH SUPERVISORS — a systemd unit's `Environment=` and a
        launchd plist's `EnvironmentVariables` — because on macOS it is the
        only way to name a copy of your own: `environmentFile` is systemd's
        and is refused there. On a machine agent-distro publishes nothing for
        (an Intel Mac today) it is the only way to run any of these agents at
        all.

        NOT A PLACE FOR SECRETS. A launchd plist is in the world-readable nix
        store, so a provider key belongs in `environmentFile` on Linux and
        nowhere here. Names other than olai's own `OLAI_*` variables are
        refused rather than passed on, and olai's own policy — logging,
        which plugins run — is the vault's, never a supervisor's environment
        (website/docs/settings.md).

        It is the unit's environment, so it reaches the agents olai spawns
        too: an agent olai seats is a child of this process and inherits what
        the SERVICE was given, never your login shell's.
      '';
    };

    environmentFile = lib.mkOption {
      # str, not path: a file of secrets copied into the world-readable nix
      # store is the one mistake this option exists to make easy to avoid.
      type = lib.types.nullOr lib.types.str;
      default = null;
      example = lib.literalExpression ''"''${config.home.homeDirectory}/.config/olai/env"'';
      description = ''
        A file of `NAME=value` lines systemd loads into the service's
        environment (systemd.exec(5) EnvironmentFile). Linux only.

        THE AGENTS OLAI SPAWNS INHERIT THIS PROCESS'S ENVIRONMENT, and nothing
        else — not your login shell's, not your profile's. An agent whose config
        reads a provider key out of the environment (opencode's
        `"apiKey": "{env:JUSPAY_API_KEY}"`) therefore finds it only if olai
        itself was started with it, and one that does not find it fails in the
        quietest way there is: the turn comes back successful with nothing in
        it. That is what this option is for, and website/docs/running.md says what the
        panel does when it happens anyway.

        Keep the file outside the nix store and readable only by you — it is
        read at start, so a change needs a restart.
      '';
    };

    port = lib.mkOption {
      type = lib.types.port;
      default = runtime.defaultPort;
      description = ''
        Port to listen on; 7714 ("olai" on a phone keypad) is
        `nix/runtime.nix`'s default. The CLI itself binds port 0 unless --port
        is given; this module always passes --port, so a user service does not
        wander.
      '';
    };

  };

  config = lib.mkIf cfg.enable {
    # launchd has no EnvironmentFile — its plist takes an attrset of literal
    # values, which is not a file and not a secret. So the option is refused
    # there rather than silently doing nothing, which is the failure it exists
    # to prevent one layer down.
    assertions = [
      {
        assertion = cfg.environmentFile == null || pkgs.stdenv.hostPlatform.isLinux;
        message = "services.olai.environmentFile is systemd-only; launchd has no equivalent.";
      }
      {
        assertion = strangers == [ ];
        message = "services.olai.agents takes an engine's own OLAI_* variable (OLAI_OPENCODE, OLAI_CODEX, OLAI_CLAUDE, OLAI_OMP, OLAI_PI, OLAI_AGY), a program path or \"\" for off; not: "
          + lib.concatStringsSep ", " strangers;
      }
    ];

    # Put the same binary the service runs on PATH, so a shell `olai web`
    # cannot skew from the unit it is meant to inspect.
    home.packages = [ cfg.package ];

    systemd.user.services = lib.mkIf pkgs.stdenv.hostPlatform.isLinux {
      olai = {
        Unit = {
          Description = "olai web view";
          After = [ "network.target" ];
        };
        Service = {
          ExecStart = lib.escapeShellArgs webArgs;
          # One policy, three knobs. Effect's runMain exits 130 on SIGTERM.
          # SuccessExitStatus=130 keeps systemctl stop out of failed.
          # Restart=always (not on-failure) is still the right answer to
          # every death that CAN kill this server: SIGKILL, the OOM killer,
          # a crash — a stray kill -TERM no longer can (the server catches
          # TERM and refuses any sender that is not its supervisor; only
          # uncatchable signals get through). The failure mode this knob
          # prevents is a dark ledger: on-failure does not restart a
          # successful exit, which is how two outside SIGTERMs left one
          # dark for hours
          # (https://github.com/juspay/oss.olai/blob/main/projects/olai/RCA/2026-08-20-olai-service-sigterm.md). systemd never
          # restarts a unit whose death was a systemd stop or restart
          # (man systemd.service, Restart=).
          Restart = "always";
          RestartSec = "1s";
          SuccessExitStatus = 130;

        } // lib.optionalAttrs (cfg.agents != { }) {
          # `Environment=NAME=` sets NAME to the empty string, which is how an
          # engine is switched off (systemd.exec(5)).
          Environment = lib.mapAttrsToList (name: value: "${name}=${value}") cfg.agents;
        } // lib.optionalAttrs (cfg.environmentFile != null) {
          EnvironmentFile = cfg.environmentFile;
        };
        Install = {
          WantedBy = [ "default.target" ];
        };
      };
    };

    launchd.agents = lib.mkIf pkgs.stdenv.hostPlatform.isDarwin {
      olai = {
        enable = true;
        config = {
          ProgramArguments = webArgs;
          RunAtLoad = true;
          # A 130 exit is non-zero, so SuccessfulExit=false already restarts
          # it — the Linux incident's case, without needing KeepAlive=true
          # (which would also restart a clean 0 that `olai web` never does;
          # it waits until interrupted). Crashed=true covers a signal death
          # that never became an exit status. launchctl bootout stays a
          # deliberate stop either way.
          KeepAlive = {
            SuccessfulExit = false;
            Crashed = true;
          };
          # launchd otherwise drops the process's output.
          StandardOutPath = "${config.home.homeDirectory}/Library/Logs/olai.out.log";
          StandardErrorPath = "${config.home.homeDirectory}/Library/Logs/olai.err.log";
        } // lib.optionalAttrs (cfg.agents != { }) {
          # The macOS half of `agents`: literal values in the plist, which is
          # what launchd takes and the reason this is the ONE environment
          # option both supervisors share.
          EnvironmentVariables = cfg.agents;
        };
      };
    };
  };
}
