# Recorded dialogue

LAST LIGHT combines edited human recordings with original synthetic English dialogue. The game displays English or Chinese subtitles. The finished takes are mono AAC with edited pauses, equalization, fades and level matching.

## Recorded speech

- BlueSiren. Three excerpts used for `lost.m4a`, `calling.m4a` and `trapped.m4a`. [Female voice sample: Talking, Fighting noises](https://freesound.org/people/BlueSiren/sounds/379301/).
- pyro13djt. One urgent evacuation take used for `evacuate.m4a`. [Get Out Of Here.wav](https://freesound.org/people/pyro13djt/sounds/331909/).

Both creators released their recordings under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

The lift, personnel terminal, switchboard and roof circuit use six edits of the unprocessed voice session performed by RICHERlandTV. The clips are `gap`, `doors`, `register`, `exchange`, `circuit` and `farewell`. LAST LIGHT selected phrases, edited pauses, combined takes for the terminal and roof, equalized, normalized and encoded them. The public-address and archive timbres are shaped by equalization during playback. These edited announcements are licensed under CC BY 4.0. [Things A Machine Might Say by RICHERlandTV](https://freesound.org/people/RICHERlandTV/sounds/705751/) · [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)

The reply behind Gary’s door uses HorathDrak’s recording `thank you.ogg`. The restored evacuation tape uses a single, trimmed take from GreasyPlastic’s voice session. Both were edited, equalized and encoded for the game. [HorathDrak’s recording](https://freesound.org/people/HorathDrak/sounds/449166/) · [GreasyPlastic’s performance](https://freesound.org/people/GreasyPlastic/sounds/790133/) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

## Synthetic performances

Gary, the West stairwell caller, the Clerk, the gramophone, gaze warnings and chapter guidance use fictional lines generated offline with stock voices. The game uses edited takes from [Qwen3-TTS 1.7B CustomVoice](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice) via the [MLX 4-bit conversion](https://huggingface.co/mlx-community/Qwen3-TTS-12Hz-1.7B-CustomVoice-4bit). The model is [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0). No voice cloning, impersonation, model weights or network speech service are used in the game.

- Ryan voices `keep-open`, `window`, `relay-run-en`, `relay-close-en`, `mourning-boiler-en`, `mourning-boiler3d-en` and `mourning-roof-en`.
- Vivian voices `return`, `clerk-return`, `clerk-listen`, `clerk-stay`, `mourning-turn-en` and `mourning-glance-en`.
- Serena voices `mourning-guide-en` and `mourning-breath-en`.

The historical Mandarin guide files in the source tree use [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M). Published builds play English audio in both interface languages. Nonverbal recordings are listed in the [sound credits](../../audio/CREDITS.md).
