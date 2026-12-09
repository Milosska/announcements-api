# REST API for Announcements

A REST API for an announcements board built with Node.js, Express 5, TypeScript, Prisma, and PostgreSQL.

Users can register, log in, and manage their own announcements. Public users can browse and search announcements. Authenticated users can create, update, and delete announcements, optionally attaching an image stored in Cloudinary.

## Features

- JWT access and refresh authentication
- HttpOnly refresh-token cookie
- Password hashing with bcrypt
- Zod request validation
- Public announcement listing and detail endpoints
- Announcement search, sorting, and pagination
- Owner-only announcement updates and deletion
- JPEG, PNG, and WebP image uploads through Multer and Cloudinary
- CORS, Helmet, Pino logging, and auth route rate limiting
- Swagger UI generated from Zod/OpenAPI schemas
- Unit and integration tests with Vitest

## Technology stack

- Node.js
- TypeScript 6
- Express 5
- Prisma 7 with `@prisma/adapter-pg`
- PostgreSQL
- Zod 4
- JSON Web Tokens
- bcrypt
- Multer and Cloudinary
- Swagger UI
- Vitest and Supertest

## Requirements

- Node.js and npm
- PostgreSQL
- A Cloudinary account

## Installation

```bash
npm install
```

Create `.env` from the provided example:

```bash
Copy-Item .env.example .env
```

### Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Secret used to sign access and refresh JWTs |
| `NODE_ENV` | No | `development`, `test`, or `production`; defaults to development behavior |
| `PORT` | No | HTTP server port; defaults to `3000` |
| `ALLOWED_ORIGINS` | No | Comma-separated CORS origins |
| `CLOUDINARY_CLOUD_NAME` | Yes | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Yes | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Yes | Cloudinary API secret |

Example:

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/announcements
JWT_SECRET=replace-with-a-long-random-secret
NODE_ENV=development
PORT=3000
ALLOWED_ORIGINS=http://localhost:1234

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

For multiple frontend origins:

```env
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:1234
```

The Cloudinary variables are validated when the application imports the Cloudinary utility, so they are required for normal application startup.

## Database setup

Apply migrations:

```bash
npm run prisma:migrate
```

Generate the Prisma client after schema changes:

```bash
npm run prisma:generate
```

The generated Prisma client is written to `generated/prisma/` and is ignored by Git.

## Running the API

Development mode with file watching:

```bash
npm run dev
```

Normal start:

```bash
npm start
```

The server is available at:

```text
http://localhost:3000
```

Swagger UI:

```text
http://localhost:3000/api-docs
```

## Authentication

`POST /auth/register` and `POST /auth/login` return an access token, a refresh token, and the user object.

```json
{
  "user": {},
  "accessToken": "<jwt>",
  "refreshToken": "<jwt>"
}
```

Send the access token on protected routes:

```text
Authorization: Bearer <access-token>
```

- Access tokens expire after 15 minutes.
- Refresh tokens expire after 7 days.
- The refresh token is stored as an HttpOnly, `SameSite=Strict` cookie.
- Refresh tokens are also stored in the `RefreshToken` table, with one active token per user.
- In production, the refresh-token cookie is marked `Secure`.
- `POST /auth/refresh` accepts the refresh token from the cookie or an optional JSON `refreshToken` field.
- `POST /auth/logout` removes the user's refresh token and requires an access token.

## API routes

### Authentication

| Method | Route | Description | Auth |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Register a user | Public |
| `POST` | `/auth/login` | Log in | Public |
| `POST` | `/auth/refresh` | Issue a new access/refresh token pair | Refresh cookie or body |
| `GET` | `/auth/me` | Get the current user | Bearer |
| `POST` | `/auth/logout` | Remove the user's refresh token | Bearer |

Auth routes are limited to 10 requests per 15-minute window outside test mode.

### Announcements

| Method | Route | Description | Auth |
| --- | --- | --- | --- |
| `GET` | `/announcements` | List, search, sort, and paginate announcements | Public |
| `GET` | `/announcements/:id` | Get one announcement | Public |
| `POST` | `/announcements` | Create an announcement | Bearer |
| `PATCH` | `/announcements/:id` | Update an owned announcement | Bearer |
| `DELETE` | `/announcements/:id` | Delete an owned announcement | Bearer |

## Request formats

### Register

`POST /auth/register`

```json
{
  "username": "Johny_Not_Depp",
  "email": "john@example.com",
  "password": "myPassword_12345",
  "name": "John Doe"
}
```

