--!nonstrict
-- Bar widget: how many lines on olai's Now page need you. The data comes from
-- the `poll` service; this entry only draws it.

local env = require("./env.luau")

local now = noctalia.state.get("now")

local function hasAlarm(lines)
  for _, line in ipairs(lines) do
    if line.tone == "alarm" then
      return true
    end
  end
  return false
end

-- The page's own line under the heading, in short.
local function status()
  local state = now.state
  if state == "no-agent" then
    return "No agent is set up"
  elseif state == "pick" then
    return "Pick an agent for this page"
  elseif state == "reading" then
    return "Reading your lists…"
  elseif state == "updating" then
    return "Working…"
  elseif state == "failed" then
    return "Last update failed"
  elseif now.paused then
    return "Paused"
  end
  return "Up to date"
end

local function render()
  barWidget.setGlyph("inbox")
  if now == nil then
    barWidget.setText("")
    barWidget.setGlyphColor("on_surface")
    barWidget.setTooltip("Reading olai's Now page…")
  elseif not now.ok then
    barWidget.setText("!")
    barWidget.setGlyphColor("error")
    -- A tooltip row is one short key and value; a long sentence is cut. A
    -- version mismatch is said in full, one short row per fact.
    local detail = now.detail
    if detail ~= nil and detail.kind == "version" then
      barWidget.setTooltip({
        { "olai Now", "version differs" },
        { "olai prints", `version {tostring(detail.printed)}` },
        { "widget reads", `version {tostring(detail.reads)}` },
      })
    else
      barWidget.setTooltip({ { "olai Now", now.error } })
    end
  else
    barWidget.setText(now.count > 0 and tostring(now.count) or "")
    barWidget.setGlyphColor(hasAlarm(now.needsYou) and "error" or "on_surface")
    barWidget.setTooltip({
      { "Needs you", tostring(now.count) },
      { "Now page", status() },
      { "Click", "show Now" },
      { "Right click", "open in olai" },
    })
  end
end

noctalia.state.watch("now", function(value)
  now = value
  render()
end)

render()

-- Left click draws the Now page in a panel; right click opens olai itself.
function onClick()
  noctalia.togglePanel("olai/now:page")
end

function onRightClick()
  noctalia.runAsync({ env.open, env.url })
end
