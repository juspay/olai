--!nonstrict
-- Panel: olai's Now page drawn from `olai surface now read` version 5, which is
-- the page as olai draws it (website/docs/now-read.md): the widgets in their
-- seats and rows with each kind's own view, the line under the heading, the
-- lines each widget places with that widget's reason, Also waiting, and each
-- list's own part (the Agenda). A line opens where olai would open it: an
-- address inside olai on olai's page, an https:// one in the browser, anything
-- else not at all. A kind this reader does not know is skipped.

local env = require("./env.luau")

local now = noctalia.state.get("now")
local isOpen = false

-- The marks the page draws before a line; no tone, no mark.
local MARKS = {
  alarm = { glyph = "circle-filled", color = "error" },
  notice = { glyph = "point-filled", color = "primary" },
  quiet = { glyph = "circle", color = "on_surface_variant" },
}

-- The ink a day of the line wears, by its own shade.
local SHADE = {
  alarm = "error",
  accent = "primary",
  ink = "on_surface",
  muted = "on_surface_variant",
  rule = "outline",
}

local function targetOf(href)
  if type(href) ~= "string" then
    return nil
  elseif string.sub(href, 1, 1) == "/" then
    return env.url .. href
  elseif string.sub(href, 1, 8) == "https://" then
    return href
  end
  return nil
end

local function open(target)
  noctalia.runAsync({ env.open, target })
  panel.close()
end

-- An instant olai writes in UTC, as seconds since the epoch. Luau's
-- os.time(table) reads the table as UTC, which is exactly what olai writes.
local function epochOf(iso)
  if type(iso) ~= "string" then
    return nil
  end
  local y, mo, d, h, mi, se = string.match(iso, "^(%d%d%d%d)-(%d%d)-(%d%d)T(%d%d):(%d%d):(%d%d)")
  if y == nil then
    return nil
  end
  local offset = 0
  local sign, oh, om = string.match(iso, "([%+%-])(%d%d):(%d%d)$")
  if sign ~= nil and oh ~= nil and om ~= nil then
    offset = (tonumber(oh) or 0) * 3600 + (tonumber(om) or 0) * 60
    if sign == "-" then
      offset = -offset
    end
  end
  local at = os.time({
    year = tonumber(y),
    month = tonumber(mo),
    day = tonumber(d),
    hour = tonumber(h),
    min = tonumber(mi),
    sec = tonumber(se),
  })
  if at == nil then
    return nil
  end
  return at - offset
end

local function agoOf(iso)
  local at = epochOf(iso)
  if at == nil then
    return "just now"
  end
  local minutes = math.max(0, math.floor((os.time() - at) / 60))
  if minutes < 1 then
    return "just now"
  elseif minutes < 60 then
    return `{minutes}m ago`
  elseif minutes < 1440 then
    return `{math.floor(minutes / 60)}h ago`
  end
  return `{math.floor(minutes / 1440)}d ago`
end

-- The page's own words for the line under the heading (now-read.md).
local function stateWords()
  local state = now.state
  if state == "no-agent" then
    return "No agent is set up"
  elseif state == "pick" then
    return "Pick an agent for this page"
  elseif state == "reading" then
    return "Reading your lists…"
  elseif state == "updating" then
    local count = now.updating and now.updating.count or 0
    return `Working… reading {count} items`
  elseif state == "failed" then
    local said = now.failed and now.failed.said or "Could not update."
    local at = now.failed and epochOf(now.failed.at)
    if at == nil then
      return said
    end
    return `Could not update at {os.date("%H:%M", at)}. {said}`
  end
  if now.updated == nil then
    return "Not updated yet"
  end
  return `Updated {agoOf(now.updated.at)} · {now.updated.count} items`
end

local function caption(text, color)
  return ui.label({ text = text, fontSize = 11, fontWeight = "medium", color = color or "on_surface_variant" })
end

local function pill(text, color)
  return ui.label({ text = text, fontSize = 10, color = color or "on_surface_variant", maxLines = 1 })
end

