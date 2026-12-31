import { expect, test } from '@playwright/test'
import {
  expectNoSidewaysScroll,
  newPerson,
  ready,
  shot,
  signUp,
} from './helpers'

test('equity calculator deals cards and shows exact odds', async ({
  browser,
}) => {
  const page = await newPerson(browser)
  await page.goto('/equity')
  await ready(page)
  const tap = async (suit: string, ...cards: string[]) => {
    await page.getByRole('button', { name: suit, exact: true }).click()
    for (const card of cards)
      await page.getByRole('button', { name: `${card} of ${suit}` }).click()
  }
  await tap('Spades', 'Ace', 'King')
  await tap('Hearts', 'Queen')
  await tap('Diamonds', 'Queen')
  await tap('Spades', 'Jack', '10', '2')
  // A made flush against a pair that needs runners.
  await expect(page.getByText('Exact')).toBeVisible()
  await expect(page.getByText('Flush', { exact: true })).toBeVisible()
  await expectNoSidewaysScroll(page)
  await shot(page, 'equity')
})

test('series, places and structures can be saved and reused', async ({
  browser,
}) => {
  const page = await newPerson(browser)
  await signUp(page, 'host')

  await page.goto('/account/places')
  await ready(page)
  await page.getByRole('button', { name: 'Add a place' }).click()
  await page.getByLabel('Name', { exact: true }).fill('The garage')
  await page.getByLabel('Address').fill('Main street 1')
  await page.getByRole('button', { name: 'Save place' }).click()
  await expect(page.getByText('The garage')).toBeVisible()

  await page.goto('/account/structures')
  await ready(page)
  await page.getByRole('button', { name: 'Add a structure' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Work night')
  await expectNoSidewaysScroll(page)
  await shot(page, 'structure')
  await page.getByRole('button', { name: 'Save structure' }).click()
  await expect(page.getByText('Work night')).toBeVisible()

  await page.goto('/series/new')
  await ready(page)
  await page.getByLabel('Name', { exact: true }).fill('Winter league')
  await page.getByLabel('Usual place').selectOption({ label: 'The garage' })
  await page.getByRole('button', { name: 'Create series' }).click()
  await expect(
    page.getByRole('heading', { name: 'Winter league' }),
  ).toBeVisible()
  await shot(page, 'series')

  await page.goto('/tournaments/new')
  await expect(page.getByText('Work night')).toBeVisible()
  await expect(
    page.getByLabel('Place').getByRole('option', { name: 'The garage' }),
  ).toBeAttached()
})
