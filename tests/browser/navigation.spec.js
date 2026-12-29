import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const { projects, resumes } = JSON.parse(readFileSync(new URL('../../content/profile.json', import.meta.url)));
const routes = { top: '/', research: '/research/', work: '/work/', now: '/now/', about: '/about/' };
for (const p of projects) routes['project-' + p.id] = '/projects/' + p.id + '/';

async function checkPage(page, id) {
  await expect(page.locator('main > [data-page]')).toHaveCount(1);
  await expect(page.locator('main > [data-page="' + id + '"]')).toBeVisible();
  await expect(page.locator('main h1')).toHaveCount(1);
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://kshitiz-tech.com' + routes[id]);
  const layout = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth, viewport: window.innerWidth,
    clipped: [...document.querySelectorAll('main h1,main h2,main p,header nav,table,td,th')]
      .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
      .map(el => el.textContent.slice(0, 60)),
  }));
  expect(layout.width, id + ' is wider than the viewport').toBeLessThanOrEqual(layout.viewport);
  expect(layout.clipped, id + ' contains clipped text').toEqual([]);
}

async function screenshot(page, name) {
  const file = test.info().project.name + '-' + name + '.png';
  await page.screenshot({path: 'test-results/screenshots/' + file, fullPage: true, animations: 'disabled'});
}

test('all pages fit their viewport and all study images load', async ({ page }) => {
  const failures = [];
  page.on('pageerror', e => failures.push(e.message));
  page.on('response', r => { if (r.status() >= 400) failures.push(r.url()); });
  for (const [id, path] of Object.entries(routes)) {
    await page.goto(path);
    await checkPage(page, id);
    expect(await page.evaluate(async () => {
      const imgs = [...document.images];
      imgs.forEach(i => { i.loading = 'eager'; });
      await Promise.all(imgs.map(i => i.decode()));
      return imgs.every(i => i.naturalWidth > 0 && i.alt.trim().length);
    })).toBe(true);
    if (['top', 'research', 'project-shiftguard', 'work', 'about', 'project-wmsv'].includes(id)) await screenshot(page, id);
  }
  expect(failures).toEqual([]);
});

test('home, project link, research, and back button keep pages separate', async ({page}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', {level: 1})).toHaveText('Kshitiz Neupane');
  await expect(page.locator('.home-motto')).toHaveText('Carpe Diem');
  await expect(page.locator('.selection')).toHaveCount(4);
  await page.getByRole('link', {name: 'ShiftGuard', exact: true}).click();
  await checkPage(page, 'project-shiftguard');
  await page.locator('.site-header nav').getByText('Research', {exact: true}).click();
  await checkPage(page, 'research');
  await expect(page.locator('.research-entry')).toHaveCount(4);
  await expect(page.getByRole('link', {name:'Read the paper'})).toHaveAttribute('href', 'https://arxiv.org/abs/2605.17201');
  await page.reload();
  await checkPage(page, 'research');
  await page.goBack();
  await checkPage(page, 'project-shiftguard');
  await page.goForward();
  await checkPage(page, 'research');
  await page.locator('.mark').click();
  await checkPage(page, 'top');
});

test('old bookmarks retain their targets and invalid hashes are harmless', async ({page}) => {
  for (const [id, path] of Object.entries(routes)) {
    if (id === 'top') continue;
    await page.goto('/');
    await page.evaluate(key => { location.hash = key; }, id.replace('project-', 'project/'));
    await expect(page).toHaveURL('http://127.0.0.1:4180' + path);
    await checkPage(page, id);
  }
  await page.goto('/#unknown');
  await checkPage(page, 'top');
});

