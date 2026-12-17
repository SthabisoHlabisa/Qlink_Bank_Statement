import { test, expect } from '@playwright/test';

import SftpClient from 'ssh2-sftp-client';

import { stat } from 'node:fs/promises';

import { basename } from 'node:path';

import { LoginPage } from '../../pages/LoginPage';

import { getSftpConfig, getAppCredentials, getPortalHomeUrl, getPortalBaseUrl } from '../../config/credentials';



import { StatementBuilder, StatementFileWriter, FixedWidthField } from '../../utils/statementFNB';

const MAX_ROWS = 1;

const REMOTE_STATEMENT_DIRECTORY = '/MHRMA/INPUT/FNB/LANDING';

const REFERENCE_NUMBER = process.env.STATEMENT_REFERENCE_NUMBER ?? 'POL00000065';


const DATA_FIELDS: FixedWidthField[] = [

  new FixedWidthField(11, 13, { sourceColumn: 'Amount', format: 'amount' }),

  new FixedWidthField(122, 30, { sourceColumn: 'ReferenceNumber' }),

];

 test('export Amount and ReferenceNumber by reference from DisbursementControl', {

  /* Links this test to its Jira test case (Xray). The jiraTeardown exporter
     picks the key up from the JSON report and publishes the result. */
  tag: ['@JSQATT-3205'],
}, async ({ page }) => {

  await page.goto(getPortalHomeUrl());
  await new LoginPage(page).login(getAppCredentials());
  await page.getByText('Management Portal Test System').click();
  await new LoginPage(page).selectNamespace('MHRMA');
  //await page.getByRole('link', { name: 'Home' }).click();

  await page.getByRole('link', { name: 'System Explorer' }).click();

  await page.getByRole('link', { name: 'SQL' }).click();

  await page.getByRole('link', { name: 'SQL' }).click();

    await page.goto('https://mms-mngt.qlink.co.za/mtqa/csp/sys/exp/%25CSP.UI.Portal.SQL.Home.zen?$NAMESPACE=MHRMA');


  await page.locator('#image_0_33').click();

  await expect(page.locator('#zenBody')).toBeVisible();

  await page.locator('#control_264').click();

  const treeFilter = page.getByRole('textbox', {

    name: /Enter a string to filter the tree/i,

  });

  await expect(treeFilter).toBeVisible({ timeout: 30_000 });

  await treeFilter.fill('*CMSLibrary*.*DisbursementControl');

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

  await page.waitForTimeout(10_000);

  const dropTarget = page.locator('#QueryText');

  await expect(dropTarget).toBeVisible();

  await dropTarget.evaluate((el, name) => {

    el.dispatchEvent(

      new CustomEvent('datadrop', {

        bubbles: true,

        cancelable: true,

        detail: { name },

      }),

    );

  }, 'CMSLibrary_Tables.DisbursementControl');

  const queryEditor = page.locator('#QueryText textarea.textarea');

  await expect(queryEditor).toBeEditable();

  // Pick ONLY the record matching the reference number input.
  const columns = DATA_FIELDS.map((field) => field.sourceColumn!) as string[];

  const selectClause =

    `SELECT TOP ${MAX_ROWS} ${columns.join(', ')}\n`
    + `FROM CMSLibrary_Tables.DisbursementControl\n`
    +`WHERE ReferenceNumber = '${REFERENCE_NUMBER}'\n`
    + `and confirmed = 'T'\n`
    + 'ORDER BY ID asc';

  await queryEditor.fill(selectClause);

  await expect(queryEditor).toHaveValue(/FROM CMSLibrary_Tables\.DisbursementControl/i);

  await expect(queryEditor).toHaveValue(new RegExp(REFERENCE_NUMBER));

  const executeButton = page.locator('#btnExecute input[type="button"]');

  await expect(executeButton).toBeVisible();

  await executeButton.click();

  // Wait for the result grid, then scrape the data rows cell by cell.

  await expect(

    page.getByRole('columnheader', { name: columns[0], exact: true }),

  ).toBeVisible({ timeout: 30_000 });

  const headerRow = page

    .locator('tr')

    .filter({ has: page.getByRole('columnheader', { name: columns[0], exact: true }) })

    .last();

  const resultTable = headerRow.locator('xpath=ancestor::table[1]');

  await expect(resultTable).toBeVisible({ timeout: 30_000 });

  const headers = await headerRow.locator('th').allInnerTexts();

  const columnNames = headers.map((h) => h.trim());

  expect(columnNames).toEqual(columns);

  const dataRows = resultTable.locator('tr:has(td)');

  const rowCount = await dataRows.count();

  console.log(`SQL grid returned ${rowCount} data rows`);

  const extracted: Record<string, string>[] = [];
  for (let i = 0; i < rowCount; i++) {
    const row: Record<string, string> = {};
    for (let c = 0; c < columns.length; c++) {
      row[columns[c]] = (await dataRows.nth(i).locator('td').nth(c).innerText()).trim();
    }
    // Defensive: keep only rows that truly match the requested reference.
    if (row['ReferenceNumber'] === REFERENCE_NUMBER) extracted.push(row);
  }

  expect(
    extracted,
    `No DisbursementControl record found with ReferenceNumber '${REFERENCE_NUMBER}'`,
  ).toHaveLength(1);

  console.log(`Picked record with ReferenceNumber ${REFERENCE_NUMBER}`);

  const generatedAt = new Date();
  const builder = new StatementBuilder(extracted, DATA_FIELDS, generatedAt);

  const SEQUENCE_TABLE = process.env.STATEMENT_SEQUENCE_TABLE ?? 'MasterLib_Tables.FileSequenceNumber';
  const SEQUENCE_DESCRIPTION = process.env.STATEMENT_SEQUENCE_DES ?? 'FNB STMT3';
  const sequenceQuery =
    `SELECT TOP 1 SequenceValue
FROM ${SEQUENCE_TABLE}
WHERE FileType -> description = '${SEQUENCE_DESCRIPTION}'
ORDER BY ID DESC`;

  await queryEditor.fill(sequenceQuery);
  await expect(queryEditor).toHaveValue(/SELECT TOP 1 SequenceValue/i);
  await executeButton.click();

  await expect(
    page.getByRole('columnheader', { name: 'SequenceValue', exact: true }),
  ).toBeVisible({ timeout: 30_000 });

  const sequenceHeaderRow = page
    .locator('tr')
    .filter({ has: page.getByRole('columnheader', { name: 'SequenceValue', exact: true }) })
    .last();
  const sequenceResultTable = sequenceHeaderRow.locator('xpath=ancestor::table[1]');
  await expect(sequenceResultTable).toBeVisible({ timeout: 30_000 });

  const sequenceCell = sequenceResultTable.locator('tr:has(td)').first().locator('td').first();
  const rawSequence = (await sequenceCell.innerText()).trim();
  const currentSequence = Number.parseInt(rawSequence, 10);
  expect(
    Number.isSafeInteger(currentSequence) && currentSequence >= 0,
    `Sequence table returned an invalid value: '${rawSequence}'`,
  ).toBe(true);

 
  const nextSequence = currentSequence >= 32000 ? 32000 : currentSequence + 1;
  console.log(`Sequence table returned ${currentSequence}; stamping ${nextSequence} on the statement`);

  builder.setSequence(nextSequence);
  const lines = builder.build();

  expect(lines.every((line) => line.length === 250)).toBe(true);

  const writer = new StatementFileWriter(builder);

  // Stamp the next sequence number (zero-padded to 4 digits) into the file name.
  const sequenceString = String(nextSequence).padStart(4, '0');

  const outPath = writer.write(

    `tests\\Disbursements\\exports\\FTPTCPIP.IDSSTMT.G${sequenceString}V002`,

  );

  console.log(`Wrote fixed-width statement records to ${outPath}`);

  const sftp = new SftpClient('FNB-statement-upload');

  let connected = false;

  try {

    await test.step('Connect to SFTP and upload the statement', async () => {

      await sftp.connect(getSftpConfig());

      connected = true;

      const remoteStatementPath =

        `${REMOTE_STATEMENT_DIRECTORY.replace(/\/+$/, '')}/${basename(outPath)}`;

      await sftp.list(REMOTE_STATEMENT_DIRECTORY);

      await sftp.put(outPath, remoteStatementPath);

      // The downstream bank-statement job requires world-writable permissions.
      await sftp.chmod(remoteStatementPath, 0o777);

      const remoteFile = await sftp.stat(remoteStatementPath);

      const localFile = await stat(outPath);

      expect(

        remoteFile.size,

        'Uploaded statement size should match the generated local file',

      ).toBe(localFile.size);

      // ssh2-sftp-client surfaces the remote mode on stat(); it includes the
      // file-type bits (0o100000 for a regular file), so mask those off.
      expect(

        remoteFile.mode & 0o777,

        `Remote statement permissions should be 00777 but were ${(
          remoteFile.mode & 0o777
        ).toString(8).padStart(3, '0')}`,

      ).toBe(0o777);

      console.log(`Uploaded statement to ${remoteStatementPath} (chmod 00777)`);

    });

  } finally {

    if (connected) {
      await sftp.end();
    }
    // Results are exported to Jira centrally by utils/jira/jiraReporter.ts
    // (wired as a Playwright reporter) -- not from inside the test.
  }
});

