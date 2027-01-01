import { z } from 'zod'

export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Use at least 3 characters')
  .max(32, 'Use at most 32 characters')
  .normalize()
  .regex(
    /^[\w\u00c0-\u017f-]+(?: [\w\u00c0-\u017f-]+)*$/,
    'Use letters, numbers, - and _, with single spaces',
  )
  .refine((name) => !/[×÷]/.test(name), 'Use letters, numbers, - and _ only')

/**
 * What makes a username unique: "Anaïs" and "anais" are the same person, so
 * nobody can pass for someone else with an accent.
 */
export function usernameKey(name: string) {
  return name
    .trim()
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replaceAll('ı', 'i')
}

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(128, 'Use at most 128 characters')

export const signUpSchema = z.object({
  username: usernameSchema,
  email: z.email('Enter a valid email address'),
  password: passwordSchema,
})

export const signInSchema = z.object({
  login: z.string().trim().normalize().min(1, 'Enter your email or username'),
  password: z.string().min(1, 'Enter your password'),
})

/** Only paths on this site, so a link cannot send people elsewhere. */
export const redirectSearchSchema = z.object({
  redirect: z
    .string()
    .regex(/^\/(?![/\\])/)
    .optional()
    .catch(undefined),
})
