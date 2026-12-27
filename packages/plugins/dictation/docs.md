# Dictation

Dictation types what you say into a chat message or an outline row. Click the microphone, talk, and each finished phrase is typed where the caret is.

## Talk instead of typing

1. Put the caret where the words should go: in the chat box, or in a row's title or note.[^where]
2. Click the microphone, or press `Cmd` + `D` (`Ctrl` + `D` off a Mac).[^key]
3. Talk. The words still being heard show beside the button, and each finished phrase is typed at the caret.[^phrase]
4. Click the microphone again to stop. Nothing is sent: **Send** still sends.[^stops]

In an outline, `Enter` moves to the next row and listening carries on there. `Escape`, or clicking away from the rows, stops it.[^rows]

![The chat box listening](../images/dictation/dictation-chat.png)

![An outline row listening](../images/dictation/dictation-outline.png)

## Where your voice goes

| Browser | Where speech is recognised |
| --- | --- |
| Chrome or Edge 139 and later, Firefox 160 and later, on a desktop | On this computer.[^pack] |
| Safari, or a browser that cannot do your language on the computer | On the browser maker's servers, and only after you click **Allow**.[^allow] |

![The line asking to Allow the maker's servers](../images/dictation/dictation-allow.png)

A **Dictation** group in **Preferences**, kept in this browser, says where speech is recognised here and holds **Use the browser maker's servers**, off at first.[^prefs]

## When the browser says no

One sentence beside the button says why, until you start again.[^refusals]

## What dictation cannot do

- There is no microphone on a touch screen: the phone's own keyboard has one.[^phone]
- Browsers give the microphone only to pages served over `https` or from `localhost`.
- It listens in the browser's own language.[^language]
- After a long silence the browser stops listening, and the button goes back to idle. olai does not start it again for you.
- `Cmd` + `Z` in the chat box cannot take back a dictated phrase.[^undo]

[^where]: The chat box's microphone sits beside **+**. An outline's sits at the bottom-right corner of the page, in view however far you scroll, and is drawn only while a row of that page is open for typing. Clicking it never takes the caret out of the row or the box.

[^key]: The key starts or stops dictation in the box or row that holds the caret, and does nothing when neither does. The palette's **Start or stop dictation** row does the same in the field the palette hands the caret back to. Opening the palette closes a row you were typing in, so there the row finds no field. Both exist only where the browser has speech recognition; elsewhere the key stays the browser's bookmark key.

[^phrase]: A phrase gets a space before it when the text before the caret does not already end in a space or an opening bracket or quote. Nothing else is added: no capital, no full stop. Before any words, the line reads `Listening…`.

[^stops]: Listening also stops when the field lets go of the caret: another control takes it, a page drawn inside this one does (an HTML file beside the chat), the row closes, or its page goes behind another tab. A click on empty space, the window going to the background, or the palette over the page leaves the caret in the chat box, so listening there carries on. Nothing is ever typed into a field you cannot see.

[^rows]: A phrase finished while the row you left is still saving lands in the row `Enter` opened, never in another one. What you dictate into a row is saved as typing is, so `Cmd` + `Z` after you leave the row takes it back.

[^pack]: Chrome may first have to download a speech pack once. The button then says so and offers **Download**, and starts listening when the pack is in. While a pack is still downloading, the button says that and starts nothing.

[^allow]: Chrome sends the audio to Google, Safari to Apple and Edge to Microsoft. Until you allow it, a click starts nothing and says where the audio would go. **Allow** remembers your answer in this browser and starts listening.

[^prefs]: The line reads, for example, `On this computer. Your voice does not leave it.`, or says why there is no microphone. The switch is the same answer **Allow** gives, and turning it off again stops audio leaving this computer from the next click on.

[^refusals]: The sentences:

    | The browser said | olai says |
    | --- | --- |
    | the microphone is not allowed | `The microphone is blocked for this site. Allow it from the icon at the left of the address bar. A page opened over plain http never gets it.` |
    | there is no microphone | `No microphone was found.` |
    | its speech service cannot be reached | `The browser couldn't reach its speech service.` |
    | the language is not supported | `This browser can't recognise speech in en-GB.`, naming your language |

    Silence, and a stop olai asked for, go quietly back to idle.

[^phone]: Dictation is offered only where the main pointer is not a finger, and in a browser that has speech recognition at all. Elsewhere no button is drawn in either place, and **Preferences** says why.

[^language]: The language is the one the browser reports for you, such as `en-GB`. There is no choice of language in olai.

[^undo]: Typing a phrase into the chat box replaces the box's text, which drops the browser's own undo for it. Delete the words instead. In an outline, `Cmd` + `Z` after you leave the row undoes the row's change as usual.
