import { expect, it } from 'vitest'
import { formatMoney, moneyInput, ordinal, parseMoney } from './format'

it.each([
  ['20', 2000],
  ['12.5', 1250],
  ['12,50', 1250],
  ['0.07', 7],
  ['19.99', 1999],
  ['', null],
  ['12.505', null],
  ['-5', null],
  ['abc', null],
])('reads %j as %s cents', (text, cents) => {
  expect(parseMoney(text)).toBe(cents)
  if (cents !== null) expect(parseMoney(moneyInput(cents))).toBe(cents)
})

it('writes money and places for people', () => {
  expect(formatMoney(2000, 'EUR')).toBe('€20')
  expect(formatMoney(1250, 'USD')).toBe('$12.50')
  expect([1, 2, 3, 4, 11, 21, 112].map(ordinal)).toEqual([
    '1st',
    '2nd',
    '3rd',
    '4th',
    '11th',
    '21st',
    '112th',
  ])
})
