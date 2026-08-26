// Generates the two secrets that protect reporter contact details.
// Run: npm run keys, paste the output into .env.local, then `vercel env add` each.
import { randomBytes } from 'node:crypto'
console.log(`SOMOSSHA_CONTACT_KEY=${randomBytes(32).toString('base64')}`)
console.log(`SOMOSSHA_CONTACT_PEPPER=${randomBytes(32).toString('hex')}`)
