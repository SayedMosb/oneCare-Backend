# OncoCare Backend

REST API starter for the OncoCare prototype, built with Node.js, Express and MongoDB/Mongoose.

## Setup

1. Install Node.js LTS and MongoDB Community Server. MongoDB Compass is a GUI client; it does not replace the database server.
2. Copy `.env.example` to `.env` and set strong random secrets.
3. Run `npm install`.
4. Ensure MongoDB service is running at `mongodb://127.0.0.1:27017`.
5. Run `npm run dev`.
6. Check `GET http://localhost:4000/api/health`.

## Main endpoints

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout` (Bearer token)
- `GET /api/auth/me` (Bearer token)
- `GET|PUT /api/patient/profile` (patient token)
- `PATCH /api/patient/profile/onboarding/:step`
- `POST /api/relations/doctor-requests`
- `POST /api/relations/caregiver-invitations`
- `GET /api/relations/mine`
- `PATCH /api/relations/:id/respond`
- `GET /api/care/dashboard` (patient token)
- `GET|POST /api/care/{treatments,medications,medicationLogs,appointments,symptoms,records,notes}`
- `PATCH|DELETE /api/care/:resource/:id`
- `GET /api/care/notifications`
- `PATCH /api/care/notifications/:id/read`
- `GET|POST /api/care/messages`

## Example registration

```json
{
  "firstName": "Demo",
  "lastName": "Patient",
  "email": "patient@example.com",
  "password": "ChangeMe123!",
  "role": "patient",
  "phone": "01000000000"
}
```

## Important limitations before production

This is an implementation baseline for development, not a certified clinical system. It intentionally does not implement real email/SMS OTP delivery, password reset delivery, file upload/storage, AI provider integration, complete doctor/caregiver data-sharing authorization, audit-grade immutable logs, or full Swagger/Jest suites. Do not store real patient data or expose it publicly until those controls, consent workflows, security review, backups, TLS, retention policies and regulatory requirements are implemented and tested. Do not use dashboard/demo values as clinical advice.
