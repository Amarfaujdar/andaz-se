# Andaaz Se

*Dadi ke andaaz ko, agli peedhi tak.*

An AWS Winter Hacks project about capturing what a family cook says and does. Phase 2 adds private MP4 upload and timestamped speech. The private video workspace links timestamped speech, on-screen captions and optional visual observations to editable family recipes.

## Connected kitchen

Open [Family favourites](http://127.0.0.1:5173/#recipes), choose a sample, expand **Alexa preview** and press **Start over**. This works without AWS. For a saved recipe open **Choose a video**, then **Recent jobs**. Use **Kitchen sensors** to simulate a measurement. The cooking view includes a timer and remembers the current step in this tab. Earlier family quantities are suggestions from reviewed clips, never automatic measurements.

- [Alexa account linking and commands](alexa/README.md)
- [ESP32 scale and sensor simulator](iot/README.md)
- [Production sign-in, deployment and alarms](infrastructure/production/README.md)

## Run on Windows

For a fresh checkout, follow [Windows setup](docs/SETUP.md) first. Choose one command from the repository root.

| Mode | PowerShell command | Behaviour |
| --- | --- | --- |
| Local | `npm.cmd run dev` | Browser-only playback and sample recipes. No AWS calls. |
| Sydney | `npm.cmd run dev:aws` | Local development services with private S3 and standard Transcribe batch integration. Requires MongoDB and the existing `andaaz-team` CLI profile. |

Open [Andaaz Se](http://127.0.0.1:5173/). The [API readiness check](http://127.0.0.1:5000/api/health) checks the [worker](http://127.0.0.1:8000/docs) and database. It does not test cloud permissions. Stop the group with Ctrl+C before switching modes.

In Sydney mode, run `Get-Content -Raw backend/.env.token | Set-Clipboard` from a second PowerShell terminal. Use **Choose a video**, paste this session's development code, select the spoken language and use **Upload & transcribe** only with permission to process the clip. The code expires when the server stops. It is independent of AWS credentials.

When a transcript has timed words, choose **Draft recipe with Nova Lite** to send the words to Bedrock in Sydney. This separate action may incur charges. The app saves the draft with the job in MongoDB. If the request fails, the transcript remains available. For silent clips the worker reads visible captions locally.

**Team profile verification.** Browser upload, readback and deletion succeeded under `clips/`. Transcribe allowed a missing-job lookup. Bedrock denied both catalog and availability checks. Paid transcription and inference remain unverified on this profile.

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

## Review and cook

Open **Choose a video** and select a completed upload under **Recent jobs**. **Analyse visible actions** requests one multimodal Nova Lite analysis of up to eight frames. AWS charges may apply. Sampling may miss gestures. Check estimated counts against the video before entering confirmed quantities. Select the original MP4 with the same language to link playback.

Use **Edit recipe** or **Write recipe** to correct quantities, add visible actions, and save timestamped ingredients and steps. Saving replaces the job's recipe. Deleting the job also deletes its recipe. **Start cooking** walks through saved steps. **Compare recipes** shows two recipes from recent jobs side by side.
