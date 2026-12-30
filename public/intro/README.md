# DOOMSDAY | UDBHAV 2k27 landing page

Unzip and open `index.html` to preview. To publish, upload the whole folder to any static host (GitHub Pages, Netlify, Vercel). No build step.

## Settings (`config.js`)

| Setting | What it does |
|---|---|
| `REGISTER_URL` | **Set this.** It is a placeholder (`#register`) for now. |
| `LANDING_TIMESTAMP` | Video time, in seconds, when the impact and title start. Measured: `2.04`. |
| `END_MODE` | `"hold"` keeps the last video frame, `"poster"` swaps in `assets/final-frame.jpg`. |
| `FOCUS` | Where Doom is across the picture over time, used to frame phones. |
| `PORTRAIT_VIDEO_HEIGHT` | Share of an upright phone screen the video fills. |
| `TITLE_SPEED`, `BUTTON_PAUSE` | Speed of the title reveal, and the pause before the button. |
| `BACKGROUND_RINGS` | Opacity of the rune rings behind the title. |

## Fine-tuning the landing moment

Open `index.html?debug` from the unzipped folder. Space plays or pauses, `,` and `.` step one frame, `R` restarts.
Add `&landing=2.3` to try another time without editing the file.
(Frame stepping does not work through `python -m http.server`, which cannot seek video.)

## Behaviour

- Silent: the audio track is removed from the bundled video, and the player is muted.
- The bundled video has its stray first frame and black bars removed, and its ending slows to a stop.
- The title is drawn in 3D once, then animated as images, so the reveal stays smooth on slower devices.
- If autoplay is blocked, an ENTER button appears.
- With "reduce motion" on, or if the video fails to load, the final screen is shown directly.
