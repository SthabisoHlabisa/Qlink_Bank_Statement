import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { getAppCredentials, getPortalHomeUrl, getPortalBaseUrl } from '../../config/credentials';

test('test', async ({ page }) => {
  await page.goto(getPortalHomeUrl());
  await new LoginPage(page).login(getAppCredentials());
  await page.getByText('Management Portal Test System').click();

  await new LoginPage(page).selectNamespace('MHASP');

  //await page.getByRole('link', { name: 'Home' }).click();
  await page.getByRole('link', { name: 'System Explorer' }).click();
  await page.getByRole('link', { name: 'SQL' }).click();

  await page.getByRole('link', { name: 'SQL' }).click();
   await page.goto(getPortalBaseUrl('MHASP'));
  await page.locator('#image_0_33').click();

//await page.locator('#control_264').click();

await expect(page.locator('#zenBody')).toBeVisible();
await page.locator('#control_264').click();

 const treeFilter = page.getByRole('textbox', {
    name: /Enter a string to filter the tree/i,
  });
  await expect(treeFilter).toBeVisible({ timeout: 30000 });

  await treeFilter.fill('*CMSLibrary*.*FileTracking');

  const appliesTo = page.getByRole('combobox', {
    name: /Apply filter string to this catalog/i,
  });
  await expect(appliesTo).toBeVisible();
  await appliesTo.selectOption('Tables');

  await page.getByRole('img', { name: 'Refresh tree' }).click();

  const tablesExpander = page
    .locator('tr', { has: page.getByRole('link', { name: 'Tables', exact: true }) })
    .locator('img.dynaTreeExp')
    .first();
  await expect(tablesExpander).toBeVisible();
  await tablesExpander.click();

  const tableItem = page.getByRole('link', {
    name: /DisbursementControl/,
  });  await page.waitForTimeout(10000);
 //await expect(tableItem.first()).toBeVisible({ timeout: 30000 });

  const dropTarget = page.locator('#QueryText');
  await expect(dropTarget).toBeVisible();

  await dropTarget.evaluate((el, name) => {
    el.dispatchEvent(
      new CustomEvent('datadrop', {
        bubbles: true,
        cancelable: true,
        detail: { name },
     })
    );
  }, 'MasterLib_Tables.FileTracking');

  const queryEditor = page.locator('#QueryText textarea.textarea');
  await expect(queryEditor).toBeEditable();

  await page.locator('#control_264').fill('SELECT \nID, BusinessHost, CreateCSPSessionID, CreateClientIP, CreateDateTimeStamp, CreateEnsHost, CreatePID, CreateUserIdentifier, DateTimeStamp, FileData, FileName, FileReference, HandlerMethod, RecordCSPSessionID, RecordClientIP, RecordEnsHost, RecordPID, RecordUserIdentifier, Routine, Status, SupportComment, SupportTask, Version \nFROM MasterLib_Tables.FileTracking order by id desc');

  await expect(queryEditor).toHaveValue(/FROM MasterLib_Tables\.FileTracking/i);
  await expect(queryEditor).toHaveValue(/ORDER BY ID DESC/i);

  const executeButton = page.locator('#btnExecute input[type="button"]');
  await expect(executeButton).toBeVisible();
  await executeButton.click();

  await expect(
    page.getByRole('columnheader', { name: 'BusinessHost', exact: true })
  ).toBeVisible();
  const expectedBusinessHost  = 'Create Disbursement Output Files';
  const expectedHandlerMethod = 'CreateDisbursementOutFile';
  const expectedFileName = '13980_DOEIQCNH_RPT1383655_20260922_141436.txt';
  const expectedRecordEnsHost = 'Create Disbursement Output Files';

  const verificationSql =
    'SELECT COUNT(*) AS MATCHES FROM MasterLib_Tables.FileTracking '
    + `WHERE BusinessHost = '${expectedBusinessHost}' `
    + `AND HandlerMethod = '${expectedHandlerMethod}' `
    + `AND FileName = '${expectedFileName}' `
    + `AND RecordEnsHost = '${expectedRecordEnsHost}' `;

  await queryEditor.fill(verificationSql);
  await expect(queryEditor).toHaveValue(/SELECT COUNT\(\*\) AS MATCHES/i);

  await executeButton.click();

  const matchHeader = page.getByRole('columnheader', { name: 'MATCHES', exact: true });
  await expect(matchHeader).toBeVisible();

  const matchCount = Number(
    (
        await matchHeader
        .locator('xpath=ancestor::table[1]')
        .locator('td.DetailValue')
        .first()
        .innerText()
    ).trim(),
  );

  console.log(`rows matching all four expected values on ONE row: ${matchCount}`);

  expect(matchCount).toBe(1);
});