-- One line as every widget and the Agenda draw it: its mark, its label, its
-- quieter words and source, its trail where it has one, the row's `when` and
-- `pill` on the line of time, and the reason under it where its widget gave one.
local function lineNode(key, line, opts)
  opts = opts or {}
  local mark = MARKS[line.tone]
  local words = {
    ui.label({
      text = line.label,
      fontSize = opts.large and 15 or nil,
      fontWeight = "medium",
      maxLines = 2,
    }),
  }
  local meta = {}
  if line.detail ~= nil and line.detail ~= "" then
    table.insert(meta, ui.label({
      text = line.detail,
      fontSize = 12,
      color = line.tone == "alarm" and "error" or "on_surface_variant",
      maxLines = 1,
    }))
  end
  if line.source ~= nil and line.source ~= "" then
    table.insert(meta, ui.label({ text = line.source, fontSize = 11, color = "on_surface_variant/0.8", maxLines = 1 }))
  end
  if opts.when ~= nil and opts.when ~= "" then
    table.insert(meta, pill(opts.when))
  end
  if opts.pill ~= nil and opts.pill ~= "" then
    table.insert(meta, pill(opts.pill, line.tone == "alarm" and "error" or "primary"))
  end
  table.insert(words, ui.row({ gap = 8, align = "center" }, meta))
  if line.trail ~= nil and line.trail ~= "" then
    table.insert(words, ui.label({ text = line.trail, fontSize = 11, color = "on_surface_variant", maxLines = 1 }))
  end
  if opts.why ~= nil then
    table.insert(words, ui.label({ text = opts.why, fontSize = 12, color = "on_surface_variant", maxLines = 3 }))
  end
  local target = targetOf(line.href)
  return ui.row({
    key = key,
    gap = 8,
    padding = 6,
    radius = 8,
    align = "start",
    onClick = target ~= nil and function()
      open(target)
    end or nil,
  }, {
    ui.glyph({
      name = mark and mark.glyph or "point",
      color = mark and mark.color or "on_surface_variant",
      size = 10,
      opacity = mark and 1 or 0,
    }),
    ui.column({ flexGrow = 1, gap = 1 }, words),
  })
end

-- `grow` widens a box to share a row; in the page's column it stays nil, so
-- a box is only as tall as its lines.
local function card(key, children, grow)
  return ui.column({
    key = key,
    flexGrow = grow,
    gap = 4,
    padding = 10,
    radius = 12,
    fill = "surface_container",
  }, children)
end

-- Each line a widget places, with that widget's own reason for it.
local function whyOf(widget)
  local reasons = {}
  for _, placed in ipairs(widget.placed or {}) do
    if placed.why ~= nil then
      reasons[placed.id] = placed.why
    end
  end
  return reasons
end

-- A row of the line of time: one day, its silence above it, its band, and what
-- it draws. `dayHref` opens a day's own page, where the page does that.
local function rungNodes(key, rung, dayHref)
  local nodes = {}
  if rung.band ~= nil then
    table.insert(nodes, caption(rung.band))
  end
  local quiet = rung.quiet
  if quiet ~= nil and quiet.label ~= nil then
    table.insert(nodes, ui.label({ text = quiet.label, fontSize = 10, color = "on_surface_variant/0.7" }))
  end
  local felt = rung.felt or {}
  local heading = { ui.label({
    text = felt.calendar or rung.date,
    fontSize = 12,
    fontWeight = "bold",
    color = SHADE[felt.shade] or "on_surface",
    -- How far the day has receded, as the page fades it.
    opacity = felt.fade,
  }) }
  if felt.distance ~= nil then
    table.insert(heading, pill(felt.distance))
  end
  local target = dayHref and targetOf(dayHref(rung.date))
  table.insert(nodes, ui.row({
    key = `{key}-day`,
    gap = 8,
    align = "center",
    onClick = target ~= nil and function()
      open(target)
    end or nil,
  }, heading))
  for n, row in ipairs(rung.rows or {}) do
    if row.kind == "now" then
      table.insert(nodes, ui.row({ key = `{key}-now`, gap = 6, align = "center" }, {
        ui.glyph({ name = "point-filled", color = "primary", size = 8 }),
        pill("now", "primary"),
      }))
    elseif row.kind == "item" and row.item ~= nil then
      table.insert(nodes, lineNode(`{key}-{n}`, row.item, { when = row.when, pill = row.pill }))
    end
  end
  return nodes
end

local function lineNodes(key, line, dayHref)
  local nodes = {}
  for n, rung in ipairs(line.rungs or {}) do
    for _, node in ipairs(rungNodes(`{key}-{n}`, rung, dayHref)) do
      table.insert(nodes, node)
    end
  end
  return nodes
end

