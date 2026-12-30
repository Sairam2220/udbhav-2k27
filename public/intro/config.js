/* Everything you are likely to change is here. */
window.DOOMSDAY_CONFIG = {
  /* Where the Register Now button goes. Replace this placeholder with your real link. */
  REGISTER_URL: "/home",

  /* The second in the video at which he hits the ground. Open index.html?debug to tune it. */
  LANDING_TIMESTAMP: 2.04,

  VIDEO_SRC: "assets/doomsday.mp4",
  /* The video stays hidden until this time, so its first still frame never shows behind the ENTER screen. */
  FIRST_VISIBLE_TIME: 0.01,

  /* After the video ends: "hold" keeps its last frame, "poster" fades to POSTER_SRC. */
  END_MODE: "hold",
  /* Also used for reduced motion and if the video cannot play. */
  POSTER_SRC: "assets/final-frame.jpg",

  /* Size of the video file, and of the picture inside any black bars. */
  FRAME: { width: 1920, height: 804, pictureWidth: 1920, pictureHeight: 804 },
  /* What to keep in view when the screen is narrower than the video: [seconds, 0 = left ... 1 = right] */
  FOCUS: [[0, 0.63], [1.7, 0.62], [2.04, 0.53], [2.5, 0.482], [3.6, 0.492]],
  /* On upright phones the video fills this share of the height, leaving room for the title. 1 = all of it. */
  PORTRAIT_VIDEO_HEIGHT: 0.7,

  TITLE_SPEED: 1.5,        /* higher = faster title reveal */
  BUTTON_PAUSE: 0.5,       /* seconds between the title finishing and the button appearing */
  BACKGROUND_RINGS: 0.12   /* strength of the rune rings behind the title; 0 hides them */
};
