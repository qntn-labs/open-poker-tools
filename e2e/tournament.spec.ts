import { expect, test } from '@playwright/test'
import {
  expectNoSidewaysScroll,
  knockOut,
  newPerson,
  ready,
  shot,
  signUp,
  startClock,
} from './helpers'

test('an evening of poker, run from a phone and shown on a TV', async ({
  browser,
}) => {
  // A whole game, with three people watching each other's screens.
  test.setTimeout(60_000)
  const host = await newPerson(browser)
  await signUp(host, 'host')

  await host.goto('/tournaments/new')
  await ready(host)
  await host.getByLabel('Name', { exact: true }).fill('Friday night poker')
  await host.getByText('Tables', { exact: true }).click()
  await host.getByLabel('Seats per table').fill('3')
  await host.getByText('Prizes', { exact: true }).click()
  await host.getByLabel('Bounties').selectOption('fixed')
  await host.getByLabel('Bounty, out of the buy-in').fill('5')
  await host.getByRole('button', { name: 'Create game' }).click()
  await expect(
    host.getByRole('heading', { name: 'Friday night poker' }),
  ).toBeVisible()
  const link = host.url()
  await expect(host.getByRole('cell', { name: 'Break' }).first()).toBeVisible()
  await shot(host, 'planned')

  // A friend follows the link, creates an account and registers.
  const friend = await newPerson(browser)
  const friendName = await signUp(friend, 'friend')
  await friend.goto(link)
  await ready(friend)
  await friend.getByRole('button', { name: 'Join this game' }).click()
  await expect(
    friend.getByRole('button', { name: 'Leave this game' }),
  ).toBeVisible()
  await expect(friend.getByRole('link', { name: 'Run the game' })).toBeHidden()

  await host.getByRole('link', { name: 'Run the game' }).click()
  for (const guest of ['Ana', 'Bruno', 'Chloe', 'Dries']) {
    await host.getByPlaceholder('Add a player by name').fill(guest)
    await host.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(
      host.getByRole('button', { name: `${guest} buys in` }),
    ).toBeVisible()
  }
  for (const name of [friendName, 'Ana', 'Bruno', 'Chloe', 'Dries'])
    await host.getByRole('button', { name: `${name} buys in` }).click()
  await host.getByRole('button', { name: 'Draw seats' }).click()
  await expect(host.getByText('Tables', { exact: true })).toBeVisible()
  await friend.reload()
  await expect(
    friend.getByText(/^Table [12], seat [1-3]$/).filter({ visible: true }),
  ).toBeVisible()
  await startClock(host)
  await expect(host.getByRole('button', { name: 'Pause' })).toBeVisible()

  // The TV needs no account, only the code.
  const code = await host.locator('a[href^="/tv/"]').innerText()
  const tv = await newPerson(browser, {
    viewport: { width: 1920, height: 1080 },
  })
  await tv.goto('/tv')
  await ready(tv)
  await tv.getByRole('textbox').fill(code.trim())
  await tv.keyboard.press('Enter')
  await expect(tv.getByText('25 / 50').first()).toBeVisible()
  await expect(tv.getByText('5 of 5')).toBeVisible()
  await expect(tv.getByRole('timer')).toHaveText(/^19:/)
  await shot(tv, 'tv')
  await expectNoSidewaysScroll(tv)

  await host.getByRole('button', { name: 'Bruno is out' }).click()
  await shot(host, 'knockout')
  await host.getByRole('dialog').getByRole('button', { name: 'Ana' }).click()
  await expect(tv.getByText('4 of 5')).toBeVisible()

  // A mistake is one tap to undo, and the TV follows.
  await host.getByRole('button', { name: 'Undo: Bruno is out' }).click()
  await expect(tv.getByText('5 of 5')).toBeVisible()

  await knockOut(host, 'Bruno', 'Ana')
  await host.getByRole('button', { name: 'Bruno re-enters' }).click()
  await expect(tv.getByText('5 of 6')).toBeVisible()

  // A tap too many: the re-entry is taken back, and then made again.
  await host.getByRole('button', { name: 'Undo: Bruno re-entered' }).click()
  await expect(tv.getByText('4 of 5')).toBeVisible()
  await host.getByRole('button', { name: 'Bruno re-enters' }).click()
  await host.getByRole('button', { name: 'Correct Bruno' }).click()
  await expect(
    host.getByRole('button', { name: 'Undo the re-entry' }),
  ).toBeVisible()
  await shot(host, 'correct')
  await host.getByRole('button', { name: 'Close' }).click()

  await host.getByRole('button', { name: 'Next level' }).click()
  await expect(tv.getByText('Level 2').first()).toBeVisible()

  // Seats are drawn at random. One player out at each table leaves two tables
  // with three players, whatever the draw was.
  const tableOf = async (name: string) =>
    (
      await host
        .getByRole('listitem')
        .filter({ has: host.getByText(name, { exact: true }) })
        .first()
        .innerText()
    ).match(/Table (\d)/)?.[1]
  const brunosTable = await tableOf('Bruno')
  const others = [friendName, 'Chloe', 'Dries']
  const tables = await Promise.all(others.map(tableOf))
  const [second = ''] = others.filter((_, i) => tables[i] !== brunosTable)
  const [third = '', fourth = ''] = others.filter((name) => name !== second)
  await knockOut(host, 'Bruno', 'Ana')
  await knockOut(host, second, 'Ana')

  // Told later: they went out in the other order, and not by Ana.
  const dialog = host.getByRole('dialog')
  await host.getByRole('button', { name: `Correct ${second}` }).click()
  await dialog.getByLabel('Knocked out by').selectOption(third)
  await expect(host.getByText(`by ${third}`)).toBeVisible()
  await expect(dialog.getByText('Out in 4th place')).toBeVisible()
  await shot(host, 'correct-knockout')
  await dialog.getByRole('button', { name: 'Went out before Bruno' }).click()
  await expect(dialog.getByText('Out in 5th place')).toBeVisible()
  await dialog.getByRole('button', { name: 'Went out after Bruno' }).click()
  await expect(dialog.getByText('Out in 4th place')).toBeVisible()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await host.getByText('Bought back in').scrollIntoViewIfNeeded()
  await shot(host, 'bought-back-in')
  // Anyone who is out can come back, not only the last.
  await host.getByRole('button', { name: 'Correct Bruno' }).click()
  await dialog.getByRole('button', { name: 'Not out, back in play' }).click()
  await expect(tv.getByText('4 of 6')).toBeVisible()
  await knockOut(host, 'Bruno', 'Ana')
  await friend.reload()
  await expect(friend.getByRole('cell', { name: 'Now' })).toBeVisible()
  await shot(friend, 'live')
  await shot(host, 'run')
  await expectNoSidewaysScroll(host)
  // Three players fit on one table, so the other one is broken up.
  await expect(host.getByText(/^Break table/)).toBeVisible()
  await shot(host, 'break')
  await host.getByRole('button', { name: 'Move everyone' }).click()
  await expect(host.getByText(/^Break table/)).toBeHidden()
  await host.getByText('Tables', { exact: true }).click()
  await host.getByRole('button', { name: /^Move Ana/ }).click()
  await shot(host, 'move')
  await host.getByRole('button', { name: `Swap with ${third}` }).click()
  await expect(host.getByRole('dialog')).toBeHidden()

  await knockOut(host, third, 'Ana')
  // Only Ana can have done the last one, so nobody is asked.
  await host.getByRole('button', { name: `Undo: ${third} is out` }).waitFor()
  await host.getByRole('button', { name: `${fourth} is out` }).click()

  await expect(host.getByText('Ana wins')).toBeVisible()
  await shot(host, 'winner')
  await host.getByRole('button', { name: 'Finish and save' }).click()
  await expect(host.getByText('This game is finished')).toBeVisible()
  await expect(tv.getByText('Game over')).toBeVisible()

  await host.getByRole('button', { name: `Correct ${fourth}` }).click()
  await dialog.getByLabel('Knocked out by').selectOption({ index: 0 })
  await expect(host.getByText('by Ana')).toHaveCount(3)
  await shot(host, 'correct-finished')
  await dialog.getByRole('button', { name: 'Close' }).click()

  // The friend sees the result on their own phone.
  await friend.reload()
  await expect(friend.getByRole('heading', { name: 'Results' })).toBeVisible()
  await shot(friend, 'results')
  await friend.goto('/results')
  await ready(friend)
  await expect(friend.getByText('paid in')).toBeVisible()
  await expectNoSidewaysScroll(friend)
  await expectNoSidewaysScroll(friend)
})

