# Standing instructions: a row that runs at a time you choose

A standing instruction is a row of an outline that says what to do and when. This page says what olai reads on such a row so far.

| Property | What it holds |
| --- | --- |
| `standing-when` | when it runs: `every day at 08:00`, `every weekday at 08:00`, `every week on monday at 08:00` or `every month on day 1 at 08:00` |
| `standing-on` | the name of the computer it runs on |
| `standing-ran` | the time it last ran |
| `standing-run` | on a row a run leaves: `running`, `done`, `failed` or `skipped` |

Press **Turn on** in the row's `•••` menu to switch it on for this computer, and **Pause** to switch it off. A chip beside the row's title says how it stands, such as `On · next Mon 08:00`. At each time, olai asks the row's chat to do what the row says and writes a row under it with the answer.[^now]

## Who may write each property

Anyone may write `standing-when`, agents included. An agent's write of `standing-on`, `standing-ran` or `standing-run` is refused, with a sentence saying who writes that key.[^fence]

[^now]: Pressing **Turn on** gives the row a chat of its own that can read your notes and change nothing, then writes `standing-on` and `standing-ran`. A value of `standing-when` that is none of the four rules is kept as you wrote it, and the chip says `Not a time olai knows`.

[^fence]: `standing-on` is written by a person's press on the row. `standing-ran` and `standing-run` are written by olai's own run. The refusal applies to writes through olai; an agent with file tools of its own on the same computer is outside it.
