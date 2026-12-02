# AvatarAI — AI-Powered Custom Avatar Creator

**Capstone category:** AI Integration-Based Project  
**Project type:** Full Stack Web-Based Application  
**Version:** 2.0.0

AvatarAI is a full-stack web application that lets registered users create custom avatar portraits from text descriptions. Users choose a visual style and character presentation, generate an image through the OpenAI Images API, and save, view, edit and delete their own avatars. Supabase Auth manages accounts; Supabase PostgreSQL stores avatar metadata; private Supabase Storage stores generated PNG files.

> This is a ready-to-configure project. You must create your own Supabase project and OpenAI API key, run the SQL setup, install dependencies and test it before submission. Do not claim cloud integration works until you have configured and tested your own services.

## 1. Problem Statement

People often want distinctive profile avatars for social platforms, gaming, portfolios and digital identities. Creating a personalized avatar can require design skills or editing software. AvatarAI provides a prompt-based interface that uses an AI image model to generate personalized avatar portraits and securely saves each user's collection online.

## 2. Objectives

- Build a responsive web application using HTML, CSS and JavaScript.
- Provide registration, login, logout and session persistence.
- Integrate an online AI image-generation API through a secure backend.
- Save generated images in private Supabase Storage.
- Store avatar prompts and metadata in Supabase PostgreSQL.
- Implement create, read, update and delete (CRUD) operations.
- Ensure users can access only their own avatar records and files.

## 3. Project Features

- Email/password registration and login with Supabase Auth.
- Persistent authenticated session.
- Six avatar styles: 3D, Realistic, Anime, Cartoon, Fantasy and Cyberpunk.
- Character presentation and background selections.
- AI-generated 1024 × 1024 PNG portraits.
- Secure image generation through Node.js/Express.
- Private cloud image storage.
- Saved gallery loaded from PostgreSQL.
- Create, read, update description and delete avatar records.
- Per-user data access enforced by Row Level Security (RLS).
- Responsive desktop/mobile interface, input validation, rate limiting and error handling.

## 4. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | HTML5 | Page structure |
| Frontend | CSS3 | Responsive design |
| Frontend | JavaScript ES Modules | UI logic and API calls |
| Authentication | Supabase Auth | Email/password accounts and sessions |
| Database | Supabase PostgreSQL | Avatar metadata |
| File storage | Supabase Storage | Private generated PNGs |
| Backend | Node.js 20+ | Server runtime |
| Backend | Express 4 | REST API and middleware |
| AI | OpenAI Images API | Text-to-image generation |
| AI model | `gpt-image-2.5-flare` | Fast, high-quality image generation |
| Version control | Git/GitHub | Source control |

## 5. Frontend Architecture and Technologies

The browser loads `public/index.html`, `public/styles.css` and `public/app.js`.
- `index.html` contains the authentication view, creator, preview and gallery.
- `styles.css` provides responsive desktop and mobile layouts.
- `app.js` uses `@supabase/supabase-js` via an ES module for authentication and session persistence.
- After login, the browser sends the Supabase access token as a Bearer token to protected Express API endpoints.
- The frontend never receives the OpenAI secret key or a Supabase service-role key.

## 6. Backend Architecture and Technologies

`server.js` is an Express backend. It serves the frontend, returns non-secret Supabase browser configuration, validates access tokens with `auth.getUser(token)`, creates a request-scoped Supabase client using the user's Bearer token, calls the OpenAI Images API, uploads image bytes to the user's private Storage folder, inserts metadata in PostgreSQL and returns short-lived signed image URLs. Database and Storage operations are performed as the signed-in user and are constrained by RLS policies.

## 7. Supabase Database Integration

Create a project at https://supabase.com/dashboard. In Project Settings → API, copy the project URL and publishable key (or legacy anon key) into `.env` as `SUPABASE_URL` and `SUPABASE_ANON_KEY`.

### Database table: `public.avatars`

| Column | Type | Description |
|---|---|---|
| `id` | uuid | Primary key |
| `user_id` | uuid | Owner; references `auth.users(id)` |
| `prompt` | text | Avatar description |
| `style` | text | Selected visual style |
| `presentation` | text | Character presentation |
| `background` | text | Background choice |
| `storage_path` | text | Private Storage object path |
| `created_at` | timestamptz | Creation timestamp |

