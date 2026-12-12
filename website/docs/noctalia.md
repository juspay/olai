# Show the Now page in Noctalia's bar

On a Linux desktop running Noctalia, olai's Now page can sit in the bar: a count of what needs you, and the whole page one click away.[^needs]

## Install it with home-manager

1. Import olai's home-manager module, as [deploying.md](deploying.md) shows, and switch the widget on:

   ```nix
   services.olai.noctalia.enable = true;
   ```

   It reads the olai that `services.olai` runs, at the address that service listens on.[^url]
2. Switch the plugin on and put its widget, `olai_now`, in one of your bars, in Noctalia's own config file:[^lists]

   ```toml
   # ~/.config/noctalia/config.toml
   [plugins]
   enabled = ["olai/now"]

   [bar.default]
   end = ["olai_now", "tray", "clock"]
   ```

   If the plugin stays off, run `noctalia msg plugins enable olai/now`.[^state]

## Install it without home-manager

Build the plugin and link it into Noctalia's plugin directory, then do step 2 above.[^plain]

```sh
nix build github:juspay/olai#olai-noctalia -o ~/.local/share/noctalia/plugins/olai-now
```

## What the bar and the panel show

| Where | What you see |
| --- | --- |
| The bar | How many lines on the Now page need you, blank at none. The icon turns to Noctalia's error colour when one of them is urgent. |
| Its tooltip | The same count, and whether the page is up to date. |
| A click | A panel that draws the Now page: its widgets, **Also waiting**, and the Agenda.[^panel] |
| A right click | olai, in your browser. |
| A line in the panel | Opens where the page would open it: in olai, or a web address in your browser. |

The widget reads the page every 30 seconds and when the computer wakes up.[^read]

## When the bar shows `!`

The bar shows `!` when it could not read the page. Hover over it for the reason, or click it to see the whole sentence in the panel.

<details>
<summary>Every reason, and what to do</summary>

| The reason | What to do |
| --- | --- |
| `olai did not answer in time` | Check that olai is running at the address the widget reads. |
| `olai exited with status 1` | Run `olai surface now read --url http://127.0.0.1:7714` in a terminal to see why. |
| `olai did not print JSON` | The same command shows what olai printed. |
| `could not start olai` | Noctalia could not run the olai binary the widget was built with. Run your home-manager switch again. |
| `olai prints version 6; this widget reads 5` | The olai and the widget come from different olai releases. Update both to the same one. |

</details>

[^needs]: The widget needs Noctalia 5.6.0 or later, which loads plugin API 48. An older Noctalia ignores the plugin and logs that its plugin API is out of range.

[^url]: The widget's olai address is `services.olai.noctalia.url`, which defaults to `http://` followed by `services.olai.host` and `services.olai.port`. Set it to read another olai, such as `https://olai.example.com`. `services.olai.noctalia.package` is the Noctalia whose command line reloads the plugin after a switch changed it, so set it to the Noctalia your desktop runs.

[^lists]: Noctalia reads every file in its config directory, and a list in one file replaces the same list in another. So the module never writes `plugins.enabled` or a bar's widgets: they stay in your own config. A bar's list replaces Noctalia's default for that part of the bar, so name every widget you want there.

[^state]: Noctalia reads its own settings file, `~/.local/state/noctalia/settings.toml`, after the config directory. Once Noctalia has saved a `plugins.enabled` list there, that list replaces the one in `config.toml`, so the config edit alone leaves the plugin off. `noctalia msg plugins enable olai/now` adds the plugin to the saved list, and switches it on.

[^plain]: Built this way, the widget reads `http://127.0.0.1:7714`, and the widget table `olai_now` is yours to add to the config file: `[widget.olai_now]` with `type = "olai/now:count"`. Noctalia does not see a new build behind the link until you switch the plugin off and on, or restart Noctalia.

[^panel]: Noctalia's panels cannot show a web page, so the panel draws the page again with Noctalia's own controls. It skips a widget kind it does not know. A line's label is cut after two lines, and its other words after one. [What `olai surface now read` prints](now-read.md) lists everything the widget reads.

[^read]: Each read runs `olai surface now read`, which starts no update of the page and reads no list. The widget logs nothing it reads, because the lines on your Now page can come from your mail and calendar.
