import { afterEach, describe, expect, test } from 'vitest'
import { applyAppearance, loadAppearance } from './appearance'

function setUpHead() {
  document.head.innerHTML = `
    <meta name="theme-color" media="(prefers-color-scheme: light)" content="#faf7f0" />
    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0f0e0d" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" data-app-icon />`
}

const metas = () =>
  [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => [m.getAttribute('media'), m.content])
const icon = () => document.querySelector<HTMLLinkElement>('link[data-app-icon]')!.getAttribute('href')

describe('status bar colour and tab icon follow the app theme', () => {
  afterEach(() => {
    document.head.innerHTML = ''
  })

  test('a dark or light choice in the app wins over the phone; "Match phone" hands back to it', () => {
    setUpHead()
    const prefs = loadAppearance()

    applyAppearance({ ...prefs, theme: 'dark' })
    expect(metas()).toEqual([[null, '#0f0e0d'], [null, '#0f0e0d']])
    expect(icon()).toBe('/favicon-dark.svg')

    applyAppearance({ ...prefs, theme: 'light' })
    expect(metas()).toEqual([[null, '#faf7f0'], [null, '#faf7f0']])
    expect(icon()).toBe('/favicon-light.svg')

    applyAppearance({ ...prefs, theme: 'system' })
    expect(metas()).toEqual([
      ['(prefers-color-scheme: light)', '#faf7f0'],
      ['(prefers-color-scheme: dark)', '#0f0e0d'],
    ])
    expect(icon()).toBe('/favicon.svg')
  })
})
