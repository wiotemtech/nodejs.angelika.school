Password reset and persistence

- On 2025-10-12 I updated the running server's password hashes and persisted them to `db.json`.
	- admin password (plain): `admin@123`
	- staff password (plain): `staff@123`
	- Both values were hashed using SHA-256 and saved under `passwords.adminHash` and `passwords.staffHash` respectively.

If you want different passwords or prefer to change them via the API instead of editing `db.json`,
use `POST /api/passwords` with JSON { key: 'adminHash'|'staffHash', hash: '<sha256-hex>' }.
