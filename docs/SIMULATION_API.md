# Simulation API (draft v0)

**Status:** draft. Not frozen until Phase 3 ends. It will then become `simulation-backend/api/openapi.yaml`.

## Endpoints
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/simulations` | Submit a job (multipart: `netlist`, `files[]`, `config` JSON) |
| GET | `/api/v1/simulations/{job_id}` | Job status |
| GET | `/api/v1/simulations/{job_id}/results` | Download results |
| DELETE | `/api/v1/simulations/{job_id}` | Cancel |
| GET | `/api/v1/engines` | Available engines and versions |

## Submit
`config` example:
```json
{ "engine": "ngspice", "engine_version": "any", "project_id": "opaque", "correlation_id": "uuid", "timeout_s": 60 }
```
Response `202`: `{"job_id": "opaque-job-id", "status": "queued"}`

## Status
`{"job_id": "...", "status": "running", "progress": null, "created_at": "...", "error": null}`

States: `queued` → `running` → `succeeded` | `failed` | `cancelled` | `expired`.
`progress` stays `null` unless the engine reports it reliably.

## Results (open: Q6)
Candidate: a zip containing the engine's raw output, `log.txt` and `meta.json` (names, units, vectors, engine version). Choose between conversion to a Qucs dataset on the client or on the worker once the `AbstractSpiceKernel` call-graph is mapped.

## Errors
RFC 9457 problem+json. Codes: `invalid_netlist`, `quota_exceeded`, `limit_exceeded`, `engine_error`, `timeout`, `not_found`.

## Security
Bearer token (pluggable issuer). Server-side validation of file names (no paths), types and sizes. No `.control`/`shell`/`system`-style directives are passed through without filtering.
