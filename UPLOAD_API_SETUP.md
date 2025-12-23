# Avatar Upload API Setup Guide

The server-side upload API at `pages/api/upload-avatar.js` requires Firebase Admin SDK credentials to authenticate with your Storage bucket.

## Problem: "Invalid auth token"

This error means:
- The client is sending a valid Firebase ID token (good!)
- But the Firebase Admin SDK **cannot verify it** because credentials are not configured

## Solution: Set up Firebase Admin Credentials

### Option 1: Using `.env.local` (Recommended for Development)

1. **Download Service Account JSON** from Firebase Console:
   - Go to https://console.firebase.google.com → Your Project → Settings ⚙️ → Service Accounts
   - Click "Generate New Private Key"
   - Save as `firebase-service-account.json` (⚠️ Keep this file secret, add to `.gitignore`)

2. **Add to `.env.local`** at the project root:
   ```
   GOOGLE_APPLICATION_CREDENTIALS=./firebase-service-account.json
   ```

3. **Place the JSON file** in your project root (same directory as `package.json`):
   ```
   Project-SMMS-main-main/
   ├── firebase-service-account.json  ← Add here
   ├── .env.local                      ← Add GOOGLE_APPLICATION_CREDENTIALS here
   ├── package.json
   └── pages/api/upload-avatar.js
   ```

4. **Restart dev server**:
   ```powershell
   npm run dev
   ```

5. **Check server logs** — you should see:
   ```
   [upload-avatar] Firebase Admin initialized with Application Default Credentials
   ```

### Option 2: Using Environment Variable (PowerShell)

```powershell
# Temporary (current shell only)
$env:GOOGLE_APPLICATION_CREDENTIALS = 'C:\full\path\to\firebase-service-account.json'
npm run dev

# Or set permanently (system-wide)
[Environment]::SetEnvironmentVariable("GOOGLE_APPLICATION_CREDENTIALS", "C:\full\path\to\firebase-service-account.json", [EnvironmentVariableTarget]::User)
```

### Option 3: For Deployment (Production)

- **Vercel/Similar**: Add `GOOGLE_APPLICATION_CREDENTIALS` as a secret environment variable, or use Application Default Credentials (ADC) if running on Google Cloud.
- **Self-hosted**: Ensure the JSON file is available at the path specified in `GOOGLE_APPLICATION_CREDENTIALS`, or configure the VM/container with Application Default Credentials.

## After Setup: Testing

1. **Restart dev server** with credentials configured
2. Open app, go to profile edit modal
3. Select an image and click "บันทึก"
4. Check browser DevTools → Network:
   - Should see `OPTIONS /api/upload-avatar` → 204 (preflight)
   - Then `POST /api/upload-avatar` → 200 with `{ "url": "..." }`
5. Check terminal output for `[upload-avatar]` log messages

## Troubleshooting

| Error | Cause | Fix |
|-------|-------|-----|
| `Invalid auth token` | Credentials not configured | Set `GOOGLE_APPLICATION_CREDENTIALS` and restart server |
| `ENOENT: no such file or directory` | Path to JSON is wrong | Use absolute path or correct relative path from project root |
| `Permission denied` | Service account lacks Storage permissions | Ensure service account has `roles/storage.admin` in Firebase/GCP console |
| `Module not found: firebase-admin` | Dependencies not installed | Run `npm install firebase-admin formidable` |

## Security Notes

- **Never commit** `firebase-service-account.json` to git — add to `.gitignore`
- Use separate service accounts for dev and production
- Restrict service account permissions to only what's needed (Storage, Auth verification)