-- The day: its chips beside the strip, the hours along it, and each pin at its
-- own hour, with now marked when the page's day is today.
local function drawDay(key, widget, grow)
  local view = widget.view
  local children = {
    ui.row({ align = "center", gap = 8 }, {
      ui.label({ text = view.title or "Today", fontWeight = "bold", flexGrow = 1 }),
      caption(view.today),
    }),
  }
  local chips = {}
  for n, chip in ipairs(view.chips or {}) do
    table.insert(chips, lineNode(`{key}-c{n}`, chip.item, { pill = chip.late }))
  end
  if #chips > 0 then
    table.insert(children, ui.column({ key = `{key}-chips`, gap = 1 }, chips))
  end
  local strip = {}
  local at = 0
  for n, hour in ipairs(view.hours or {}) do
    if hour.at > at then
      table.insert(strip, ui.spacer({ key = `{key}-s{n}`, flexGrow = hour.at - at }))
      at = hour.at
    end
    table.insert(strip, ui.label({ text = hour.label, fontSize = 10, color = "on_surface_variant" }))
  end
  if at < 1 then
    table.insert(strip, ui.spacer({ key = `{key}-send`, flexGrow = 1 - at }))
  end
  table.insert(children, ui.row({ key = `{key}-hours`, gap = 2, align = "center" }, strip))
  local clock = os.date("*t")
  local today = string.format("%04d-%02d-%02d", clock.year, clock.month, clock.day)
  local nowAt = nil
  if view.today == today and type(view.from) == "number" and type(view.to) == "number" and view.to > view.from then
    local minutes = clock.hour * 60 + clock.min
    local along = (minutes - view.from * 60) / ((view.to - view.from) * 60)
    if along >= 0 and along <= 1 then
      nowAt = along
    end
  end
  if nowAt ~= nil then
    table.insert(children, ui.row({ key = `{key}-now`, gap = 4, align = "center" }, {
      ui.spacer({ flexGrow = nowAt }),
      ui.glyph({ name = "point-filled", color = "primary", size = 8 }),
      pill("now", "primary"),
    }))
  end
  for n, pin in ipairs(view.pins or {}) do
    table.insert(children, ui.row({ key = `{key}-p{n}`, gap = 6, align = "center" }, {
      ui.spacer({ flexGrow = pin.at }),
      lineNode(`{key}-p{n}-line`, pin.item, { when = pin.time }),
    }))
  end
  return card(key, children, grow)
end

-- Each kind as olai's widgets package draws it, from the view the read hands on.
local DRAW = {
  headline = function(key, widget, grow)
    return ui.label({ key = key, text = widget.view.text or "", fontSize = 18, fontWeight = "bold", maxLines = 4, flexGrow = grow })
  end,
  focus = function(key, widget, grow)
    if widget.view.item == nil then
      return nil
    end
    local children = { caption(widget.view.cap or "First") }
    table.insert(children, lineNode(`{key}-1`, widget.view.item, { why = widget.view.why, large = true }))
    return card(key, children, grow)
  end,
  list = function(key, widget, grow)
    local children = {}
    if widget.view.title ~= nil then
      table.insert(children, ui.label({ text = widget.view.title, fontWeight = "bold" }))
    end
    for n, line in ipairs(widget.view.lines or {}) do
      if line.item ~= nil then
        table.insert(children, lineNode(`{key}-{n}`, line.item, { why = line.why }))
      end
    end
    return card(key, children, grow)
  end,
  day = function(key, widget, grow)
    return drawDay(key, widget, grow)
  end,
  timeline = function(key, widget, grow)
    local children = {}
    if widget.view.title ~= nil then
      table.insert(children, ui.label({ text = widget.view.title, fontWeight = "bold" }))
    end
    for _, node in ipairs(lineNodes(key, widget.view.line)) do
      table.insert(children, node)
    end
    return card(key, children, grow)
  end,
  tally = function(key, widget, grow)
    local tiles = {}
    for n, tile in ipairs(widget.view.tiles or {}) do
      table.insert(tiles, card(`{key}-{n}`, {
        ui.label({
          text = tostring(tile.count),
          fontSize = 22,
          fontWeight = "bold",
          color = tile.tone == "alarm" and "error" or "on_surface",
        }),
        caption(tile.caption),
      }, 1))
    end
    return ui.row({ key = key, gap = 8, flexGrow = grow }, tiles)
  end,
}

-- The page's seats: the top row, the main column's rows, then the side.
local function seatsOf(widgets)
  local top, main, side = {}, {}, {}
  local rows = {}
  for _, widget in ipairs(widgets) do
    if widget.seat == "top" then
      table.insert(top, widget)
    elseif widget.seat == "side" then
      table.insert(side, widget)
    else
      local row = widget.row or 0
      rows[row] = rows[row] or {}
      table.insert(rows[row], widget)
    end
  end
  local order = {}
  for row in pairs(rows) do
    table.insert(order, row)
  end
  table.sort(order)
  for _, row in ipairs(order) do
    table.insert(main, rows[row])
  end
  return top, main, side
end

