# YTMusic TV View

An unofficial userscript for Violentmonkey. It adds a fullscreen TV-style player view to YouTube Music: cover art with captions, playback controls, a progress bar, an "Up next" card during the last 15 seconds and an animated background. Layout, cover size, bottom offset and background animation can be changed in the settings panel.

This project is independent of Google and YouTube.

## Install from Greasy Fork

Install from [greasyfork.org/scripts/611216-ytmusic-tv-view](https://greasyfork.org/en/scripts/611216-ytmusic-tv-view). Installs from Greasy Fork update through Greasy Fork.

## Install from GitHub

Click [ytmusic-tv.user.js](https://raw.githubusercontent.com/wertos97/ytmusic-tv/main/ytmusic-tv.user.js) and confirm the installation in Violentmonkey or Tampermonkey. The script updates automatically from the GitHub repository.

Repository: [github.com/wertos97/ytmusic-tv](https://github.com/wertos97/ytmusic-tv).

## Install in Violentmonkey

1. Open the Violentmonkey panel and click `+` to add a new script.
2. Remove the sample content and paste the whole `ytmusic-tv.user.js` file.
3. Save the script (`Ctrl+S`).
4. Open or reload `https://music.youtube.com/`.
5. A small TV icon button appears near the right end of the player bar. Click it or press `Shift+F`.

The script uses `@inject-into content` and `@grant none`. Do not switch it to `page` mode: YouTube Music enforces Trusted Types, and in content mode the player is read through `wrappedJSObject` in Firefox. The script does not request any permissions and does not send data outside YouTube.

## Usage

The view covers the page but does not stop the music. When closed, YouTube Music returns to the state it was in before opening.

- The TV button above the player bar opens the view.
- `Shift+F` opens and closes the view.
- `Esc` closes the view (or the settings panel, if it is open). If fullscreen did not start automatically, press `F11`.
- By default the cover is in the bottom-left corner, with the title and artist to its right, bottom-aligned above the progress bar. A "Now playing" caption is not shown.
- The sliders button in the top-right corner or the `S` key opens **View settings**. You can choose the layout, cover size, bottom edge offset, controls side and background animation.
- The controls are on the right edge of the screen, and the X is in the top-right corner. Both appear when the mouse moves and disappear after about 3 seconds. The cover, captions and progress bar stay visible.
- The `Up next` card appears in the bottom-right corner above the progress bar only during the last 15 seconds of a track. It does not appear during ads, when nothing is playing, during live streams or when repeating a single track. In a narrow portrait window the card moves above the cover block so it does not overlap the controls.

### Shortcuts

| Key | Action |
|---|---|
| `Shift+F` | Open or close the TV view |
| `Space` | Play or pause |
| `←` `→` | Seek 10 seconds |
| `Shift+←` `Shift+→` | Previous or next track |
| `↑` `↓` | Volume |
| `M` | Mute |
| `Esc` | Close the view |
| `S` | Open or close view settings |
| `Tab` | Move through controls |

## View settings

The panel opens with the sliders button in the top-right corner or the `S` key; it closes with `Esc`, a click on the backdrop or the X in the panel. Settings are saved in the browser's `localStorage` under the key `ytv.settings.v1` and apply to this browser.

| Setting | Options |
|---|---|
| Layout | **Classic** (cover on the left, text on the right), **Center** (cover above text, centered), **Right** (cover on the right, text on the left) |
| Cover size | Slider 70–140% of the default size |
| Bottom edge offset | Slider 0–200 px (default 0) — raises the whole bottom interface (progress bar, cover with captions and "Up next" card), e.g. for TV overscan |
| Controls | **Auto** (opposite side from the info block), **Left**, **Right** |
| Background animation | **None**, **Aurora** (slow color blobs), **Flow** (drifting light band), **Pulse** (soft breathing glow) |

Background animations only move pre-rendered gradient layers with `transform` and `opacity`, updated a few times per second to keep GPU usage low, and are disabled with `prefers-reduced-motion`. In the center layout the "Up next" card moves to the top-right corner, and in the right layout — to the bottom-left, so it does not overlap the cover.

## View states

- **Playing**: cover and captions in the bottom-left corner, controls on the right edge, progress bar at the bottom.
- **Paused**: the same layout, with a play button instead of pause.
- **Last 15 seconds**: the "Up next" card appears in the bottom-right corner.
- **Ad**: a message instead of the controls, without pretending that music is playing.
- **No track**: a message and a button to return to YouTube Music.
- **Error**: a message, a `Try again` button and a hint about content mode.
- **Live**: no seek bar, with a `Live` label.

A track change does not show the `Connecting to player` screen. The previous cover and captions stay for a moment until YouTube Music provides the new track's metadata, then fade into the new ones.

## Troubleshooting

**There is no TV button.**
Check that the script is enabled for `music.youtube.com` and reload the page. In the Firefox console, log entries from the script start with `[YTV]`.

**The view shows `Cannot read the player`.**
Reload the YouTube Music page. Make sure the script runs in `content` mode, not `page` mode. If the error keeps coming back, YouTube may have changed the player's internal API. The adapter is in one place in the file, so the fix is usually small.

**Fullscreen does not start.**
Firefox requires a user gesture. The view requests fullscreen itself when opened. If the browser refuses, press `F11`. The view also works as an overlay on the window without fullscreen.

**The "Up next" card does not appear.**
It only appears during the last 15 seconds of playback. Check that repeat-one is not enabled, that no ad is playing and that the track is not a live stream.

**The cover is cropped.**
YouTube Music usually provides a 16:9 image, and the TV view crops it to a square. This is intentional to keep a layout similar to TV music players.

## Preview without YouTube

The `preview` folder contains a harness with a mock player. It does not require YouTube or Violentmonkey.

```powershell
cd ytmusic-tv
python -m http.server 8777
```

Open `http://127.0.0.1:8777/preview/harness.html`. The top of the page has size buttons (`1920 x 1080`, `1280 x 720`, `900 x 600`, `600 x 800`) and state buttons (`Playing`, `Paused`, `Last 15 s`, `Repeat one`, `Ad`, `No track`, `Error`, `Live`).

If you change files and want to make sure the browser does not use old versions, run `python preview/server.py` and open `http://127.0.0.1:8778/preview/harness.html`. That server sends `Cache-Control: no-store`.

The harness loads the exact same `ytmusic-tv.user.js` file and the same CSS, only with a mock instead of the YouTube adapter. `preview/frame.html` opens the view alone in an iframe.

## Syntax check

```powershell
node --check ytmusic-tv/ytmusic-tv.user.js
node --check ytmusic-tv/preview/mock-adapter.js
```

## Files

| File | Role |
|---|---|
| `ytmusic-tv.user.js` | The whole product: metadata, CSS, view, YouTube Music adapter |
| `preview/harness.html` | Preview with size and state selection |
| `preview/frame.html` | The view alone in an iframe, used by the harness |
| `preview/mock-adapter.js` | Mock player and queue |
| `preview/server.py` | No-cache preview server, optional |

## Limitations

- No full queue list, lyrics, search or visualizer.
- Installs from GitHub update automatically. If you paste the file manually into Violentmonkey, paste it again after a change and reload the page.
- The design targets landscape screens. In portrait and very short windows the layout switches to a single column, and at extremely low heights the cover is hidden so the "Up next" card does not overlap the controls.
- YouTube Music may change its internal API. All access goes through the adapter, so a change does not require rewriting the interface.

Version: `0.8.2`.
