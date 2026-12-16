import type { Role } from './types'

export type Session = {
  userId: string
  name: string
  email: string
  role: Role
  ver?: number
  exp?: number
}

export const SESSION_COOKIE = 'rhevix_session'
export const DEFAULT_SESSION_MAX_AGE = 60 * 60 * 12
