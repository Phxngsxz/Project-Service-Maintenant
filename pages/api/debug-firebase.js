import admin from 'firebase-admin'

export default async function handler(req, res) {
  try {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.applicationDefault(),
        storageBucket: 'servicemaintenance-management.appspot.com',
      })
    }

    const app = admin.app()
    const projectId = app.options.projectId
    const storageBucket = app.options.storageBucket

    console.log('[DEBUG] Admin app options:', {
      projectId,
      storageBucket,
    })

    // Try to get the service account info
    const cred = app.options.credential
    console.log('[DEBUG] Credential type:', cred?.constructor?.name)

    return res.status(200).json({
      projectId,
      storageBucket,
      credentialType: cred?.constructor?.name || 'unknown',
      message: 'Debug info logged to server console'
    })
  } catch (err) {
    console.error('[DEBUG] Error:', err)
    return res.status(500).json({ error: err.message })
  }
}
