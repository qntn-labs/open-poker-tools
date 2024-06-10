import { db } from '@/db';
import { structuresTable } from '@/db/schema';
import { count, eq } from 'drizzle-orm';
import { boolean, nullable, number, object, string } from 'zod';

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

export const createStructureSchema = object({
  name: string({ required_error: 'Structure name is required' })
    .min(1, 'Name is required')
    .refine(
      async (structureName) => {
        const [query] = await db
          .select({ count: count() })
          .from(structuresTable)
          .where(eq(structuresTable.name, structureName))
          .execute();
        return query.count === 0;
      },
      {
        message: 'A structure with that name already exists',
        path: ['name'],
      }
    ),
  levels: object({
    sb: number().int({ message: 'SB must be an integer' }),
    bb: number().int({ message: 'BB must be an integer' }),
    ante: number()
      .int({ message: 'Ante must be an integer' })
      .min(0, 'Ante cannot be less than 0'),
    duration: number()
      .int({ message: 'Duration must be an integer' })
      .min(1, 'Duration cannot be less than 1 minute'),
    isBreak: boolean(),
  })
    .refine(
      (level) => {
        if (!level.isBreak) {
          return level.sb > 0 && level.bb > 0 && level.duration > 0;
        }
        return true;
      },
      {
        message: 'SB, BB and duration must be greater than 0',
      }
    )
    .array(),
});

export const createLocationSchema = object({
  name: string().min(1, 'Name is required'),
  address: string().min(1, 'Address is required'),
  city: string().optional(),
  zip: string().optional(),
});

export const createSeriesSchema = object({
  name: string({ required_error: 'Series name is required' }).min(
    1,
    'Name is required'
  ),
  locationId: number().nullable().optional(),
});
