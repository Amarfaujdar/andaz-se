# Handoff · Andaaz Se

**2026-12-17 · Phase 2 implemented and verified locally. Cloud transcription verified. Job metadata cleanup remains outstanding.** Use Windows PowerShell in the existing repository. Keep one phase at a time. No automatic infrastructure creation, paid retries or fake AWS successes. Do not publish the development token scheme.

## 2026-12-18 · Silent clips

MP4s without audio skip transcription. Empty speech results trigger EXTRACTING. For spoken clips use Read on-screen recipe on a completed job. The Python worker samples up to 150 frames with OpenCV and RapidOCR on CPU. It groups English captions into a draft and cannot infer unwritten actions. Existing reviewed recipes remain attached to their original job in MongoDB. Recent jobs shows the recipe title. Refresh dependencies from ai-worker/requirements-dev.txt before running older environments.

Verified local OCR against an existing clip, reviewed recipe display and checklist in mobile-width Chrome, 36 unit tests, MongoDB integration, production build and live smoke checks. No new Transcribe or Bedrock invocation. Full gesture analysis remains future work.

## Decisions to preserve

- AWS uses the existing project-based signup account, CLI profile `andaaz`, and private `andaaz-se-bits100` bucket. All resources and SDK clients use Sydney `ap-southeast-2`. Set both region variables. The base model ID is `amazon.nova-lite-v1:0` with direct regional inference only. No cross-Region routing.
- Use `clips/<family>/<id>.mp4`, `results/<family>/<id>.json` and `andaaz-<id>` job names. Standard Transcribe batch uses the caller's own permissions. Omit deferred execution settings and any role ARN. Default language `hi-IN`, optional `en-IN`. Avoid global bucket listing or IAM role lookups.
- The existing account has real S3 object read/write access. Treat every user clip as private. All temporary S3 probes were deleted. Never log access codes, AWS credentials, signed forms, account IDs or transcript text.

## What works

| Phase | State |
| --- | --- |
| 1 | Complete. React/Vite, Express, FastAPI, local video preview and sample cookbook. |
| 2 | Code complete. Sydney authentication, checksum-bound presigned S3 POST, browser upload and progress, MongoDB jobs, standard Transcribe and validated word timestamps, direct Nova client. Live blockers below. |
| 3 | Next after reviewing access. FFmpeg, OpenCV sampling, multimodal visual analysis. |
| 4 | Align speech and actions, Strands agents, recipe validation. |
| 5 | Persistent family and account API, production authorisation, generalise the local job runner. |
| 6–9 | Complete frontend, cooking mode, comparisons, Alexa/IoT, deployment and monitoring. |

## How to continue

1. Check [local health](http://127.0.0.1:5173/api/health) before starting a duplicate process. Sydney development mode was running at handoff. Use `npm.cmd run dev` for offline preview or `npm.cmd run dev:aws` with local MongoDB. See [SETUP.md](SETUP.md) and [AWS_SETUP.md](AWS_SETUP.md).
2. `npm.cmd test` passed 32 tests (12 backend, 7 web, 13 Python). `npm.cmd run test:integration` passed against isolated local MongoDB, covering upload authorisation, duplicate processing, isolation, restart recovery, cached results, retries and deletion with test-only service doubles. Build, pip check, npm audit, Compose config and live smoke checks passed. Containers have not been run.
3. A real two-second test MP4 was inspected with MediaInfo and rejected with a one-second duration limit. Chrome verified a preview, invalid token rejection, authenticated history and the actual Transcribe denial before a signed upload. This denied flow sent no video. A separate S3-only check used synthetic media. Offline checks used the actual SDK signer with temporary test inputs and Botocore Stubber to validate standard batch requests and Hindi word timing.
4. The project was created in this workspace with Git on main. The native stack uses Node 24.18, npm 11, MongoDB 8.3, Python 3.12.16 under `.tools/python` and `ai-worker/.venv`. System Python is 3.14. Keep `.tools/python` while using this environment. FFmpeg and ffprobe still need a proper Phase 3 setup. AWS CLI v2 is now present. Do not commit local settings or session codes.

## Live results and unfinished work

- STS and GetBucketLocation worked in Sydney. Both prefixes passed writes, checksum verification, reads and deletion. Both browser preflights now pass. A signed Chrome POST returned 204, the media probe verified two seconds and the clip was removed. IAM Access Analyzer denied validation for the three policy drafts. **Policy was NOT validated — manual review required before attachment**.
- A fresh Sydney read check returned the expected missing-job error. The application then completed one authorised standard en-IN batch job from an 8.869-second synthetic clip. It returned 16 timestamped words. No denial cache exists. Both S3 deletes returned HTTP 204 and the local transcript was cleared. The job record remains in DELETING because transcribe:DeleteTranscriptionJob lacks an identity-based allow. AWS request ID 01780f44-a183-4b15-adc6-3287ef315640.
- Bedrock catalog and model availability calls were denied. The one explicitly approved Sydney direct Converse test, text only with one output token, returned HTTP 400 ValidationException. The retained diagnostic does not identify a more specific cause. No retry is authorised by that one-call approval. Keep the direct model ID. Revisit with a fresh approved test before using images.
- Once permission is available, retry Delete for job 4ee5a4d60502496782673635fbaba5cf in Recent jobs. Do not resubmit the clip. The existing approval covered one job.

## File map

- `backend/src/services/uploads.js` signs forms, verifies checksum and inspects ranged media reads. `jobs.js` manages the single-process runner, cache and failures. `worker.js` checks Sydney access and calls FastAPI. `routes/jobs.js` enforces the session code and family boundary. `models/ProcessingJob.js` defines indexes and embedded transcript.
- `ai-worker/app/routes.py`, `services/transcribe.py` and `schemas/transcription.py` handle protected worker requests, standard batch jobs and validation. `services/nova.py` contains the separate direct model client. `check_aws.py` performs diagnostics.
- `frontend/src/components/VideoPreview.jsx`, `Transcription.jsx` and `services/jobs.js` implement file selection, local playback, direct transfer, status and timestamp navigation. `scripts/dev-aws.js` rotates local session tokens. AWS settings are server-only.
- See [API](API.md), [architecture](ARCHITECTURE.md), [database](DATABASE.md), [AI pipeline](AI_PIPELINE.md) and [deployment](DEPLOYMENT.md) for current boundaries and later designs.