test('a private tournament does not exist for others', async ({ browser }) => {
  const host = await newPerson(browser)
  await signUp(host, 'host')
  await host.goto('/tournaments/new')
  await ready(host)
  await host.getByLabel('Name', { exact: true }).fill('Secret game')
  await host.getByLabel('Who can see it').selectOption('private')
  await host.getByRole('button', { name: 'Create game' }).click()
  await expect(host.getByRole('heading', { name: 'Secret game' })).toBeVisible()

  const stranger = await newPerson(browser)
  const response = await stranger.goto(host.url())
  expect(response?.status()).toBe(404)
  await expect(stranger.getByText('Secret game')).toBeHidden()
  expect((await stranger.goto('/admin/users'))?.status()).toBe(404)
})

test('the TV and the run page survive a wifi drop', async ({ browser }) => {
  const host = await newPerson(browser)
  await signUp(host, 'host')
  await host.goto('/tournaments/new')
  await ready(host)
  await host.getByLabel('Name', { exact: true }).fill('Shaky wifi')
  await host.getByRole('button', { name: 'Fit the blinds' }).click()
  await host.getByRole('button', { name: 'Use these blinds' }).click()
  await expect(host.getByText('Your own blinds')).toBeVisible()
  await shot(host, 'form-fitted')
  await host.getByText('Blinds', { exact: true }).click()
  await host
    .getByRole('button', { name: 'Note, add after or remove level 1' })
    .first()
    .click()
  await host.getByLabel('Note', { exact: true }).fill('Pizza is here')
  await host.getByRole('button', { name: 'Close' }).click()
  await host.getByRole('button', { name: 'Create game' }).click()
  await host.getByRole('link', { name: 'Run the game' }).click()
  for (const guest of ['Ana', 'Bruno', 'Chloe']) {
    await host.getByPlaceholder('Add a player by name').fill(guest)
    await host.getByRole('button', { name: 'Add', exact: true }).click()
    await host.getByRole('button', { name: `${guest} buys in` }).click()
  }
  await startClock(host)
  await expect(host.getByRole('button', { name: 'Pause' })).toBeVisible()
  const code = await host.locator('a[href^="/tv/"]').innerText()
  const tv = await newPerson(browser, {
    viewport: { width: 1920, height: 1080 },
  })
  await tv.goto(`/tv/${code.trim()}`)
  await ready(tv)
  await expect(tv.getByText('Pizza is here')).toBeVisible()
  await expect(host.getByText('Pizza is here')).toBeVisible()
  await shot(tv, 'tv-note')
  // Everything fits on the TV at once, with the note too.
  const tooTall = await tv.evaluate(
    () => document.documentElement.scrollHeight - window.innerHeight,
  )
  expect(tooTall).toBeLessThanOrEqual(0)
  await shot(host, 'run-note')

  await tv.context().setOffline(true)
  await host.context().setOffline(true)
  // A tap without a connection changes nothing, and keeps the page.
  await host.getByRole('button', { name: 'Next level' }).click()
  await expect(tv.getByText('No connection')).toBeVisible()
  await expect(host.getByText('Changes cannot be saved')).toBeVisible()
  await expect(tv.getByRole('timer')).toBeVisible()
  await expectNoSidewaysScroll(host)
  await shot(host, 'offline')
  await shot(tv, 'tv-offline')

  // Both catch up by themselves.
  await host.context().setOffline(false)
  await tv.context().setOffline(false)
  await expect(tv.getByText('No connection')).toBeHidden()
  await expect(host.getByText('Changes cannot be saved')).toBeHidden()
  await knockOut(host, 'Bruno', 'Ana')
  await expect(host.getByText('1 knockout')).toBeVisible()
  await expect(tv.getByText('2 of 3')).toBeVisible()
})

