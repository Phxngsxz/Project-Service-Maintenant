import admin from 'firebase-admin'

export default async function handler(req, res) {
  try {
    if (!admin.apps.length) {
      const path = require('path')
      const fs = require('fs')
      const serviceAccountPath = path.join(process.cwd(), 'firebase-service-account.json')
      if (fs.existsSync(serviceAccountPath)) {
        const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'))
        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
          storageBucket: 'servicemaintenance-management.appspot.com',
        })
      }
    }

    console.log('[test-bucket] Attempting to access bucket...')
    const bucket = admin.storage().bucket('servicemaintenance-management.appspot.com')
    
    // Try to get bucket metadata
    const [metadata] = await bucket.getMetadata()
    console.log('[test-bucket] Bucket metadata:', metadata)
    
    return res.status(200).json({
      success: true,
      bucket: 'servicemaintenance-management.appspot.com',
      metadata: metadata,
    })
  } catch (err) {
    console.error('[test-bucket] Error:', err.message)
    console.error('[test-bucket] Full error:', err)
    
    return res.status(500).json({
      error: err.message,
      code: err.code,
      status: err.status,
    })
  }
}
