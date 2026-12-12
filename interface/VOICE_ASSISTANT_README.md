# MATRYVEX Voice Assistant

The Voice Assistant is available from the left navigation after entering a role workspace.

## Current integrated capabilities
- Local typed Q&A using the built-in reference dataset for the eight MATRYVEX residues.
- Read-answer-aloud using the device/browser speech synthesis feature.
- Optional microphone capture through the browser SpeechRecognition API when available.
- UI locale selection follows the selected MATRYVEX language.

## Offline limitation
Typed Q&A works offline. The browser's microphone recognition API is not guaranteed to work offline and may send audio to a browser/vendor service. Speech synthesis uses the voices available to the device; only voices marked as local are preferred, but availability varies. This package does not contain offline recognition/TTS model packs for all 23 languages. Do not promise fully offline voice operation until platform-specific local models are installed and tested.

The current response engine is deterministic and uses local reference data; it is not a generative AI model.
