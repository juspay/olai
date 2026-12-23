# Standing instructions: a row that runs at a time you choose

A standing instruction is a row that says what to do and when. At that time olai asks the row's own chat to do it, and records the answer.

## Write one and turn it on

1. Write a row whose title and note say what to do. An agent may write it for you.
2. Give the row the property `standing-when`, with one of the rules below.[^rules]
3. Press **Turn on** in the row's `•••` menu.[^on]

| `standing-when` | Runs |
| --- | --- |
| `every day at 08:00` | every day |
| `every weekday at 08:00` | Monday to Friday |
| `every week on monday at 08:00` | once a week |
| `every month on day 1 at 08:00` | once a month[^month] |

## What a run does

At each time, olai sends one message into the row's chat, with nobody typing. The agent reads your directory, changes nothing,[^reads] and reports what it did and why. olai writes one row under the instruction for each run, dated today, with the report as its note.[^row]

A chip beside the row's title says how it stands, such as `On · next Mon 08:00`.[^chip] **Pause** switches it off, and **Run now** runs it once.[^menu]

## When a run fails

A run that fails leaves a row marked **To do**, dated today, so it is on your agenda and in the count beside **Now**. Its title says why, such as `Failed: ended without a report`.[^fail] The third failure in a row switches the instruction off.

## What it does not do

A run cannot write anything but its report, cannot start because of an event such as a new mail, and cannot be stopped once it starts.[^shell]

[^rules]: The rule is forgiving about spelling: capitals and extra spaces are fine, `mon` means `monday`, and `8` or `8:30` mean `08:00` or `08:30`. The clock is 24-hour, and the time is the wall clock of the computer olai runs on. A time the clock skips runs at the next minute that exists, and a time it has twice runs once. Any other value is kept as you wrote it, and the chip says `Not a time olai knows`.

[^on]: Pressing **Turn on** gives the row a chat of its own that can read and change nothing, then writes `standing-on` with this computer's name and `standing-ran` with the time now, so earlier times do not run. A row that already has an ordinary chat is refused, because that chat can change your notes. With several agents installed, **Turn on** asks which one.

[^month]: A month without that day, such as the 31st in September, runs on its last day.

[^reads]: The run's chat can read the directory and call `standing_report`, the tool it ends with. Any other tool that changes something is refused, so an edit of a document or a new row fails and the files stay as they were.

[^row]: The run's row is titled with what the agent did. Its note holds the report and `Why:` with the reason. It then says when the run was due and ran, and that it changed nothing. A time missed while olai, chat or this plugin was off runs once when it is back, and the note says it was late and how many times it missed.

[^chip]: The chip says `Off`, `On · next Mon 08:00`, `Starting…` while the message waits for the chat, `Running…` while the agent works, `On study-desktop` for an instruction on another computer, or `Chat is off`. It adds ` · last run failed` while the newest run failed.

[^menu]: Pausing removes `standing-on`. **Run now** runs once without moving the next time, and is refused with `Turn it on first.` while the instruction is off, or `This instruction is already running.` One run goes at a time on a computer, in the order they fell due. An instruction on another computer runs only there, and **Turn on** moves it here.

[^fail]: The other reasons are `its chat has no conversation on this computer`, `did not start before its next time`, `chat was switched off while it ran` and `olai stopped while it ran`. A time that arrives while the agent is still working leaves a row `Skipped 08:00: the run from 07:00 was still going` instead.

[^shell]: The fence covers the tools olai gives the agent. An agent with file or shell tools of its own on the same computer can act outside olai's reach.

<details>
<summary>The four properties, and who may write each</summary>

| Property | What it holds | Who writes it |
| --- | --- | --- |
| `standing-when` | the rule | you, or an agent |
| `standing-on` | the name of the computer it runs on; absent while it is off | your press on the row |
| `standing-ran` | the time it was due when it last ran | olai |
| `standing-run` | on a run's row: `running`, `done`, `failed` or `skipped` | olai |

An agent's write of `standing-on`, `standing-ran` or `standing-run` through olai is refused, with a sentence saying who writes that key. Each run's commit is signed `standing` ([git.md](../git.md)).

</details>
