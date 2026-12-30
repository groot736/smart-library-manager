# UniLib API

Use JSON under /api. Successful registration and login return user, token and refreshToken. Send the access token as a Bearer credential. Use only synthetic identities in demos. The API does not verify ownership of email addresses.

| Method and route | Input and access |
| --- | --- |
| POST /auth/register | name, email and password. Creates students only. |
| POST /auth/login, /auth/refresh | Email and password for login, refreshToken for renewal |
| GET /auth/me | Current account |
| GET /books, /books/:id | Public catalog with q, author, category, available and minRating filters |
| POST /books | Admin. Required title, author, isbn, category, description, totalCopies and matching availableCopies |
| PUT or DELETE /books/:id | Admin. Edits are limited to metadata. Linked history prevents deletion. |
| POST /reservations | bookId. One open request per reader per book |
| GET /reservations/my, /transactions/my | Personal shelf and history |
| POST /reservations/:id/cancel | Owner only |
| POST /reservations/:id/approve or /reject | Faculty or admin. Approved pickups expire in 48 hours. |
| POST /transactions/issue | bookId, optional dueInDays (1–45, default 14) |
| POST /transactions/renew/:id | Extend the active issue once by seven days |
| POST /transactions/return | transactionId of the original ISSUE |
| GET /reservations, /transactions | Faculty and admin queues |
| GET /users | Admin directory |
| POST /ai/smart-search | query for ranked metadata search |
| GET /analytics/dashboard | Signed-in dashboard counts |
| GET /health | Database readiness outside /api |

Invalid input returns 400. Missing authentication returns 401. Role restrictions return 403. An expired or conflicting operation can return 409. Reload availability after a conflict.
