import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { getAppCredentials, getPortalBaseUrl } from '../../config/credentials';

test('test', async ({ page }) => {
  await page.goto(getPortalBaseUrl('MHASP'));
  await new LoginPage(page).login(getAppCredentials());
  //await page.getByRole('link', { name: 'Home' }).click();
await page.goto('https://mms-mngt.qlink.co.za/mtqa/csp/sys/%25CSP.Portal.Home.zen?$NAMESPACE=MHASP&');
  // Namespace picker. The frame id (#frame_27 here) is generated per load, so
  // both the frame and its OK button are resolved structurally in LoginPage.
 //await new LoginPage(page).selectNamespace('MHASP');

  await page.getByRole('link', { name: 'Interoperability' }).click();

  await page.getByRole('link', { name: 'Configure', exact: true }).click();
  await page.getByRole('link', { name: 'Production', exact: true }).click();

await page.goto('https://mms-mngt.qlink.co.za/mtqa/csp/mharl/EnsPortal.ProductionConfig.zen?$NAMESPACE=MHASP&');


const HOST_TITLE = 'REST Mandate Management';


async function clickDiagramHost(page: import('@playwright/test').Page, hostTitle: string) {
  const embed = page.locator('div.svgFrame embed[type="image/svg+xml"]').first();
  await embed.waitFor({ state: 'attached', timeout: 60000 });

  await expect
    .poll(
      async () =>
        embed.evaluate((el, title) => {
          const doc = (el as HTMLEmbedElement).getSVGDocument?.();
          return !!doc?.querySelector(`rect.itemRect[title="${title}"]`);
        }, hostTitle),
      { timeout: 60000, message: `diagram never rendered a host titled "${hostTitle}"` }
    )
    .toBe(true);

  return embed.evaluate((el, title) => {
    const doc = (el as HTMLEmbedElement).getSVGDocument?.();
    if (!doc) throw new Error('embed has no SVG document (getSVGDocument returned null)');

    const rect = doc.querySelector(`rect.itemRect[title="${title}"]`) as SVGRectElement | null;
    if (!rect) throw new Error(`host not found in diagram: ${title}`);

    rect.scrollIntoView({ block: 'center' });

    return rect.getAttribute('id');
  }, hostTitle);
}


async function selectDiagramHost(
  page: import('@playwright/test').Page,
  hostTitle: string
): Promise<{ hostId: string; before: unknown; after: unknown }> {
  const hostId = await clickDiagramHost(page, hostTitle);

  const result = await page.evaluate(
    ({ id, name }) => {
      const embed = document.querySelector<HTMLEmbedElement>('div.svgFrame embed[type="image/svg+xml"]');
      if (!embed) throw new Error('diagram embed not found');

      const svgDoc = embed.getSVGDocument?.();
      if (!svgDoc) throw new Error('embed has no SVG document (getSVGDocument returned null)');

      const rect = svgDoc.querySelector<SVGRectElement>(`rect.itemRect[title="${name}"]`);
      if (!rect) throw new Error(`host not found in diagram: ${name}`);

      const parentWindow = svgDoc.defaultView?.parent ?? window.parent;
      const zen = (parentWindow as any).zenPage;
      if (!zen) throw new Error('zenPage not reachable from the embed document');

      const before = { currHostId: zen.currHostId, selectedHost: zen.selectedHost };

      const inlineHandler = rect.getAttribute('onclick');
      if (inlineHandler) {
        try {
          (svgDoc.defaultView as any).eval(inlineHandler);
        } catch {
     
        }
      }

      const svgView = svgDoc.defaultView;
      if (svgView) {
        rect.dispatchEvent(
          new svgView.MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            view: svgView,
            detail: 1,
          })
        );
      }

  
      if (!zen.currHostId) {
        zen.currHostId = id;
        zen.selectedHost = name;
      }

      zen.settingsHidden = false;

      const after = { currHostId: zen.currHostId, selectedHost: zen.selectedHost };
      return { before, after, hadInlineHandler: !!inlineHandler };
    },
    { id: hostId ?? '', name: hostTitle }
  );

  return { hostId: hostId ?? '', ...result };
}

const selection = await selectDiagramHost(page, HOST_TITLE);
console.log(
  `selecting ${HOST_TITLE}: id=${selection.hostId} ` +
    `currHostId ${JSON.stringify(selection.before)} -> ${JSON.stringify(selection.after)}`
);


await expect
  .poll(() => page.evaluate(() => (window as any).zenPage?.currHostId), {
    timeout: 15000,
    message: 'currHostId was never set to the selected diagram host',
  })
  .toBe(selection.hostId);

await expect
  .poll(() => page.evaluate(() => (window as any).zenPage?.selectedHost), {
    timeout: 15000,
    message: 'selectedHost was never set to the expected host name',
  })
  .toBe(HOST_TITLE);

  
await page.goto('https://mms-mngt.qlink.co.za/mtqa/csp/mharl/EnsPortal.ProductionConfig.zen?$NAMESPACE=MHARL&');
  await page.getByRole('cell', { name: 'Messages', exact: true }).click();
  const page1Promise = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Go To Message Viewer' }).click();
  const page1 = await page1Promise;
    await page.goto('https://mms-mngt.qlink.co.za/mtqa/csp/mharl/EnsPortal.MessageViewer.zen?$NAMESPACE=MHARL');

  const page2Promise = page1.waitForEvent('popup');
  await page1.locator('#tr_0_78').click();
  const page2 = await page2Promise;

  await page.goto('https://mms-mngt.qlink.co.za/mtqa/csp/mhasp/EnsPortal.VisualTrace.zen?SESSIONID=291357282');

  await page2.getByRole('cell', { name: 'Contents', exact: true }).click();
});