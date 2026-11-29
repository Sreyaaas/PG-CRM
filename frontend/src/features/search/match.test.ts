import { describe, expect, test } from 'vitest'
import { highlightParts, matchScore, queryWords } from './match'

const score = (q: string, primary: string, secondary?: string, phone?: string) =>
  matchScore(queryWords(q), { primary, secondary, phone })

describe('search matching', () => {
  test('every word must match the start of a word, in any order', () => {
    expect(score('sid jain', 'Siddharth Jain')).toBeGreaterThan(0)
    expect(score('jain sid', 'Siddharth Jain')).toBeGreaterThan(0)
    expect(score('sid kumar', 'Siddharth Jain')).toBe(0)
    expect(score('dharth', 'Siddharth Jain')).toBe(0) // middle of a word is not a match
  })

  test('bed and room labels match by their parts', () => {
    expect(score('102', 'Siddharth Jain', '102-A 102')).toBeGreaterThan(0)
    expect(score('102-a', 'Siddharth Jain', '102-A 102')).toBeGreaterThan(0)
    expect(score('sid 102', 'Siddharth Jain', '102-A 102')).toBeGreaterThan(0)
  })

  test('one slip is forgiven in longer words', () => {
    expect(score('siddarth', 'Siddharth Jain')).toBeGreaterThan(0)
    expect(score('pooj', 'Pooja Gowda')).toBeGreaterThan(0)
    expect(score('gowdaa', 'Pooja Gowda')).toBeGreaterThan(0)
    expect(score('pja', 'Pooja Gowda')).toBe(0) // short words must be exact
    expect(score('leak', 'Overdue rent', 'late unpaid')).toBe(0) // no slips in keywords, or in 4-letter words
  })

  test('4+ digits match anywhere in the phone', () => {
    expect(score('12345', 'Siddharth Jain', '', '+91 98450 12345')).toBeGreaterThan(0)
    expect(score('123', 'Siddharth Jain', '', '9845012345')).toBe(0)
  })

  test('closer matches score higher: name over other text, start of name over a later word', () => {
    expect(score('sid', 'Siddharth Jain')).toBeGreaterThan(score('sid', 'Jaideep Sid'))
    expect(score('wifi', 'Wifi down')).toBeGreaterThan(score('wifi', 'Fan broken', 'wifi'))
    expect(score('siddharth', 'Siddharth Jain')).toBeGreaterThan(score('siddarth', 'Siddharth Jain'))
  })

  test('highlights the typed start of each word', () => {
    expect(highlightParts('Siddharth Jain', ['sid', 'ja'])).toEqual([
      { text: 'Sid', hit: true },
      { text: 'dharth', hit: false },
      { text: ' ', hit: false },
      { text: 'Ja', hit: true },
      { text: 'in', hit: false },
    ])
  })
})