local function boardNodes()
  local top, main, side = seatsOf(now.widgets or {})
  local nodes = {}
  local function drawn(widget, index, grow)
    local draw = DRAW[widget.kind]
    if draw == nil or type(widget.view) ~= "table" then
      return nil
    end
    return draw(`w{index}`, widget, grow)
  end
  for index, widget in ipairs(top) do
    local node = drawn(widget, index, nil)
    if node ~= nil then
      table.insert(nodes, node)
    end
  end
  for r, row in ipairs(main) do
    if #row == 1 then
      local node = drawn(row[1], `m{r}`, nil)
      if node ~= nil then
        table.insert(nodes, node)
      end
    else
      local cells = {}
      for c, widget in ipairs(row) do
        local node = drawn(widget, `m{r}-{c}`, 1)
        if node ~= nil then
          table.insert(cells, node)
        end
      end
      if #cells == 1 then
        table.insert(nodes, cells[1])
      elseif #cells > 1 then
        table.insert(nodes, ui.row({ key = `row{r}`, gap = 8, align = "stretch" }, cells))
      end
    end
  end
  for index, widget in ipairs(side) do
    local node = drawn(widget, `s{index}`, nil)
    if node ~= nil then
      table.insert(nodes, node)
    end
  end
  return nodes
end

local function waitingNodes()
  if #(now.waiting or {}) == 0 then
    return nil
  end
  local rows = {}
  for n, list in ipairs(now.waiting) do
    local target = targetOf(list.href)
    table.insert(rows, ui.row({
      key = `waiting-{n}`,
      gap = 8,
      align = "center",
      padding = 6,
      radius = 8,
      onClick = target ~= nil and function()
        open(target)
      end or nil,
    }, {
      ui.label({ text = list.source, fontSize = 12, fontWeight = "medium", flexGrow = 1 }),
      ui.label({ text = list.said, fontSize = 11, color = "on_surface_variant" }),
      ui.glyph({ name = "external-link", size = 12, color = "on_surface_variant", opacity = target and 1 or 0 }),
    }))
  end
  return ui.column({ key = "waiting", gap = 2 }, {
    caption("Also waiting"),
    ui.column({ gap = 1 }, rows),
  })
end

-- Each list that draws a part of its own: the Agenda's folded words and its
-- whole line of time, whose day headings open that day's page.
local function partNodes()
  local nodes = {}
  for p, part in ipairs(now.parts or {}) do
    local view = part.view or {}
    local heading = { ui.label({ text = part.source, fontWeight = "bold", flexGrow = 1 }) }
    local target = targetOf(part.href)
    table.insert(heading, ui.glyph({ name = "external-link", size = 12, color = "on_surface_variant", opacity = target and 1 or 0 }))
    local children = {
      ui.row({
        key = `part{p}-head`,
        gap = 8,
        align = "center",
        onClick = target ~= nil and function()
          open(target)
        end or nil,
      }, heading),
    }
    if view.said ~= nil then
      table.insert(children, ui.label({ text = view.said, fontSize = 11, color = "on_surface_variant" }))
    end
    if type(view.line) == "table" then
      local dayHref = function(date)
        return `/d/{date}`
      end
      for _, node in ipairs(lineNodes(`part{p}`, view.line, dayHref)) do
        table.insert(children, node)
      end
    end
    table.insert(nodes, card(`part{p}`, children))
  end
  return nodes
end

local function pageNodes()
  local nodes = boardNodes()
  local waiting = waitingNodes()
  if waiting ~= nil then
    table.insert(nodes, waiting)
  end
  for _, node in ipairs(partNodes()) do
    table.insert(nodes, node)
  end
  return nodes
end

local function bodyNodes()
  if now == nil then
    return { ui.label({ text = "Reading olai's Now page…", color = "on_surface_variant" }) }
  elseif not now.ok then
    return { ui.label({ text = now.error, color = "error" }) }
  end
  local nodes = pageNodes()
  if #nodes == 0 then
    return { ui.label({ text = "Nothing needs you right now.", color = "on_surface_variant" }) }
  end
  if now.nothing then
    table.insert(nodes, ui.label({ text = "Nothing needs you right now.", color = "on_surface_variant" }))
  end
  return { ui.scroll({ flexGrow = 1, gap = 12 }, nodes) }
end

local function render()
  local state = (now ~= nil and now.ok) and stateWords() or ""
  local children = {
    ui.row({ align = "center", gap = 8 }, {
      ui.column({ flexGrow = 1, gap = 2 }, {
        ui.label({ text = "Now", fontSize = 16, fontWeight = "bold" }),
        ui.label({ text = state, fontSize = 11, color = "on_surface_variant", visible = state ~= "" }),
      }),
      ui.button({
        text = "Open in olai",
        glyph = "external-link",
        variant = "ghost",
        controlSize = "sm",
        onClick = function()
          open(env.url)
        end,
      }),
    }),
  }
  for _, node in ipairs(bodyNodes()) do
    table.insert(children, node)
  end
  panel.render(ui.column({ flexGrow = 1, gap = 12 }, children))
end

noctalia.state.watch("now", function(value)
  now = value
  if isOpen then
    render()
  end
end)

function onOpen(_context)
  isOpen = true
  render()
end

function onClose()
  isOpen = false
end
