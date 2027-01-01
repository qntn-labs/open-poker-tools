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

test('clubs, places and structures can be saved and reused', async ({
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

  await page.goto('/clubs')
  await ready(page)
  await page.getByRole('link', { name: 'New club' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Thursday club')
  await page.getByLabel('Who can see it').selectOption('private')
  await page.getByLabel('Usual place').selectOption({ label: 'The garage' })
  await expectNoSidewaysScroll(page)
  await shot(page, 'club-form')
  await page.getByRole('button', { name: 'Create club' }).click()
  await expect(
    page.getByRole('heading', { name: 'Thursday club' }),
  ).toBeVisible()
  const club = page.url()
  await page.getByPlaceholder('Name of a new season').fill('Winter league')
  await page.getByPlaceholder('Name of a new season').press('Enter')
  await expect(
    page.getByRole('button', { name: 'Change Winter league' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Change Winter league' }).click()
  await page.getByLabel('Points', { exact: true }).selectOption('places')
  await page.getByRole('button', { name: 'Top 10' }).click()
  await page.getByLabel('Per knockout').fill('2')
  await expect(page.getByText('9 players: 1st 25, 2nd 18')).toBeVisible()
  await shot(page, 'season-form')
  await page.getByRole('button', { name: 'Save season' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByPlaceholder('Name of a guest').fill('Ana')
  await page.getByPlaceholder('Name of a guest').press('Enter')
  await expect(page.getByRole('button', { name: 'Change Ana' })).toBeVisible()

  // A friend opens the invite link, makes an account, and asks to join.
  await page.getByRole('button', { name: 'Invite' }).click()
  await expect(page.getByAltText('QR code of the invite link')).toBeVisible()
  await shot(page, 'club-invite')
  await page
    .context()
    .grantPermissions(['clipboard-read', 'clipboard-write'])
    .catch(() => undefined)
  await page.getByRole('button', { name: 'Copy the link' }).click()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  await page.getByRole('button', { name: 'Close' }).click()
  const friend = await newPerson(browser)
  await friend.goto(club)
  await expect(friend.getByText('Nothing here')).toBeVisible()
  await friend.goto(link)
  await expect(
    friend.getByRole('link', { name: 'Sign in to join' }),
  ).toBeVisible()
  const friendName = await signUp(friend, 'friend')
  await friend.goto(link)
  await ready(friend)
  await shot(friend, 'club-outside')
  await friend.getByRole('button', { name: 'Ask to join' }).click()
  await expect(friend.getByText('You asked to join')).toBeVisible()
  await page.reload()
  await ready(page)
  await shot(page, 'club-request')
  await page.getByRole('button', { name: `Let ${friendName} in` }).click()
  await page.getByRole('button', { name: `Change ${friendName}` }).click()
  await page.getByLabel('Role').selectOption('floor')
  await shot(page, 'club-member')
  await page.getByRole('button', { name: 'Save role' }).click()
  await expect(page.getByText('Floor', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'New game' }).click()
  await expect(page.getByText('Work night')).toBeVisible()
  await expect(
    page.getByLabel('Place').getByRole('option', { name: 'The garage' }),
  ).toBeAttached()
  await page.getByLabel('Name', { exact: true }).fill('First night')
  await expect(page.getByLabel('Club').locator('option:checked')).toHaveText(
    'Thursday club',
  )
  await expect(page.getByLabel('Season').locator('option:checked')).toHaveText(
    'Winter league',
  )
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
  await expect(page.getByText('No answer yet')).toBeVisible()
  // The member says no, and can run the game but not change it.
  await friend.goto(page.url())
  await ready(friend)
  await friend.getByRole('button', { name: 'I can’t make it' }).click()
  await expect(
    friend
      .getByRole('paragraph')
      .filter({ hasText: 'You said you can’t make it' }),
  ).toBeVisible()
  await expect(friend.getByRole('link', { name: 'Run the game' })).toBeVisible()
  await expect(friend.getByRole('link', { name: 'Edit' })).toHaveCount(0)
  await expectNoSidewaysScroll(friend)
  await shot(friend, 'club-game')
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

  // The result counts for the season at once.
  await page.goto(club)
  await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible()
  await expect(
    page.getByText('1 game · 1 win · 1 knockout · won €40'),
  ).toBeVisible()
  await expect(page.getByText(/^27\s*points$/)).toBeVisible()
  await page.getByRole('button', { name: 'Change Winter league' }).click()
  await page.getByRole('button', { name: 'End this season' }).click()
  await expect(page.getByRole('heading', { name: 'Champions' })).toBeVisible()
  await expectNoSidewaysScroll(page)
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot(page, 'club')
  const season = await page
    .getByRole('link', { name: 'Winter league' })
    .getAttribute('href')
  await page.getByRole('link', { name: 'All time' }).click()
  await expect(page).toHaveURL(/period=all/)
  // A cash game: one tap buys in, and the page works out who pays whom.
  await page.getByRole('button', { name: 'New cash game' }).click()
  await page.getByLabel('Blinds').fill('1/2')
  await shot(page, 'cash-form')
  await page.getByRole('button', { name: 'Start cash game' }).click()
  await expect(page.getByText('Nobody is here yet')).toBeVisible()
  for (const name of ['Ana', 'Carla']) {
    await page.getByPlaceholder('Add a player by name').fill(name)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await page.getByRole('button', { name: `${name} buys in for €50` }).click()
  }
  const cashOut = async (name: string, amount: string) => {
    await page.getByRole('button', { name: `Cash out ${name}` }).click()
    await page.getByLabel('Chips they leave with').fill(amount)
    await shot(page, 'cash-out')
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Cash out', exact: true })
      .click()
    await expect(page.getByRole('dialog')).toBeHidden()
  }
  await expect(page.getByText('€100')).toHaveCount(2)
  await expectNoSidewaysScroll(page)
  await shot(page, 'cash-playing')
  await cashOut('Ana', '82.50')
  await cashOut('Carla', '20')
  await expect(page.getByText('€2.50 too much was cashed out')).toBeVisible()
  await page.getByRole('button', { name: 'Change Carla' }).click()
  await page.getByRole('button', { name: 'Undo cash-out of €20' }).click()
  await page.getByLabel('Chips they leave with').fill('17.50')
  await page.getByRole('button', { name: 'Cash out', exact: true }).click()
  await page.getByRole('button', { name: 'End the game' }).click()
  await expect(
    page.getByRole('button', { name: 'Open again to correct' }),
  ).toBeVisible()
  await expect(
    page.getByRole('listitem').filter({ has: page.getByLabel('pays') }),
  ).toHaveText(/Carla.*Ana.*€32.50/)
  await expectNoSidewaysScroll(page)
  await shot(page, 'cash-settled')
  await page.getByRole('link', { name: 'Thursday club' }).click()
  await page.getByRole('link', { name: 'All time' }).click()
  // A name in the ranking opens what that person did in the club.
  await page.getByRole('link', { name: 'Ana 1 game' }).click()
  await expect(page.getByRole('heading', { name: 'Ana' })).toBeVisible()
  await expect(page.getByText('1st of 2', { exact: true })).toBeVisible()
  await expectNoSidewaysScroll(page)
  await shot(page, 'club-player')
  // An old link to a series opens its season.
  const id = new URL(season ?? '', club).searchParams.get('period')
  await page.goto(`/series/${id}`)
  await expect(page).toHaveURL(new RegExp(`/clubs/.*period=${id}`))
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await shot(page, 'club-bottom')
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

test('a phone shares an invite through its own share sheet', async ({
  browser,
}) => {
  const page = await newPerson(browser, { hasTouch: true, isMobile: true })
  await page.addInitScript(() => {
    Object.assign(navigator, {
      share: async (data: ShareData) => {
        document.title = `${data.text} ${data.url}`
      },
    })
  })
  await signUp(page, 'sharer')
  await page.goto('/clubs/new')
  await ready(page)
  await page.getByLabel('Name', { exact: true }).fill('Friday club')
  await page.getByRole('button', { name: 'Create club' }).click()
  await page.getByRole('button', { name: 'Invite' }).click()
  await page.getByRole('button', { name: 'Share the link' }).click()
  await expect(page).toHaveTitle(/^Join Friday club http.*\/clubs\//)
})