test('rebuys and an add-on fill the prize pool', async ({ browser }) => {
  const host = await newPerson(browser)
  await signUp(host, 'host')
  await host.goto('/tournaments/new')
  await ready(host)
  await host.getByLabel('Name', { exact: true }).fill('Rebuy night')
  await host.getByText('Chips and rebuys').click()
  await host.getByLabel('Rebuys per player').fill('2')
  await host.getByLabel('Rebuy price').fill('10')
  await host.getByLabel('Add-on', { exact: true }).selectOption('once')
  await host.getByLabel('Add-on chips').fill('15000')
  await host.getByLabel('Rebuy price').scrollIntoViewIfNeeded()
  await shot(host, 'rebuy-settings')
  await expectNoSidewaysScroll(host)
  await host.getByRole('button', { name: 'Create game' }).click()
  await expect(host.getByText('Up to 2, €10 for 10,000 chips')).toBeVisible()
  await host.getByText('The rules').scrollIntoViewIfNeeded()
  await shot(host, 'rebuy-rules')
  await host.getByRole('link', { name: 'Run the game' }).click()
  for (const guest of ['Ana', 'Bartholomew the Third', 'Chloe']) {
    await host.getByPlaceholder('Add a player by name').fill(guest)
    await host.getByRole('button', { name: 'Add', exact: true }).click()
    await host.getByRole('button', { name: `${guest} buys in` }).click()
  }
  await host.getByRole('button', { name: 'Draw seats' }).click()
  await startClock(host)

  await host.getByRole('button', { name: 'Rebuy for Ana' }).click()
  await shot(host, 'rebuy-dialog')
  await host.getByRole('button', { name: /^Rebuy: €10/ }).click()
  await expect(host.getByText('€70', { exact: true })).toBeVisible()
  await host.getByRole('button', { name: 'Rebuy for Ana' }).click()
  await host.getByRole('button', { name: /^Add-on: €20/ }).click()
  await expect(host.getByText('€90', { exact: true })).toBeVisible()
  await expect(host.getByText('18,333')).toBeVisible()
  await shot(host, 'rebuy-run')
  await expectNoSidewaysScroll(host)

  // A mistake is undone in the same place.
  await host.getByRole('button', { name: 'Rebuy for Ana' }).click()
  await host.getByRole('button', { name: 'Undo the add-on' }).click()
  await expect(host.getByText('€70', { exact: true })).toBeVisible()
})

