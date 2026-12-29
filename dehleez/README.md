# Dehleez: 3D walk-in site for a gym

A static sample site for a made-up neighbourhood gym. "Dehleez" (देहलीज़) is Hindi and Urdu for the doorstep. Scrolling walks you from the street, under a rising shutter, past the desk, through the hall and out to a yard.

## How it works
- `assets/js/site.js`: one number, how far you have scrolled, picks the film picture, raises the panels and moves the menu.
- `assets/film/`: the walk, rendered from a 3D model of the gym, wide for computers and tall for phones. `assets/js/film-worker.js` takes it apart once (mp4box.js 0.5.2, BSD licence). The method follows MotionSites' Walk-In skill (MIT licence).
- If a browser can't decode the film, or data saver or reduced motion is on, the site fades between still pictures. Try `?stills`.
- Every choice changes the panel or the picture in view. The last stop writes a message to copy. Nothing is sent.

## Placeholders
Name, fees, hours, coaches, address and phone. The weights are examples; a coach decides.
