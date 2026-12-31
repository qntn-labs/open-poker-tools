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
  const series = page.url()

  await page.goto('/tournaments/new')
  await ready(page)
  await expect(page.getByText('Work night')).toBeVisible()
  await expect(
    page.getByLabel('Place').getByRole('option', { name: 'The garage' }),
  ).toBeAttached()
  await page.getByLabel('Name', { exact: true }).fill('First night')
  await page.getByText('More settings').click()
  await page.getByLabel('Series').selectOption({ label: 'Winter league' })
  await page.getByRole('button', { name: 'Create tournament' }).click()
  await page.getByRole('link', { name: 'Run the game' }).click()
  for (const guest of ['Ana', 'Bruno']) {
    await page.getByPlaceholder('Add a guest by name').fill(guest)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await page.getByRole('button', { name: `${guest} buys in` }).click()
  }
  await page.getByRole('button', { name: 'Start' }).click()
  await page.getByRole('button', { name: 'Bruno is out' }).click()
  await page.getByRole('button', { name: 'Finish and save' }).click()
  await expect(page.getByText('This game is finished')).toBeVisible()

  // The result counts for the series at once.
  await page.goto(series)
  await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible()
  await expect(page.getByText('1 game · 1 win · won €40')).toBeVisible()
  await expectNoSidewaysScroll(page)
  await shot(page, 'series')
})