test('the last players make a deal by chips', async ({ browser }) => {
  const host = await newPerson(browser)
  await signUp(host, 'host')
  await host.goto('/tournaments/new')
  await ready(host)
  await host.getByLabel('Name', { exact: true }).fill('Late night')
  await host.getByText('Chips and rebuys').click()
  await host.getByLabel('Rebuys per player').fill('1')
  await host.getByLabel('Rebuy price').fill('10')
  await host.getByRole('button', { name: 'Create game' }).click()
  await host.getByRole('link', { name: 'Run the game' }).click()
  for (const guest of ['Ana', 'Bruno', 'Chloe', 'Dries', 'Emma']) {
    await host.getByPlaceholder('Add a player by name').fill(guest)
    await host.getByRole('button', { name: 'Add', exact: true }).click()
    await host.getByRole('button', { name: `${guest} buys in` }).click()
  }
  await startClock(host)
  await expect(host.getByRole('button', { name: 'Pause' })).toBeVisible()
  await expect(host.getByRole('button', { name: 'Make a deal' })).toBeHidden()
  await knockOut(host, 'Emma', 'Ana')
  await knockOut(host, 'Dries', 'Skip')
  await host.getByRole('button', { name: 'Undo: Dries is out' }).waitFor()
  await host.getByRole('button', { name: 'Rebuy for Ana' }).click()
  await host.getByRole('button', { name: /^Rebuy: €10/ }).click()
  await expect(host.getByText('€110', { exact: true })).toBeVisible()
  await shot(host, 'deal-button')

  await host.getByRole('button', { name: 'Make a deal' }).click()
  const save = host.getByRole('button', { name: 'Save the deal and finish' })
  await expect(save).toBeDisabled()
  await host.getByLabel('Chips of Ana').fill('35000')
  await host.getByLabel('Chips of Bruno').fill('15000')
  await host.getByLabel('Chips of Chloe').fill('10000')
  await expect(host.getByLabel('Chips of Ana')).toHaveValue('35,000')
  // The rebuy counts too: five stacks and one more.
  await expect(host.getByText('60,000 of 60,000 chips counted')).toBeVisible()
  await expectNoSidewaysScroll(host)
  await shot(host, 'deal-chips')
  await host.getByRole('button', { name: 'Evenly' }).click()
  await shot(host, 'deal-even')
  await host.getByRole('button', { name: 'By chips' }).click()
  await save.click()
  await expect(host.getByText('This game is finished')).toBeVisible()
  await expect(host.getByText('Made a deal')).toBeVisible()
  await shot(host, 'deal-done')

  const code = await host.locator('a[href^="/tv/"]').innerText()
  await host.getByRole('link', { name: 'Late night' }).click()
  await expect(host.getByText('made a deal and split')).toBeVisible()
  await host.getByText('made a deal and split').scrollIntoViewIfNeeded()
  await expectNoSidewaysScroll(host)
  await shot(host, 'deal-page')

  // An even deal shares first place, and the TV forgets it on reopening.
  await host.goBack()
  const tv = await newPerson(browser, {
    viewport: { width: 1920, height: 1080 },
  })
  await tv.goto(`/tv/${code.trim()}`)
  await ready(tv)
  const reopen = async () => {
    await host.getByRole('button', { name: 'Reopen' }).click()
    await host
      .getByRole('dialog')
      .getByRole('button', { name: 'Reopen' })
      .click()
  }
  await reopen()
  await host.getByRole('button', { name: 'Make a deal' }).click()
  await host.getByRole('button', { name: 'Evenly' }).click()
  await save.click()
  await expect(tv.getByText('1st', { exact: true })).toHaveCount(3)
  await reopen()
  await expect(tv.getByText('Game over')).toBeHidden()
  await expect(tv.getByText('1st', { exact: true })).toHaveCount(1)
})

