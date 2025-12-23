import { IncomingForm } from 'formidable'
import fs from 'fs'
import path from 'path'
import admin from 'firebase-admin'

// Turn off Next's default body parsing for this API route
export const config = {
  api: {
    bodyParser: false,
  },
}

function setCorsHeaders(res) {
  // Allow requests from any origin (adjust in production)
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
  res.setHeader('Access-Control-Max-Age', '86400')
}

// Initialize Firebase Admin if not already
if (!admin.apps.length) {
  try {
    let credential
    let serviceAccountData = null
    
    // Try explicit service account file first (more reliable)
    const serviceAccountPath = path.join(process.cwd(), 'firebase-service-account.json')
    if (fs.existsSync(serviceAccountPath)) {
      try {
        const serviceAccountJson = fs.readFileSync(serviceAccountPath, 'utf8')
        serviceAccountData = JSON.parse(serviceAccountJson)
        credential = admin.credential.cert(serviceAccountData)
        console.log('[upload-avatar] Using explicit service account from file:', serviceAccountPath)
        console.log('[upload-avatar] Service account email:', serviceAccountData.client_email)
        console.log('[upload-avatar] Service account project:', serviceAccountData.project_id)
      } catch (parseErr) {
        console.warn('[upload-avatar] Failed to parse service account JSON:', parseErr.message)
        credential = admin.credential.applicationDefault()
        console.log('[upload-avatar] Falling back to Application Default Credentials')
      }
    } else {
      // Fall back to Application Default Credentials (GOOGLE_APPLICATION_CREDENTIALS env var)
      credential = admin.credential.applicationDefault()
      console.log('[upload-avatar] Using Application Default Credentials (GOOGLE_APPLICATION_CREDENTIALS)')
    }

    admin.initializeApp({
      credential,
      projectId: serviceAccountData?.project_id,
    })
    console.log('[upload-avatar] Firebase Admin initialized')
  } catch (err) {
    console.error('[upload-avatar] Failed to initialize Firebase Admin:', err.message)
    throw err
  }
}

const db = admin.firestore()

function parseForm(req) {
  const form = new IncomingForm({
    keepExtensions: true,
    multiples: false,
  })
  return new Promise((resolve, reject) => {
    form.parse(req, (err, fields, files) => {
      if (err) {
        console.error('[upload-avatar] Form parse error:', err)
        return reject(err)
      }
      console.log('[upload-avatar] Form parsed. Files keys:', Object.keys(files))
      // In newer formidable, files[key] might be an array
      const fileKeys = Object.keys(files)
      for (const key of fileKeys) {
        const file = files[key]
        if (Array.isArray(file)) {
          files[key] = file[0]
        }
      }
      resolve({ fields, files })
    })
  })
}

export default async function handler(req, res) {
  setCorsHeaders(res)
  // Handle preflight
  if (req.method === 'OPTIONS') {
    return res.status(204).end()
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).end('Method Not Allowed')
  }

  try {
    // Verify Firebase ID token from Authorization header
    const authHeader = req.headers.authorization || ''
    console.log('[upload-avatar] Authorization header:', authHeader ? `Bearer ${authHeader.split('Bearer ')[1]?.substring(0, 20)}...` : 'missing')
    
    const token = authHeader.startsWith('Bearer ') ? authHeader.split('Bearer ')[1] : null
    if (!token) {
      console.error('[upload-avatar] No token in Authorization header')
      return res.status(401).json({ error: 'Missing auth token' })
    }

    let decoded
    try {
      console.log('[upload-avatar] Verifying token with Firebase Admin...')
      decoded = await admin.auth().verifyIdToken(token)
      console.log('[upload-avatar] Token verified for uid:', decoded.uid)
    } catch (err) {
      console.error('[upload-avatar] Token verification failed:', err.message || err)
      return res.status(401).json({ error: 'Invalid auth token', details: err.message })
    }

    const uid = decoded.uid

    const { files } = await parseForm(req)
    const fileKey = Object.keys(files)[0]
    if (!fileKey) return res.status(400).json({ error: 'No file uploaded' })

    const file = files[fileKey]
    // Handle both old and new formidable API
    const filePath = file.filepath || file.path
    if (!filePath) {
      console.error('[upload-avatar] File path not found in formidable response:', file)
      return res.status(400).json({ error: 'File path missing from upload' })
    }
    
    const originalName = file.originalFilename || file.name || 'upload'
    const mimeType = file.mimetype || 'application/octet-stream'

    console.log('[upload-avatar] Processing file:', originalName, 'from:', filePath, 'mime:', mimeType)

    // Read file as base64
    const fileData = fs.readFileSync(filePath)
    const base64Data = fileData.toString('base64')
    const fileSize = fileData.length

    console.log('[upload-avatar] File size:', fileSize, 'bytes (base64 encoded)')

    // Check file size limit (Firestore has 1MB doc size limit, but we'll use 500KB limit for safety)
    const MAX_FILE_SIZE = 500 * 1024 // 500KB
    if (fileSize > MAX_FILE_SIZE) {
      console.error('[upload-avatar] File too large:', fileSize, 'bytes')
      try { fs.unlinkSync(filePath) } catch (e) { /* ignore */ }
      return res.status(413).json({ 
        error: 'File too large. Maximum size is 500KB.',
        size: fileSize,
      })
    }

    // Save to Firestore in users collection
    try {
      await db.collection('users').doc(uid).update({
        photoURL: `data:${mimeType};base64,${base64Data}`,
        photoFileName: originalName,
        photoUploadedAt: admin.firestore.FieldValue.serverTimestamp(),
      })
      console.log('[upload-avatar] Firestore updated with avatar for user:', uid)
    } catch (err) {
      console.error('[upload-avatar] Firestore update failed:', err.message)
      throw err
    }

    // Cleanup temp file
    try { fs.unlinkSync(filePath) } catch (e) { /* ignore */ }

    // Return data URL as the avatar URL
    const dataUrl = `data:${mimeType};base64,${base64Data}`
    return res.status(200).json({ url: dataUrl })
  } catch (err) {
    console.error('[upload-avatar] Error:', err.message)
    return res.status(500).json({ error: err.message || String(err) })
  }
}
