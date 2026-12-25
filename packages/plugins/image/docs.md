# Images

olai gives each picture file a page of its own, and draws the picture at the size the file says, never wider than the column.[^suffixes]

## Pictures inside a document

Writing `![](art/shot.png)` in a document, which is a `.md` file, draws the picture file beside it. An `.svg` is drawn the same way, in an image element, which does not run any script inside it. A picture whose file is not there is replaced by a line saying `this picture could not be drawn: art/shot.png`. See [documents and kinds](../documents-and-kinds.md) for what a document may point at.

Capitals in a picture's suffix make no difference. A file named `art/SHOT.PNG` has a page of its own, the sidebar lists it, and `![](art/SHOT.PNG)` draws it in a document.

A picture replaced on disk is drawn again without a reload, on its own page, in a document, in a row's note and in an agent's reply.[^dot] A picture whose file goes is replaced by the `this picture could not be drawn:` line. When the file comes back, or arrives after the page was drawn, the picture is drawn.

## What an agent can do with it

No tool writes a picture.[^tools]

[^suffixes]: The suffixes olai claims are `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.avif`, `.bmp`, `.ico` and `.svg`, in any capitals.

[^dot]: Pictures in hidden folders: a picture in a folder whose name starts with a dot, such as `.attachments/shot.png`, is drawn, but it does not follow its file. These are folders olai does not look inside, so it does not know when the file changes.

[^tools]: Tools and a picture: `files_delete` refuses one, saying `olai only shows files of this kind and never writes one`. You can attach a picture to a conversation, up to 50 MB, except an `.svg` ([giving an agent work](../giving-an-agent-work.md)).
