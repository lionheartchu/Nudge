async (page) => {
  await page.getByTestId('device-screen').screenshot({ path: 'output/playwright/decide-initial.png' });
  await page.getByRole('button', { name: 'Use this amount' }).click();
  await page.getByRole('heading', { name: 'Your payment plan' }).waitFor();
  await page.getByTestId('device-screen').screenshot({ path: 'output/playwright/plan-initial.png' });
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByTestId('device-screen').screenshot({ path: 'output/playwright/notice-initial.png' });
  return { viewport: page.viewportSize(), screen: await page.getByTestId('device-screen').boundingBox() };
}
