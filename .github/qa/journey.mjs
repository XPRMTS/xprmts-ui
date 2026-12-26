import assert from 'node:assert/strict';
export async function runJourney(page, origin) {
  for (const kind of ['bookmark', 'like']) {
    await page.goto(origin + '/' + kind + '-button.html');
    const host = page.locator('xpui-' + kind + '-button');
    const toggle = host.locator('button[aria-pressed]').first();
    await toggle.waitFor();
    assert(await toggle.evaluate((el) => Boolean(el.getAttribute('aria-label') || el.innerText.trim())));
    assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
    await page.keyboard.press('Tab');
    assert(await toggle.evaluate((el) => el.matches(':focus-visible')), 'Tab should focus the toggle');
    for (const key of ['Space', 'Enter']) {
      await page.keyboard.press(key);
      const active = key === 'Space';
      assert.equal(await toggle.getAttribute('aria-pressed'), String(active));
      const event = await page.locator('#detail').innerText();
      assert(event.startsWith(kind + 'change '));
      const detail = JSON.parse(event.slice(event.indexOf(' ')));
      if (kind === 'like') assert.equal(detail.liked, active);
      else assert.equal(detail.saved.length, active ? 2 : 1);
      assert(await toggle.evaluate((el) => el.matches(':focus')));
    }
    if (kind === 'like') {
      await host.evaluate((el) => el.configure({ liked: true, total: 41 }));
      assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
      await toggle.click();
      const result = await page.locator('#detail').innerText();
      assert.deepEqual(JSON.parse(result.slice(result.indexOf(' '))), { liked: false, count: 41 });
    }
    if (kind === 'bookmark') {
      const title = host.locator('strong').first();
      const first = await title.innerText();
      await host.getByRole('button', { name: 'Next print' }).click();
      assert.notEqual(await title.innerText(), first);
      await host.getByRole('button', { name: 'Previous print' }).click();
      assert.equal(await title.innerText(), first);
    }
  }
  return 'Bookmark and Like keyboard toggles, events, focus and print navigation';
}
