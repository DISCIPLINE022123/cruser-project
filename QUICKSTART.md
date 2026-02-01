# TalkMate - Get running in 10 minutes

## 1. MongoDB Atlas

- Sign up at mongodb.com/cloud/atlas (free tier).
- Create a cluster, add a database user, allow network access (0.0.0.0/0 for dev).
- Get connection URI and replace password in it.

## 2. Google OAuth

- Go to Google Cloud Console, APIs and Services, Credentials.
- Create OAuth 2.0 Client ID (Web for backend/Expo web; Android/iOS for app if needed).
- Copy the Client ID.

## 3. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env`: set MONGODB_URI, JWT_SECRET, GOOGLE_CLIENT_ID. Then:

```bash
npm start
```

Server runs on port 4000.

## 4. Frontend

```bash
cd frontend
npm install
cp .env.example .env
```

Set in `.env`: EXPO_PUBLIC_API_URL (e.g. http://localhost:4000/api), EXPO_PUBLIC_SOCKET_URL (http://localhost:4000), EXPO_PUBLIC_GOOGLE_CLIENT_ID.

```bash
npm start
```

Press w for web, or scan QR for device (use your machine IP in env for device).

## 5. Assets

If Expo complains about missing assets, add icon.png and splash.png in frontend/assets (see app.json).

## 6. Test

Sign in with Google, tap Find a video call (use two clients to match). Edit profile, check leaderboard, follow users and chat (mutual follow required).