test('skip link, keyboard menu, outside click and all downloads', async ({page}) => {
  await page.goto('/about/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  const trigger = page.locator('.header-resume');
  await trigger.focus();
  await page.keyboard.press('Enter');
  const list = page.locator('.resume-options');
  await expect(list).toBeVisible();
  const box = await list.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width + 1);
  await page.keyboard.press('Tab');
  await expect(list.locator('a').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.locator('.site-header .mark').focus();
  await expect(list).toBeHidden();
  await trigger.click();
  await page.mouse.click(5, 200);
  await expect(list).toBeHidden();
  for (const resume of resumes) {
    await trigger.click();
    const ready = page.waitForEvent('download');
    await list.locator('a[href$="' + resume.file + '"]').click();
    const file = await ready;
    expect(file.suggestedFilename()).toEqual(resume.file.split('/').pop());
    expect(await file.failure()).toBeNull();
    expect(readFileSync(await file.path()).subarray(0, 5).toString()).toBe('%PDF-');
  }
});

test('filters include all eight projects, with separate data science and ML subsets', async ({page}) => {
  await page.goto('/work/');
  const expected = {
    All: projects.map(p => p.id), 'Machine learning': ['shiftguard','wmsv','bayesian','pca'],
    Software: ['workforge','manageyourhome','money-manager'], 'Data science': ['shiftguard','wmsv','f1','bayesian','pca'],
  };
  for (const [label, ids] of Object.entries(expected)) {
    await page.getByRole('button', {name:label, exact:true}).click();
    await expect(page.locator('.filters [aria-pressed=true]')).toHaveText(label);
    await expect(page.locator('.filters [role=status]')).toHaveText(ids.length + ' projects');
    expect(await page.locator('.project:visible').evaluateAll(items => items.map(i => i.id.slice(8)))).toEqual(ids);
  }
  await page.locator('#project-f1 h2 a').click();
  await checkPage(page, 'project-f1');
  await page.goBack();
  await expect(page.locator('.filters [aria-pressed=true]')).toHaveText('Data science');
  await page.reload();
  await expect(page.locator('.filters [aria-pressed=true]')).toHaveText('Data science');
});

test('ShiftGuard shows the right ranking and confidence interval for each dataset', async ({page}) => {
  await page.goto('/projects/shiftguard/');
  const choices = [
    ['Pooled', 'Max. Wasserstein', '0.799', '0.760–0.832'],
    ['Electricity', 'PSI', '0.933', '0.903–0.958'],
    ['Spambase', 'PSI', '0.882', '0.842–0.916'],
    ['Breast cancer', 'Max. Wasserstein', '0.911', '0.873–0.940'],
  ];
  for (const [label, metric, auc, interval] of choices) {
    const button = page.getByRole('button', {name:label, exact:true});
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-pressed','true');
    await expect(page.getByRole('table')).toHaveCount(1);
    const table = page.getByRole('table');
    await expect(table.locator('tbody tr')).toHaveCount(7);
    const first = table.locator('tbody tr').first();
    await expect(first.locator('th')).toHaveText(metric);
    await expect(first.locator('.metric')).toHaveText(auc);
    await expect(first.locator('.interval')).toHaveText(interval);
    await expect(page.locator('#scope-status')).toContainText(auc);
    await checkPage(page, 'project-shiftguard');
  }
});

test('WMSV slider, thresholds and one-page brief', async ({page}) => {
  await page.goto('/research/');
  await page.getByRole('link', {name:'Explore the study'}).click();
  await checkPage(page, 'project-wmsv');
  await expect(page.locator('#sign')).toContainText('Positive');
  await page.getByRole('button', {name:'At the threshold'}).click();
  await expect(page.locator('#sign')).toContainText('boundary');
  await page.getByRole('slider').press('ArrowRight');
  await expect(page.locator('#sign')).toContainText('Negative');
  await page.getByRole('button', {name:'Equal bias'}).click();
  await expect(page.locator('#sign')).toContainText('Positive');
  const ready = page.waitForEvent('download');
  await page.getByRole('link',{name:/One-page PDF/}).click();
  const brief = await ready;
  expect(brief.suggestedFilename()).toBe('Kshitiz_Neupane_Measurement_Error.pdf');
  expect(await brief.failure()).toBeNull();
});

test('works on a repository subpath', async ({page}) => {
  await page.route('**/portfolio/**', async route => {
    const url = new URL(route.request().url());
    url.pathname = url.pathname.replace(/^\/portfolio\//, '/');
    const response = await route.fetch({url:url.href});
    await route.fulfill({response});
  });
  await page.goto('/portfolio/');
  await page.locator('.site-header nav').getByText('Research', {exact: true}).click();
  await checkPage(page, 'research');
  await page.getByRole('link',{name:'Explore the study'}).click();
  await expect(page).toHaveURL(/\/portfolio\/projects\/wmsv\/$/);
  await page.locator('.mark').click();
  await expect(page).toHaveURL(/\/portfolio\/$/);
});

test('key layouts fit at responsive breakpoints', async ({page}) => {
  const widths = {desktop:[900,901,1024,1280,1920],tablet:[500,501,720,721,820],mobile:[320,360,375,390,430]};
  for (const id of ['top','work','research','about','project-shiftguard','project-wmsv']) {
    await page.goto(routes[id]);
    for (const width of widths[test.info().project.name]) {
      await page.setViewportSize({width, height:900});
      await checkPage(page, id);
    }
  }
});

test.describe('without JavaScript', () => {
  test.use({javaScriptEnabled:false});
  test('home, projects and benchmark are still readable', async ({page}) => {
    await page.goto('/');
    await expect(page.locator('.selection')).toHaveCount(4);
    await page.locator('.site-header nav').getByText('Projects', {exact:true}).click();
    await expect(page.locator('.project:visible')).toHaveCount(8);
    await expect(page.locator('.filters')).toBeHidden();
    await page.locator('#project-shiftguard h2 a').click();
    await expect(page.getByRole('table')).toHaveCount(4);
    await expect(page.locator('.scope-controls')).toBeHidden();
  });
});


test('published site serves this build at the custom domain', async ({page}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'One live smoke test covers all routes.');
  test.setTimeout(120000);
  const base = 'https://kshitiz-tech.com/';
  const origin = new URL(base).origin;
  const version = readFileSync('dist/index.html', 'utf8').match(/styles\.css\?v=[a-f0-9]+/)[0];
  const paths = Object.values(routes).map(path => path.slice(1));
  const pdfs = [...resumes.map(r=>r.file), 'assets/Kshitiz_Neupane_Measurement_Error.pdf'];
  for (const path of [...paths, ...pdfs, 'styles.css', 'assets/behavior.js','sitemap.xml']) {
    const url = new URL(path, base);
    url.searchParams.set('review', '2619483');
    const response = await page.request.get(url.toString(), {timeout:12000, headers: {'Cache-Control':'no-cache'}});
    console.log('[site-check]',path || 'home',response.status(),new URL(response.url()).origin);
    expect(response.status(), path).toBe(200);
    expect(new URL(response.url()).origin).toBe(origin);
    if (paths.includes(path)) {
      const html = await response.text();
      expect(html.includes(version), 'deployed CSS revision on '+path).toBeTruthy();
      expect(html.includes('href="' + base + path + '"'), 'canonical address '+path).toBeTruthy();
      expect(html.includes('data-page='), 'rendered page '+path).toBeTruthy();
    } else {
      expect((await response.body()).equals(readFileSync('dist/' + path)), 'deployed copy of '+path).toBeTruthy();
    }
  }
  await page.goto(base, {waitUntil:'domcontentloaded',timeout:15000});
  await expect(page.locator('.selection')).toHaveCount(4);
  await page.getByRole('link',{name:'ShiftGuard',exact:true}).click();
  await page.getByRole('button',{name:'Spambase',exact:true}).click();
  await expect(page.locator('.score-group:not([hidden]) tbody .metric').first()).toHaveText('0.882');
  console.log('[site-check] Live navigation and dataset comparison passed.');
});
