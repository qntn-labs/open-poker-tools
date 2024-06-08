import { object, string } from 'zod';

export const signInSchema = object({
  email: string({ required_error: 'Email is required' })
    .min(1, 'Email is required')
    .email('Invalid email'),
  password: string({ required_error: 'Password is required' })
    .min(1, 'Password is required')
    .min(8, 'Password must be more than 8 characters'),
});

export const signUpSchema = object({
  email: string({ required_error: 'Email is required' })
    .min(1, 'Email is required')
    .email('Invalid email'),
  nickname: string({ required_error: 'Nickname is required' })
    .min(3, 'Nickname must be more than 3 characters')
    .regex(
      /^[a-zA-Z0-9_-]*$/,
      'Nickname must contain only letters, numbers, and underscores'
    ),
  password: string({ required_error: 'Password is required' })
    .min(1, 'Password is required')
    .min(8, 'Password must be more than 8 characters'),
  confirmPassword: string({ required_error: 'Confirm password is required' }),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords must match',
  path: ['confirmPassword'], // path of error
});
