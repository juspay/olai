import { expect, test } from "bun:test"

import { videoOf } from "./target.ts"

const ZOO = "https://www.youtube.com/watch?v=jNQXAC9IVRw"

test("each accepted spelling names the video and the canonical watch URL", () => {
  const accepted: ReadonlyArray<readonly [string, string]> = [
    ["https://www.youtube.com/watch?v=jNQXAC9IVRw", ZOO],
    ["http://youtube.com/watch?v=jNQXAC9IVRw&t=4s&list=PL123", ZOO],
    ["https://m.youtube.com/watch?feature=share&v=jNQXAC9IVRw", ZOO],
    ["https://music.youtube.com/watch?v=jNQXAC9IVRw", ZOO],
    ["https://youtu.be/jNQXAC9IVRw", ZOO],
    ["https://youtu.be/jNQXAC9IVRw?si=abc&t=3", ZOO],
    ["https://www.youtube.com/shorts/jNQXAC9IVRw", ZOO],
    ["https://www.youtube.com/embed/jNQXAC9IVRw", ZOO],
    ["https://www.youtube.com/live/jNQXAC9IVRw", ZOO],
    ["HTTPS://WWW.YOUTUBE.COM/watch?v=jNQXAC9IVRw", ZOO],
    ["jNQXAC9IVRw", ZOO],
    ["  jNQXAC9IVRw\n", ZOO],
    ["a-b_c-d_e-f", "https://www.youtube.com/watch?v=a-b_c-d_e-f"],
  ]
  for (const [target, url] of accepted) expect([target, videoOf(target)]).toEqual([target, { id: url.slice(-11), url }])
})

test("each refused spelling names no video", () => {
  const refused: ReadonlyArray<string> = [
    "",
    "jNQXAC9IVR",
    "jNQXAC9IVRw1",
    "jNQXAC9IV/w",
    "www.youtube.com/watch?v=jNQXAC9IVRw",
    "youtu.be/jNQXAC9IVRw",
    "https://youtube.com.evil.example/watch?v=jNQXAC9IVRw",
    "https://evilyoutube.com/watch?v=jNQXAC9IVRw",
    "https://youtu.be.evil.example/jNQXAC9IVRw",
    "https://notyoutu.be/jNQXAC9IVRw",
    "https://youtube.com@evil.example/watch?v=jNQXAC9IVRw",
    "https://user:pass@www.youtube.com/watch?v=jNQXAC9IVRw",
    "https://evil.example/?u=https://www.youtube.com/watch?v=jNQXAC9IVRw",
    "https://vimeo.com/76979871",
    "http://127.0.0.1/watch?v=jNQXAC9IVRw",
    "http://localhost:7000/watch?v=jNQXAC9IVRw",
    "http://[::1]/watch?v=jNQXAC9IVRw",
    "ftp://www.youtube.com/watch?v=jNQXAC9IVRw",
    "file:///watch?v=jNQXAC9IVRw",
    "javascript:alert(1)//youtube.com/watch?v=jNQXAC9IVRw",
    "ytsearch:jNQXAC9IVRw",
    "https://www.youtube.com/watch?v=jNQXAC9IVR",
    "https://www.youtube.com/watch?v=jNQXAC9IVRw%00",
    "https://www.youtube.com/playlist?list=PL0123456789",
    "https://www.youtube.com/@jawed",
    "https://www.youtube.com/shorts/jNQXAC9IVRw/extra",
    "https://youtu.be/",
  ]
  for (const target of refused) expect([target, videoOf(target)]).toEqual([target, undefined])
})