### Storage bucket

- Bucket: `avatars`; visibility: private; file type: PNG.
- Object path: `<auth-user-id>/<avatar-uuid>.png`.
- The backend creates a one-hour signed URL for the owner.

### Row Level Security

The SQL script enables RLS on `public.avatars`. Select, insert, update and delete policies require `auth.uid() = user_id`. Storage policies restrict access to objects whose first folder matches the authenticated user's UUID. Do not disable RLS. This app does not use a service-role key.

### Database setup

1. Open your Supabase project and choose SQL Editor → New query.
2. Open `supabase/schema.sql` and copy the entire script into the editor.
3. Click Run.
4. Confirm the `avatars` table, RLS policies and private `avatars` Storage bucket exist.

## 8. Authentication and Authorization

- Registration: `supabase.auth.signUp({ email, password })`.
- Login: `supabase.auth.signInWithPassword({ email, password })`.
- Logout: `supabase.auth.signOut()`.
- Session restoration: `supabase.auth.getSession()` at startup.
- Server authentication: middleware reads `Authorization: Bearer <access-token>` and validates it with Supabase Auth.
- Authorization: PostgreSQL RLS and Storage policies enforce user ownership.

Configure Supabase Email provider, email confirmation as required, and allowed site/redirect URLs for localhost and your deployed domain.

## 9. AI Integration Details

- **Provider:** OpenAI
- **API:** Images API — `POST /v1/images/generations`
- **Model:** `gpt-image-2.5-flare` (configurable; API model alias, not a pinned dated snapshot)
- **Integration type:** Online AI API
- **Input:** Text prompt, style, presentation and background selections
- **Output:** Base64-encoded PNG uploaded to Supabase Storage

The model can be changed with `OPENAI_IMAGE_MODEL` in `.env`, subject to model availability and account access.

### AI architecture

```text
User enters prompt/style
        -> Frontend POST /api/avatars + Supabase access token
        -> Express verifies the user session
        -> Express calls OpenAI Images API using server-side API key
        -> OpenAI returns generated PNG bytes
        -> Express uploads PNG to private Supabase Storage
        -> Express inserts metadata into Supabase PostgreSQL (RLS)
        -> API returns metadata and a signed URL
        -> Frontend previews saved avatar
```

### Sample input

```json
{
  "prompt": "A friendly young space explorer with wavy dark hair, warm brown eyes and a silver jacket",
  "style": "3D",
  "presentation": "Any",
  "background": "Studio gradient"
}
```

### Sample output shape

```json
{
  "avatar": {
    "id": "generated-uuid",
    "prompt": "A friendly young space explorer...",
    "style": "3D",
    "presentation": "Any",
    "background": "Studio gradient",
    "storage_path": "user-uuid/generated-uuid.png",
    "created_at": "2026-12-02T10:00:00.000Z",
    "imageUrl": "short-lived-signed-storage-url"
  },
  "model": "gpt-image-2.5-flare"
}
```

The UUID, timestamp and signed URL above are illustrative. Actual values are generated by the application.

### Official AI documentation

- OpenAI Image Generation Guide: https://developers.openai.com/api/docs/guides/image-generation
- OpenAI Create Image API Reference: https://developers.openai.com/api/reference/resources/images/methods/generate

## 10. API Endpoints

All `/api/avatars` endpoints require a valid Supabase access token in the Authorization header.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/config` | Returns frontend-safe Supabase URL and publishable/anon key |
| GET | `/api/health` | Reports server configuration status |
| GET | `/api/me` | Returns authenticated user information |
| GET | `/api/avatars` | Lists current user's avatars |
| POST | `/api/avatars` | Generates image and saves metadata |
| PATCH | `/api/avatars/:id` | Updates an avatar description |
| DELETE | `/api/avatars/:id` | Deletes image and metadata |

## 11. Project Folder Structure

```text
AvatarAI_Capstone/
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── supabase/
│   └── schema.sql
├── .env.example
├── .gitignore
├── package.json
├── server.js
└── README.md
```

## 12. Installation and Setup

### Requirements

- Node.js 20+ and npm
- Visual Studio Code
- Supabase account/project
- OpenAI API key with image-generation access and billing configured

### Step 1 — Open project

Extract the ZIP and open the `AvatarAI_Capstone` folder in VS Code.

### Step 2 — Install dependencies

```bash
npm install
```

### Step 3 — Configure environment variables

Copy `.env.example` to a new file named `.env` in the project root. Add your own credentials:

```env
SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
OPENAI_API_KEY=YOUR_OPENAI_API_KEY
OPENAI_IMAGE_MODEL=gpt-image-2.5-flare
PORT=3000
```

Do not add `.env` to GitHub. Do not put secrets in frontend files.

### Step 4 — Configure Supabase

Run all SQL in `supabase/schema.sql` in the Supabase SQL Editor. Ensure the table, RLS policies and private Storage bucket are created.

### Step 5 — Configure email authentication

In Supabase Authentication settings, enable Email provider and configure confirmation and allowed URLs. Add `http://localhost:3000` as the local site URL/redirect where required.

