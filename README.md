# Milo: speak Greek and Spanish

A personal, speaking-first course for travel and family. It installs on an iPhone from the browser and works offline.
Static files only. Progress stays on the device.

Live: https://jeaowj9.github.io/milo-languages/

- `src/content/el.txt`, `src/content/es.txt`: the whole course, one line per word, sentence, rule or conversation line. Edit these to change the course.
- `src/app/`: the app. `src/build/`: turns the course text into data, records the clips and builds the site.
- The `gh-pages` branch holds the built site that GitHub Pages serves. Don't edit it by hand.

## Conversation lines
`<:` is the other person, `>:` is the learner (`| what to say, in English` at the end). `<|:` or `>|:` adds an alternative to the line above: the app picks theirs at random, and the learner chooses their own. `<a:`, `<b:`, `>a:` and `>b:` play only after the first or second alternative.

Saved progress is keyed by the text of each word, pattern and question. If you reword one, add the old text to `RENAMED` in `src/app/js/course.js` so its history carries over.

## Changing the course
1. Edit `src/content/*.txt`. `python3 src/build/parse.py` checks it.
2. `python3 src/build/voice.py 0 1 record` records anything new, then `python3 src/build/voice.py 0 1 check` transcribes each clip and re-records ones that don't match. Needs `sherpa-onnx`, `piper-tts`, `scipy`, `soundfile`, `ffmpeg`, and the voice models named at the top of `voice.py` in the folder set by `VOICES`.
3. `python3 src/build/pack.py <folder>` builds the site into a checkout of the `gh-pages` branch. Commit and push that to publish.

Clips are cached in `src/work` and `src/mp3`, which aren't in the repository, so a fresh copy re-records everything.

Licences: see `src/app/LICENCES.txt`.
