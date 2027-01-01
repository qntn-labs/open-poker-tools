import { createServerFn } from '@tanstack/react-start'
import { db } from '#/db'
import { requireViewer } from '#/lib/auth/viewer.functions'
import { listMyResults } from './results.server'

export const getMyResults = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .handler(({ context }) => listMyResults(db, context.viewer))
