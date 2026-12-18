# YTMusic TV View

A fullscreen TV-style player view for YouTube Music. It adds a TV button to the player bar and opens a fullscreen overlay with cover art, track information, playback controls, a progress bar, an "Up next" card and an animated background.

![YTMusic TV View](https://raw.githubusercontent.com/wertos97/ytmusic-tv/main/screenshots/classic.png)

## Features

- Fullscreen, TV-style player view for YouTube Music.
- Cover art, title and artist, with three layouts: **Classic** (cover left, text right), **Center** (cover above text) and **Right** (cover right, text left).
- Artwork keeps its real shape: square album art stays square and uncropped, 16:9 video art fills a 16:9 frame, and art-track thumbnails with a centered square cover are cropped cleanly to the square album art.
- Previous / play-pause / next controls, clickable progress bar and volume/mute OSD.
- **Up next** card during the last 15 seconds of a track.
- Animated background: **Aurora**, **Flow**, **Pulse** or **None**. Animations are lightweight (only transform and opacity, a few updates per second) and disabled under `prefers-reduced-motion`.
- Settings panel with layout, cover size, bottom edge offset, controls side and background animation. Settings are stored in `localStorage` under `ytv.settings.v1`.
- Clear states for playing, paused, last 15 seconds, ads, nothing playing, live streams and player errors.
- Keyboard shortcuts for playback, seeking, volume and settings.
- While the view is open, the YouTube Music page underneath is hidden from rendering, and playing music videos are temporarily lowered to the lowest video quality. Both are restored when the view closes.

## Screenshots

| Center layout with "Up next" | View settings |
|---|---|
| ![Center layout](https://raw.githubusercontent.com/wertos97/ytmusic-tv/main/screenshots/center.png) | ![View settings](https://raw.githubusercontent.com/wertos97/ytmusic-tv/main/screenshots/settings.png) |

## Settings

The settings panel opens with the sliders button in the top-right corner or the `S` key, and closes with `Esc`, the X or a click on the backdrop.

| Setting | Options | Default |
|---|---|---|
| Layout | Classic, Center, Right | Classic |
| Cover size | 70–140% of the default size | 100% |
| Bottom edge offset | 0–200 px; raises the progress bar, cover and "Up next" card | 0 px |
| Controls | Auto (opposite side from the info block), Left, Right | Auto |
| Background animation | None, Aurora, Flow, Pulse | Aurora |

## Shortcuts

| Key | Action |
|---|---|
| `Shift+F` | Open or close the TV view |
| `Space` | Play or pause |
| `←` / `→` | Seek 10 seconds |
| `Shift+←` / `Shift+→` | Previous / next track |
| `↑` / `↓` | Volume |
| `M` | Mute |
| `Esc` | Close the view or settings |
| `S` | Toggle view settings |
| `Tab` | Move through controls |

## Compatibility

- Firefox with [Violentmonkey](https://violentmonkey.github.io/). The script uses `@inject-into content` and `@grant none`; in content mode the YouTube Music player is read through `wrappedJSObject`.
- The player integration is isolated in a single adapter inside `ytmusic-tv.user.js`. If YouTube Music changes its internal player API, only that adapter needs updating.

## License

[MIT](LICENSE)
