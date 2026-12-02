api npm install
frontend npm install


## ITSD ticketing - requester (client) pages

Added from the LGU project. No login. The staff portal stays on the separate ticketing site.

| URL | What |
| --- | --- |
| `/ticketing/forms/service-request` | Service Request Form (Clear form, Print preview, Light/Dark/Auto) |
| `/ticketing/forms/borrow-slip` | Request letter + Borrow Slip |
| `/ticketing/track`, `/ticketing/track/:ref` | Track request (the QR code opens this) |

After submitting, the form pages show 58/80 mm, QR mode, Connect (Bluetooth printer) and Print ticket.
Admin pages (login required): `/ticketing/dashboard`, `/ticketing/service-requests`, `/ticketing/borrow-slips`.
Everything uses the DMS API (`/api/v2/ticketing/*`); no separate ticket-api is needed.
After updating run in `api`: `npx prisma generate` then `npx prisma migrate deploy`.
