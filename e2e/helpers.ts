import { randomInt, randomUUID } from 'node:crypto'
import { expect } from '@playwright/test'
import type { Browser, BrowserContextOptions, Page } from '@playwright/test'

const PHONE = { width: 390, height: 844 }

/** Every person has their own address, so sign-up limits apply per person. */
export async function newPerson(
  browser: Browser,
  options: BrowserContextOptions = {},
) {
  const address = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`
  const context = await browser.newContext({
    viewport: PHONE,
    deviceScaleFactor: process.env.SHOTS ? 2 : 1,
    extraHTTPHeaders: { 'x-real-ip': address },
    ...options,
  })
  const page = await context.newPage()
  // A console error is a broken page, even when it looks right.
  page.on('pageerror', (error) => {
    throw error
  })
  return page
}

export async function signUp(page: Page, name: string) {
  const username = `${name}-${randomUUID().slice(0, 8)}`
  await page.goto('/sign-up')
  await ready(page)
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Email').fill(`${username}@example.com`)
  await page.getByLabel('Password').fill('a long enough password')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Hello' })).toBeVisible()
  return username
}

/** React answers clicks only once it has taken over the page. */
export async function ready(page: Page) {
  await page.waitForLoadState('networkidle')
}

/** New games are planned for next Friday, so starting one asks about the day. */
export async function startClock(page: Page) {
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Start and move it to today' }).click()
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
}

/** `by` is someone who is still in, or "Skip". */
export async function knockOut(page: Page, name: string, by: string) {
  await page
    .getByRole('button', { name: `${name} is out`, exact: true })
    .click()
  await page.getByRole('dialog').getByRole('button', { name: by }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}

export async function expectNoSidewaysScroll(page: Page) {
  const tooWide = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth <= width) return []
    return [...document.querySelectorAll('body *')]
      .filter((element) => element.getBoundingClientRect().right > width)
      .slice(0, 5)
      .map((element) => element.outerHTML.slice(0, 160))
  })
  expect(tooWide).toEqual([])
}

/** Screenshots to look at by hand: SHOTS=1 bun run test:e2e */
export async function shot(page: Page, name: string) {
  if (!process.env.SHOTS) return
  const path = `test-results/shots/${name}`
  await page.screenshot({ path: `${path}.png` })
  const dark = (on: boolean) =>
    page.evaluate(
      (to) => document.documentElement.classList.toggle('dark', to),
      on,
    )
  await dark(true)
  // Buttons fade to their new color.
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${path}-dark.png` })
  await dark(false)
}