test('a game can be called off and brought back', async ({ browser }) => {
  const host = await newPerson(browser)
  await signUp(host, 'host')
  await host.goto('/tournaments/new')
  await ready(host)
  await host.getByLabel('Name', { exact: true }).fill('Snow night')
  await host.getByText('Tables', { exact: true }).click()
  const tomorrow = new Date(Date.now() + 24 * 3_600_000)
    .toISOString()
    .slice(0, 10)
  await host.getByLabel('Starts', { exact: true }).fill('2035-01-12T19:00')
  await host.getByLabel('Sign-up opens').fill(`${tomorrow}T10:00`)
  await host.getByRole('button', { name: 'Create game' }).click()
  await expect(host.getByRole('heading', { name: 'Snow night' })).toBeVisible()
  await expect(host.getByText('Sign-up opens')).toBeVisible()
  const friend = await newPerson(browser)
  await signUp(friend, 'friend')
  await friend.goto(host.url())
  await ready(friend)
  await expect(
    friend.getByRole('button', { name: 'Join this game' }),
  ).toBeHidden()
  await shot(friend, 'sign-up-later')
  await expectNoSidewaysScroll(friend)

  await host.getByRole('link', { name: 'Edit' }).click()
  const cancel = host.getByRole('button', { name: 'Cancel this game' })
  await cancel.scrollIntoViewIfNeeded()
  await shot(host, 'cancel')
  await cancel.click()
  await host.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(host.getByText('Canceled', { exact: true })).toBeVisible()
  await shot(host, 'canceled')
  await expectNoSidewaysScroll(host)
  await friend.reload()
  await expect(friend.getByText('Canceled', { exact: true })).toBeVisible()
  await host.goto('/tournaments')
  await expect(host.getByText('Canceled', { exact: true })).toBeVisible()
  await host.getByRole('link', { name: /Snow night/ }).click()
  await host.getByRole('button', { name: 'Bring it back' }).click()
  await expect(host.getByRole('link', { name: 'Run the game' })).toBeVisible()

  await host.goto('/account')
  await ready(host)
  const emails = host.getByLabel('Emails about changes')
  await emails.scrollIntoViewIfNeeded()
  await emails.uncheck()
  await shot(host, 'alerts')
  await host.reload()
  await expect(emails).not.toBeChecked()
})

test('a guest turns out to have an account', async ({ browser }) => {
  const host = await newPerson(browser)
  await signUp(host, 'host')
  const friend = await newPerson(browser)
  const friendName = await signUp(friend, 'friend')

  await host.goto('/tournaments/new')
  await ready(host)
  await host.getByLabel('Name', { exact: true }).fill('First evening')
  await host.getByRole('button', { name: 'Create game' }).click()
  await expect(
    host.getByRole('heading', { name: 'First evening' }),
  ).toBeVisible()
  const link = host.url()
  await host.getByRole('link', { name: 'Run the game' }).click()
  for (const guest of [friendName, 'Ana']) {
    await host.getByPlaceholder('Add a player by name').fill(guest)
    await host.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(
      host.getByRole('button', { name: `${guest} buys in` }),
    ).toBeVisible()
  }

  // The friend did not know they were added already.
  await friend.goto(link)
  await ready(friend)
  await friend.getByRole('button', { name: 'Join this game' }).click()
  await host.reload()
  await shot(host, 'twice')
  await host.getByRole('button', { name: 'It is the same person' }).click()
  await expect(host.getByText('is here twice')).toBeHidden()
  await expect(
    host.getByRole('button', { name: `${friendName} buys in` }),
  ).toHaveCount(1)

  // From the game page, to an account that does not exist.
  await host.getByRole('link', { name: 'First evening' }).click()
  await host.getByRole('button', { name: 'Account of Ana' }).click()
  await host.getByLabel('Username of their account').fill('nobody at all')
  await host.getByRole('button', { name: 'Link to this account' }).click()
  await expect(host.getByText('Nobody is called nobody at all')).toBeVisible()
  await shot(host, 'link')
  await expectNoSidewaysScroll(host)
})
