import { expect, test } from '@playwright/test'

test.use({ timezoneId: 'Asia/Kolkata' })

test('daily check-in and local dashboard date roll over without reloading', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-07T23:59:00+05:30') })
  await page.goto('/')
  await expect(page.locator('.dashboard-date')).toHaveText('Monday, December 7')
  await page.getByRole('link', { name: 'Habits' }).click()
  await page.getByLabel('Habit name').fill('Stretch')
  await page.getByRole('button', { name: 'Add habit' }).click()
  const habit = page.getByRole('checkbox', { name: 'Complete Stretch today' })
  await habit.check()
  await expect(habit).toBeEnabled()
  await expect(habit).toBeChecked()
  await page.clock.fastForward(65_000)
  await expect(habit).not.toBeChecked()
  await expect(page.getByText('Recent: 2026-12-07')).toBeVisible()
  await page.getByRole('link', { name: 'Today' }).click()
  await expect(page.locator('.dashboard-date')).toHaveText('Tuesday, December 8')
  await expect(page.getByRole('checkbox', { name: 'Complete Stretch today' })).not.toBeChecked()
})

test('two tabs share a single scheduled reminder claim', async ({ context, page }) => {
  await context.addInitScript(() => {
    class TestNotification {
      static permission = 'granted'
      constructor(title: string) {
        if (title === 'Glop has a quick check-in for you') {
          sessionStorage.setItem('test-reminder-count', String(Number(sessionStorage.getItem('test-reminder-count') || '0') + 1))
        }
      }
    }
    Object.defineProperty(window, 'Notification', { configurable: true, value: TestNotification })
  })
  const second = await context.newPage()
  await Promise.all([page.goto('/'), second.goto('/')])
  const count = async () => (await Promise.all([page, second].map(tab => tab.evaluate(() => Number(sessionStorage.getItem('test-reminder-count') || '0'))))).reduce((sum, n) => sum + n, 0)
  await expect.poll(count).toBe(1)
  // An IndexedDB transaction on the reviews store waits behind reminder checks.
  // Reload each tab to also verify that the persisted daily claim is honored.
  await Promise.all([page.reload(), second.reload()])
  await Promise.all([page.getByRole('heading', { name: 'Today', exact: true }).waitFor(), second.getByRole('heading', { name: 'Today', exact: true }).waitFor()])
  for (const tab of [page, second]) {
    await tab.evaluate(async () => {
      const connection = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('resolve-database')
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = connection.transaction('reviews', 'readwrite')
          tx.objectStore('reviews').count()
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        })
      } finally { connection.close() }
    })
  }
  expect(await count()).toBe(1)
})

test.describe('daylight-saving calendar reminders', () => {
  test.use({ timezoneId: 'America/New_York' })

  test('a seven-day reminder is due after a 167-hour spring-forward week', async ({ page }) => {
    await page.addInitScript(() => {
      class TestNotification {
        static permission = 'default'
        constructor(title: string) {
          if (title === 'Glop has a quick check-in for you') sessionStorage.setItem('dst-reminder-shown', 'yes')
        }
      }
      Object.defineProperty(window, 'Notification', { configurable: true, value: TestNotification })
    })
    await page.clock.install({ time: new Date('2026-03-07T00:05:00-05:00') })
    await page.goto('/')
    await page.getByRole('button', { name: 'Save check-in' }).click()
    await expect(page.getByText('Last check-in: 2026-03-07', { exact: false })).toBeVisible()
    await page.clock.setSystemTime(new Date('2026-03-14T00:05:00-04:00'))
    await page.evaluate(() => {
      Object.defineProperty(Notification, 'permission', { configurable: true, value: 'granted' })
      window.dispatchEvent(new Event('focus'))
    })
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('dst-reminder-shown'))).toBe('yes')
  })
})
