# The Codex plugin's ACP adapter: one npm pin, and the wrapper olai spawns. It
# lives with the plugin because neither its release clock nor its platform
# layout is shared by the patched Claude/Pi adapter bundle.
#
# THE CODEX CLI IS NOT IN IT. The adapter's npm lockfile pulls in the native
# `@openai/codex-<platform>` package for this host; it is deleted after install
# and the build refuses if a `codex` program is left, and the wrapper sets no
# `CODEX_PATH`. The Codex this adapter drives is the one the engine hands it at
# spawn (`CODEX_PATH`, `../src/server.ts`): agent-distro's copy, fetched the
# first time a conversation with Codex starts, or the one `OLAI_CODEX` names.
{ lib, stdenv, buildNpmPackage, fetchFromGitHub, fetchpatch, makeWrapper, nodejs }:

let
  adapterVersion = "1.13.1";
  # The native package npm installs for each host, named in npm's platform
  # vocabulary: the one deleted below. An unsupported host fails at
  # evaluation rather than falling into another platform's branch.
  codexPlatforms = {
    "x86_64-linux" = "linux-x64";
    "aarch64-linux" = "linux-arm64";
    "x86_64-darwin" = "darwin-x64";
    "aarch64-darwin" = "darwin-arm64";
  };
  platform = codexPlatforms.${stdenv.hostPlatform.system};
in
buildNpmPackage {
  pname = "olai-codex-agent";
  version = adapterVersion;

  src = fetchFromGitHub {
    owner = "agentclientprotocol";
    repo = "codex-acp";
    rev = "v${adapterVersion}";
    hash = "sha256-lVsj8RqE8XwCblOBSk3B4Nckx4h1o1BHMRrmpkhrIEw=";
  };
  npmDepsHash = "sha256-jXXvfg2bPZlvkNBZUw3ptpoOy9wOcvl2B8J0HnpX79c=";

  # Upstream PR #441: a steer that loses the completion race leaves its
  # message with the host, which owns the next prompt and its completion.
  patches = [
    (fetchpatch {
      name = "codex-steering-idle-fallback.patch";
      url = "https://github.com/agentclientprotocol/codex-acp/commit/84bfbe8318400b139214e9aa51352585aae19368.patch";
      hash = "sha256-C8lIfgcbXXifUdrdvv29eMJMKAC7uyvHuBYtqGbcScM=";
    })
  ];
  doCheck = true;
  checkPhase = ''
    runHook preCheck
    cp ${./permission-mode.test.ts.in} src/__tests__/CodexACPAgent/olai-permission-mode.test.ts
    ./node_modules/.bin/vitest run src/__tests__/CodexACPAgent/steer-events.test.ts src/__tests__/CodexACPAgent/olai-permission-mode.test.ts
    runHook postCheck
  '';

  nativeBuildInputs = [ makeWrapper ];

  postInstall =
    let
      package = "$out/lib/node_modules/@agentclientprotocol/codex-acp";
      mods = "${package}/node_modules";
      adapter = "${package}/dist/index.js";
      native = "${mods}/@openai/codex-${platform}";
    in
    ''
      test -f "${adapter}"
      test -d "${native}"
      rm -r "${native}"
      if find "$out" -name codex -type f | grep -q .; then
        echo "a codex program is still inside the adapter:" >&2
        find "$out" -name codex -type f >&2
        exit 1
      fi
      makeWrapper ${nodejs}/bin/node "$out/bin/codex-acp" \
        --add-flags "${adapter}"
    '';

  meta = {
    description = "The Codex ACP adapter olai ships, without a Codex CLI of its own";
    homepage = "https://github.com/agentclientprotocol/codex-acp";
    mainProgram = "codex-acp";
    platforms = builtins.attrNames codexPlatforms;
  };
}
