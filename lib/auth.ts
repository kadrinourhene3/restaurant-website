import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

type AdminToken = {
  adminId: string
  email: string
}

export async function getCurrentAdmin(): Promise<AdminToken | null> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('admin_token')?.value

    if (!token) {
      return null
    }

    const jwtSecret = process.env.JWT_SECRET

    if (!jwtSecret) {
      console.error('JWT_SECRET is not configured')
      return null
    }

    const decoded = jwt.verify(token, jwtSecret)

    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.adminId !== 'string' ||
      typeof decoded.email !== 'string'
    ) {
      return null
    }

    return {
      adminId: decoded.adminId,
      email: decoded.email,
    }
  } catch (error) {
    console.error('getCurrentAdmin error:', error)
    return null
  }
}