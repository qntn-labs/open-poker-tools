import { expect, test } from '@playwright/test'
import {
  expectNoSidewaysScroll,
  newPerson,
  ready,
  shot,
  signUp,
  startClock,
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
  await page.getByRole('button', { name: 'Fit the blinds' }).click()
  await page.getByLabel('Players').fill('12')
  await page.getByLabel('Hours to play').fill('5')
  await expect(page.getByText('The game should end around')).toBeVisible()
  await shot(page, 'calculator')
  await page.getByRole('button', { name: 'Use these blinds' }).click()
  await expect(page.getByText('Swap the 25 chips')).toBeVisible()
  await page
    .getByRole('button', { name: 'Note, add after or remove level 1' })
    .first()
    .click()
  await page.getByLabel('Note', { exact: true }).fill('Pizza is here')
  await shot(page, 'level-note')
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByText('Pizza is here')).toBeVisible()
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
  await page.getByLabel('Series').selectOption({ label: 'Winter league' })
  await expect(page.getByLabel('Place')).toHaveValue(/.+/)
  await expectNoSidewaysScroll(page)
  await shot(page, 'new-game')
  // A place can be added without leaving the form, or saving the game.
  await page.getByLabel('Place').selectOption('Add a new place…')
  const place = page.getByRole('dialog')
  await place.getByLabel('Name').fill('The attic')
  await place.getByLabel('Address').fill('Main street 2')
  await shot(page, 'new-place')
  await place.getByRole('button', { name: 'Save place' }).click()
  await expect(place).toBeHidden()
  await expect(page.getByLabel('Place').locator('option:checked')).toHaveText(
    'The attic',
  )
  await page.getByText('Tables', { exact: true }).click()
  await page.getByLabel('Player limit').fill('1')
  await page.getByText('Tables', { exact: true }).click()
  await expect(page.getByText('Up to 1 player')).toBeVisible()
  // The mistake is out of sight, so its group opens again.
  await page.getByRole('button', { name: 'Create game' }).click()
  await expect(page.getByText('Allow at least 2 players')).toBeInViewport()
  await expect(page.getByLabel('Player limit')).toBeFocused()
  await page.getByLabel('Player limit').fill('')
  await page.getByRole('button', { name: 'Create game' }).click()
  await page.getByRole('link', { name: 'Run the game' }).click()
  for (const guest of ['Ana', 'Bruno']) {
    await page.getByPlaceholder('Add a player by name').fill(guest)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await page.getByRole('button', { name: `${guest} buys in` }).click()
  }
  await startClock(page)
  await page.getByRole('button', { name: 'Bruno is out' }).click()
  await page.getByRole('button', { name: 'Finish and save' }).click()
  await expect(page.getByText('This game is finished')).toBeVisible()

  // The result counts for the series at once.
  await page.goto(series)
  await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible()
  await expect(
    page.getByText('1 game · 1 win · 1 knockout · won €40'),
  ).toBeVisible()
  await expectNoSidewaysScroll(page)
  await shot(page, 'series')
})

test('a hand can be recorded, replayed and shared', async ({ browser }) => {
  const page = await newPerson(browser)
  await signUp(page, 'hero')
  await page.goto('/hands/new')
  await ready(page)
  const button = (name: string) => page.getByRole('button', { name })
  const tap = async (suit: string, ...cards: string[]) => {
    await page.getByRole('button', { name: suit, exact: true }).click()
    for (const card of cards) await button(`${card} of ${suit}`).click()
  }

  await page.getByLabel('Players').selectOption('3')
  await button('Choose card 1').click()
  await tap('Spades', 'King')
  await tap('Hearts', 'King')
  await expectNoSidewaysScroll(page)
  await shot(page, 'hand-setup')
  await button('Start the hand').click()

  // The button raises, the small blind calls, the big blind folds.
  await button('½ pot').click()
  await shot(page, 'hand-raise')
  await button('Raise to 225').click()
  await button('Call 175').click()
  await button('Fold').click()
  // A reload in the middle of a hand loses nothing.
  await page.reload()
  await ready(page)
  await expect(page.getByText('Deal the flop')).toBeVisible()
  await tap('Clubs', '2', '7')
  await shot(page, 'hand-flop')
  await tap('Diamonds', '9')
  await button('Check').click()
  await button('All-in').click()
  await button('Bet 9,775').click()
  await button('Undo').click()
  await button('All-in').click()
  await button('Bet 9,775').click()
  await button('Call 9,775').click()
  await tap('Hearts', 'Jack')
  await tap('Clubs', '3')
  await expect(page.getByText('What did SB show?')).toBeVisible()
  await tap('Spades', 'Ace', 'Queen')
  await expect(page.getByText('gets 20,100')).toBeVisible()
  await expectNoSidewaysScroll(page)
  await shot(page, 'hand-done')
  await button('Save the hand').click()

  await expect(
    page.getByRole('heading', { name: 'KK from the BTN' }),
  ).toBeVisible()
  await button('Next step').click()
  await expect(
    page.getByRole('status').getByText('raises to 225'),
  ).toBeVisible()
  await expectNoSidewaysScroll(page)
  await shot(page, 'hand-replay')

  const friend = await newPerson(browser)
  await friend.goto(page.url())
  await expect(friend.getByText('KK from the BTN')).toBeHidden()
  await button('Share with a link').click()
  await expect(button('Copy the link')).toBeVisible()
  await friend.reload()
  await expect(
    friend.getByRole('heading', { name: 'KK from the BTN' }),
  ).toBeVisible()
  await expect(
    friend.getByRole('button', { name: 'Stop sharing' }),
  ).toBeHidden()

  await page.goto('/hands')
  await expect(page.getByText('+10,100')).toBeVisible()
  await shot(page, 'hands')
})
