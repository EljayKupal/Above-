# Roblox Direct Join (Next.js)

Open a URL and jump straight into a specific Roblox server.

## Run
```bash
npm install
npm run dev
```

## Usage
```
http://localhost:3000/api/join?gameId=123&jobId=827-287282-
```
- `gameId` - the place ID (required, numbers only)
- `jobId` - the server instance ID (optional; without it Roblox picks any server)
- `format=json` - return the links as JSON instead of launching

JSON example:
```json
{
  "success": true,
  "gameId": "123",
  "jobId": "827-287282-",
  "deepLink": "roblox://experiences/start?placeId=123&gameInstanceId=827-287282-",
  "webLink": "https://www.roblox.com/games/start?placeId=123&gameInstanceId=827-287282-"
}
```

The home page (`/`) has a small form that builds the link for you.
Deploys as-is to Vercel.
