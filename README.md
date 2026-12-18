# Andaaz Se

*Dadi ke andaaz ko, agli peedhi tak.*

An AWS Winter Hacks project about capturing what a family cook says and does. Phase 2 adds private MP4 upload and timestamped speech. Later phases will align the words with frames, gestures and cooking cues.

## Run on Windows

For a fresh checkout, follow [Windows setup](docs/SETUP.md) first. Choose one command from the repository root.

| Mode | PowerShell command | Behaviour |
| --- | --- | --- |
| Local | `npm.cmd run dev` | Browser-only playback and sample recipes. No AWS calls. |
| Sydney | `npm.cmd run dev:aws` | Local development services with private S3 and standard Transcribe batch integration. Requires MongoDB and the existing `andaaz` CLI profile. |

Open [Andaaz Se](http://127.0.0.1:5173/). The [API readiness check](http://127.0.0.1:5000/api/health) checks the [worker](http://127.0.0.1:8000/docs) and database. It does not test cloud permissions. Stop the group with Ctrl+C before switching modes.

In Sydney mode, run `Get-Content -Raw backend/.env.token | Set-Clipboard` from a second PowerShell terminal. Use **Choose a video**, paste this session's development code, select the spoken language and use **Upload & transcribe** only with permission to process the clip. The code expires when the server stops. It is independent of AWS credentials.

**Current verification.** The Sydney bucket exists. Both storage prefixes passed read, write and deletion checks. Chrome uploaded a synthetic MP4 with a signed POST. Server verification and cleanup passed. Sydney Transcribe completed a synthetic test. The identity lacks permission to delete the Transcribe job record. Upload signing checks Transcribe read access first. No family video or real transcript was used. See [AWS setup](docs/AWS_SETUP.md) before live use.

## Check the build

```powershell
npm.cmd test
npm.cmd run test:integration
npm.cmd run build
npm.cmd run smoke
npm.cmd run aws:check
```

The integration test uses a temporary local MongoDB database. Smoke checks need running services. Only `aws:check` in this list contacts AWS directly. It uses read-only checks and reports denied capabilities. No command provisions infrastructure.

## Project map

| Code | Responsibility |
| --- | --- |
| [frontend](frontend/) | React, Vite, Tailwind, private preview, direct form upload, polling and clickable word timestamps |
| [backend](backend/) | Express, AWS SDK v3, sign and check S3 objects, local family scope, persistent MongoDB jobs |
| [ai-worker](ai-worker/) | Python 3.12, FastAPI, Boto3, standard Transcribe jobs and Pydantic validation |

- [Progress and next steps](docs/PROGRESS.md)
- [Architecture and sequence](docs/ARCHITECTURE.md)
- [API contract](docs/API.md)
- [Database and future relationships](docs/DATABASE.md)
- [AI pipeline](docs/AI_PIPELINE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Landing page assets and prompts](docs/ASSETS.md)
