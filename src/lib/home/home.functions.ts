import { createServerFn } from '@tanstack/react-start'
import { db } from '#/db'
import { withViewer } from '#/lib/auth/viewer.functions'
import * as service from './home.server'

export const getHome = createServerFn({ method: 'GET' })
  .middleware([withViewer])
  .handler(({ context }) => service.getHome(db, context.viewer))
