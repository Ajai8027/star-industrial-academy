Run: python server.py
GET http://localhost:8765/health
POST http://localhost:8765/api/register JSON keys: fullName, email, program, consent (boolean true). Success 201, invalid 422. Receiver does not persist personal data. The API is localhost-only.
