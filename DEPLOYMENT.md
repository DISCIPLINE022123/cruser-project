# TalkMate – Deployment

## Backend (Node + Socket.io)

### Environment

- `NODE_ENV=production`
- `MONGODB_URI` – production MongoDB Atlas URI
- `JWT_SECRET` – strong random secret
- `GOOGLE_CLIENT_ID` – production OAuth Client ID
- `CORS_ORIGIN` – your frontend origin (e.g. `https://yourapp.com`)
- `PORT` – set by host (e.g. 4000)

### Hosting options

1. **Railway / Render / Fly.io**
   - Connect repo, set env vars, deploy.
   - Use a single server so Socket.io stays on one process (no Redis adapter required for small scale).

2. **VPS (e.g. Ubuntu)**
   - Install Node, clone repo, `npm install --production`, `npm start`.
   - Use **PM2**: `pm2 start server.js --name talkmate`.
   - Put Nginx (or Caddy) in front; proxy HTTP and WebSocket to `http://127.0.0.1:4000`.

3. **Socket.io**
   - Ensure your reverse proxy supports WebSockets (e.g. Nginx `proxy_http_version 1.1; proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade";`).

### Example Nginx (WebSocket + API)

```nginx
server {
  listen 80;
  server_name api.yourapp.com;
  location / {
    proxy_pass http://127.0.0.1:4000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
  }
}
```

## Frontend (Expo)

1. **EAS Build**
   - Install EAS CLI: `npm i -g eas-cli`
   - `eas build:configure`
   - Set env in `eas.json` or dashboard: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SOCKET_URL`, `EXPO_PUBLIC_GOOGLE_CLIENT_ID` to production URLs.

2. **Production URLs**
   - `EXPO_PUBLIC_API_URL` = `https://api.yourapp.com/api`
   - `EXPO_PUBLIC_SOCKET_URL` = `https://api.yourapp.com`
   - Use same domain for API and Socket.io so cookies/WS work simply.

3. **Google OAuth**
   - Add production Android/iOS client IDs and SHA-1/package name in Google Console.
   - Add authorized redirect URIs for web if you use Expo web.

4. **Submit**
   - `eas build --platform android` / `--platform ios`
   - `eas submit` for stores (or distribute internal builds).

## Security checklist

- [ ] Strong `JWT_SECRET`, never in repo
- [ ] `CORS_ORIGIN` set to real frontend origin(s)
- [ ] MongoDB IP allowlist and strong user password
- [ ] HTTPS for API and frontend
- [ ] Rate limiting left enabled on auth
- [ ] Helmet and security headers (already in backend)

## Scaling

- **More backend instances**: Use Socket.io Redis adapter so multiple Node processes share the same Socket.io state (matching queue, rooms).
- **MongoDB**: Atlas auto-scaling; add indexes if needed (already have indexes on User, Conversation, Report).
- **WebRTC**: For many users, consider a TURN server (e.g. Twilio, self-hosted coturn) in addition to STUN.
