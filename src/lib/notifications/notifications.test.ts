import { describe, expect, it } from 'vitest'
import { newGameMessage, resultsMessage } from './discord'
import { discordWebhookSchema, subscriptionSchema } from './schemas'

const url = 'https://poker.example/tournaments/1'

it('keeps a name from becoming a link, a ping or bold text', () => {
  const message = newGameMessage({
    signUpOpensAt: null,
    name: '@everyone [free](https://evil.example) **now**',
    url,
    startsAt: new Date('2027-01-01T19:00:00Z'),
    place: null,
    buyInCents: 0,
    currency: 'EUR',
  })
  expect(message).toContain(
    String.raw`\@everyone \[free\]\(https\://evil.example\) \*\*now\*\*`,
  )
  expect(message).toContain('<t:1798830000:F>')
})

it('lists ten places, best first', () => {
  const results = Array.from({ length: 12 }, (_, index) => ({
    place: 12 - index,
    name: `P${12 - index}`,
    wonCents: index === 11 ? 5000 : 0,
  }))
  const lines = resultsMessage(
    { name: 'Friday', url, currency: 'EUR' },
    results,
  ).split('\n')
  expect(lines[1]).toBe('1st P1, €50')
  expect(lines[10]).toBe('10th P10')
  expect(lines[11]).toBe('and 2 more players')
})

describe('addresses the server will post to', () => {
  it.each([
    ['https://discord.com/api/webhooks/123/abc-DEF_1', true],
    ['', true],
    ['http://discord.com/api/webhooks/123/abc', false],
    ['https://discord.com.evil.example/api/webhooks/123/abc', false],
    ['https://discord.com@evil.example/api/webhooks/123/abc', false],
    ['https://discord.com/api/webhooks/123/../../users', false],
  ])('webhook %s: %s', (value, allowed) => {
    expect(discordWebhookSchema.safeParse(value).success).toBe(allowed)
  })
  it.each([
    ['https://fcm.googleapis.com/fcm/send/abc', true],
    ['https://updates.push.services.mozilla.com/wpush/v2/abc', true],
    ['https://web.push.apple.com/abc', true],
    ['http://fcm.googleapis.com/abc', false],
    ['https://localhost/abc', false],
    ['https://fcm.googleapis.com:8443/abc', false],
    ['https://evilpush.apple.com/abc', false],
    ['https://fcm.googleapis.com@169.254.169.254/abc', false],
  ])('push %s: %s', (endpoint, allowed) => {
    const keys = { p256dh: 'a', auth: 'b' }
    expect(subscriptionSchema.safeParse({ endpoint, keys }).success).toBe(
      allowed,
    )
  })
})
