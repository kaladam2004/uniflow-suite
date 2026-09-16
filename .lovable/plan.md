# Fix voice transcription timeout

## What will change
- Make the dedicated Smart UMS speech-to-text service the primary transcription path instead of waiting on a general Gemini chat request.
- Add strict per-request timeouts and a total deadline below the platform’s 150-second idle limit.
- Retry only temporary `429` and `5xx` failures with bounded backoff; surface terminal gateway errors clearly.
- Validate empty, oversized, or unsupported audio before sending it upstream.
- Keep direct Gemini only as a time-bounded fallback when the primary service has a temporary failure.
- Return a normal Tajik error response so a failed recording never causes a blank screen.

## Verification
- Deploy `voice-to-text` with its shared dependencies.
- Generate a short spoken test clip, transcribe it through the deployed function, and confirm a successful response.
- Confirm the preview build remains healthy.

## Technical details
- The current function can make three upstream calls without an abort deadline; one stalled call can consume the full 150-second function window before fallback runs.
- The replacement will reserve enough time for a fallback while ensuring every upstream fetch settles before the edge runtime timeout.
