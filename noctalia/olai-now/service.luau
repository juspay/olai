--!nonstrict
-- Reads olai's Now page and publishes it to the widget and panel as `now`: the
-- read's own value, version 5, with `ok` added, or `{ ok = false, error }`.
-- It is the page as olai draws it (website/docs/now-read.md): its widgets with
-- their seats, rows, views and reasons, the lines they place, what else waits,
-- each list's own part, and the line under the heading.
--
-- `olai surface now read` starts no update and reads no source, so polling it
-- is how olai documents following the page. Nothing it prints is logged: its
-- lines are your mail and calendar.

local env = require("./env.luau")

local POLL_MS = 30000
-- A field removed or changed in meaning moves the version; a reader skips a
-- widget kind it does not know, so a new kind is not a new version.
local VERSION = 5

local inFlight = false
local lastRevision = nil

local function fail(reason, detail)
  lastRevision = nil
  noctalia.state.set("now", { ok = false, error = reason, detail = detail })
end

local function read()
  if inFlight then
    return
  end
  inFlight = true
  -- `--url` from env.luau, which the build writes from the address it was
  -- given, so the widget reads the olai it was installed for.
  local argv = { env.olai, "surface", "now", "read", "--url", env.url }
  local started = noctalia.runAsync(argv, function(result)
    inFlight = false
    if result.timedOut then
      fail("olai did not answer in time")
      return
    end
    if result.exitCode ~= 0 then
      fail(`olai exited with status {result.exitCode}`)
      return
    end
    local value = noctalia.json.decode(result.stdout)
    if type(value) ~= "table" then
      fail("olai did not print JSON")
      return
    end
    if value.version ~= VERSION then
      fail(`olai prints version {tostring(value.version)}; this widget reads {VERSION}`, {
        kind = "version",
        printed = value.version,
        reads = VERSION,
      })
      return
    end
    -- `revision` changes when any other field does, and only then.
    if value.revision == lastRevision then
      return
    end
    lastRevision = value.revision
    value.ok = true
    noctalia.state.set("now", value)
  end)
  if not started then
    inFlight = false
    fail("could not start olai")
  end
end

noctalia.setUpdateInterval(POLL_MS)
read()

function update()
  read()
end

function onResume()
  read()
end