| Field | Validation |
| --- | --- |
| `username` | String, 3–30 characters, unique |
| `email` | Valid email address, unique |
| `password` | String, at least 6 characters |
| `name` | String, 2–50 characters |

### Login

`POST /auth/login`

```json
{
  "username": "Johny_Not_Depp",
  "password": "myPassword_12345"
}
```

### Refresh

`POST /auth/refresh`

The refresh token can be sent through the `refreshToken` cookie:

```bash
curl -X POST http://localhost:3000/auth/refresh \
  -H "Cookie: refreshToken=<refresh-token>"
```

It can also be supplied in the request body:

```json
{
  "refreshToken": "<refresh-token>"
}
```

### List announcements

`GET /announcements`

| Query parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `search` | string | — | Case-insensitive title search |
| `sort` | `newest` or `oldest` | `newest` | Sort by creation date |
| `page` | positive integer | `1` | Page number |
| `limit` | positive integer | `10` | Items per page |

Example:

```text
GET /announcements?search=desk&sort=newest&page=1&limit=10
```

The response is paginated:

```json
{
  "data": [],
  "pagination": {
    "total": 0,
    "totalPages": 0,
    "page": 1,
    "perPage": 10
  }
}
```

### Create an announcement

`POST /announcements`

Send `multipart/form-data`:

```bash
curl -X POST http://localhost:3000/announcements \
  -H "Authorization: Bearer <access-token>" \
  -F "title=Vintage wooden desk" \
  -F "description=A well-maintained wooden desk with two drawers." \
  -F "price=4500" \
  -F "category=sale" \
  -F "image=@./desk.jpg"
```

JSON requests are also accepted if no image is uploaded.

| Field | Validation |
| --- | --- |
| `title` | String, 5–50 characters |
| `description` | String, 10–500 characters |
| `price` | Positive number |
| `category` | `sale`, `service`, `job`, or `other` |
| `image` | Optional JPEG, JPG, PNG, or WebP file, maximum 5 MB |

### Update an announcement

`PATCH /announcements/:id`

The route accepts the same fields as creation. Send a multipart request to replace an image, or JSON for text-only updates. At least one field must be provided.

Updating an announcement with no image currently replaces existing image metadata with no image. Replacing an existing image uploads the new file to Cloudinary and deletes the previous image.

### Delete an announcement

`DELETE /announcements/:id`

A successful deletion returns `204 No Content`. The Cloudinary image is deleted when the announcement has an associated image.

## Response and error handling

| Status | Meaning |
| --- | --- |
| `400` | Invalid JSON body format |
| `401` | Missing, invalid, or expired credentials |
| `403` | Authenticated user is not the announcement owner |
| `404` | Route or database resource not found |
| `409` | Unique database constraint violation |
| `422` | Request validation failure or unsupported image |
| `500` | Unhandled server error |

Validation responses use this shape:

```json
{
  "error": "Validation failed",
  "details": []
}
```

Protected route responses use the Bearer JWT authorization scheme.

## Data models

### User

- `id`
- `username`
- `email`
- `password`
- `name`
- `createdAt`
- `updatedAt`
- One refresh-token relation
- One-to-many announcement relation

### RefreshToken

- `id`
- `userId`
- `token`
- `createdAt`
- `updatedAt`

Each user can have one refresh-token record.

### Announcement

- `id`
- `title`
- `description`
- `price`
- `category`
- `imageUrl`
- `imagePublicId`
- `createdAt`
- `updatedAt`
- `userId`
- One-to-one author relation

## Project structure

```text
announcements-api/
├── index.ts
├── prisma/
│   ├── client.ts
│   ├── schema.prisma
│   └── migrations/
├── generated/
│   └── prisma/
├── src/
│   ├── constants/
│   ├── controllers/
│   ├── middlewares/
│   ├── routes/
│   ├── services/
│   ├── tests/
│   │   ├── integration/
│   │   └── unit/
│   ├── types/
│   ├── utils/
│   ├── validators/
│   ├── app.ts
│   ├── logger.ts
│   └── openapi.ts
├── .env.example
├── package.json
├── prisma.config.ts
├── tsconfig.json
└── README.md
```

## Tests

Run the complete test suite:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Integration tests use `DATABASE_URL` and `JWT_SECRET`, and create and remove test records in PostgreSQL.

## npm scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the API with `tsx index.ts` |
| `npm run dev` | Start the API with `tsx --watch index.ts` |
| `npm test` | Run Vitest once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run prisma:migrate` | Create and apply Prisma migrations |
| `npm run prisma:generate` | Generate Prisma Client |

## License

ISC