### Step 6 — Start server

```bash
npm start
```

Open http://localhost:3000.

### Step 7 — Test features

1. Register with an email and password.
2. Confirm email if enabled, then sign in.
3. Enter a prompt, select a style and generate an avatar.
4. Confirm the image appears in the gallery.
5. Refresh the page and confirm the gallery reloads from Supabase.
6. Edit the description and delete a test avatar.
7. Sign out and sign in again to test session handling.

## 13. Environment Variables

| Variable | Purpose | Secret? |
|---|---|---|
| `SUPABASE_URL` | Supabase project endpoint | No |
| `SUPABASE_ANON_KEY` | Publishable/legacy anon key | No; protected by RLS |
| `OPENAI_API_KEY` | Image API authorization | **Yes** |
| `OPENAI_IMAGE_MODEL` | Image model selection | No |
| `PORT` | Express server port | No |

Never expose the OpenAI key or Supabase service-role/secret key in frontend code or a public repository. This project does not need a service-role key.

## 14. Application Screenshots

After configuring and running the app, capture your own genuine screenshots and add them here:

```text
docs/screenshots/
├── login.png
├── registration.png
├── avatar-studio.png
├── generated-avatar.png
└── saved-gallery.png
```

Do not use mockups as evidence that authentication, AI generation or database functions have been tested.

## 15. Deployment Details

Use a Node.js host because the application requires an Express backend and private environment variables. Options include https://render.com/ and https://railway.com/.

1. Push the repository to GitHub.
2. Create a Node.js web service connected to the repository.
3. Build/install command: `npm install`; start command: `npm start`.
4. Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `OPENAI_API_KEY`, and `OPENAI_IMAGE_MODEL` in the host's private environment settings.
5. Deploy, then add the deployed URL to Supabase Auth allowed URLs.
6. Test sign-up, login, generation, gallery, edit and delete on the deployed site.

GitHub Pages alone cannot host this Express backend or protect the OpenAI API key.

## 16. Validation and Error Handling

- Required prompt and maximum length validation.
- Server-side allowlists for style, presentation and background.
- Supabase access token verification on protected endpoints.
- PostgreSQL and Storage RLS policies.
- Rate limiting for AI image generation.
- API errors returned as readable messages.
- Uploaded file cleanup if database insertion fails.

## 17. Future Enhancements

- Reference-image avatar editing.
- More styles and image sizes.
- Profile and account settings.
- Search, sorting and pagination.
- Admin moderation and usage analytics.
- User-controlled avatar sharing.
- Automated integration and end-to-end tests.

## 18. References

1. OpenAI Image Generation: https://developers.openai.com/api/docs/guides/image-generation
2. OpenAI Create Image API: https://developers.openai.com/api/reference/resources/images/methods/generate
3. Supabase Auth: https://supabase.com/docs/guides/auth
4. Supabase JavaScript Client: https://supabase.com/docs/reference/javascript/introduction
5. Supabase PostgreSQL RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
6. Supabase Storage: https://supabase.com/docs/guides/storage
7. Node.js: https://nodejs.org/en/docs
8. Express: https://expressjs.com/

## Academic submission note

This repository is a ready-to-configure implementation, not proof that cloud services have already been configured. Create your own Supabase and OpenAI credentials, run the SQL, test all features, deploy the application and capture genuine screenshots before submission. OpenAI API usage may incur charges; API billing is separate from a ChatGPT subscription.
