import { APP_MODE } from '../config';

// Minimal shape we use from a launched browser — lets us treat puppeteer and
// puppeteer-core interchangeably without fighting their divergent types.
export interface PdfBrowser {
  newPage(): Promise<{
    setContent(html: string, opts?: unknown): Promise<void>;
    evaluate(fn: string): Promise<unknown>;
    pdf(opts?: unknown): Promise<Uint8Array>;
  }>;
  close(): Promise<void>;
}

// Launch a headless browser suited to the runtime:
//  - solo: full `puppeteer` with its bundled Chromium (local dev / VM / container).
//  - hosted: `puppeteer-core` + `@sparticuz/chromium`, the serverless-friendly build
//    that runs inside a Vercel Function. Dynamic imports keep each mode's heavy
//    dependency out of the other's bundle.
export async function launchBrowser(): Promise<PdfBrowser> {
  if (APP_MODE === 'hosted') {
    const chromium = (await import('@sparticuz/chromium')).default;
    const puppeteer = await import('puppeteer-core');
    const browser = await puppeteer.launch({
      args: chromium.args,
      executablePath: await chromium.executablePath(),
      headless: true,
    });
    return browser as unknown as PdfBrowser;
  }

  const puppeteer = (await import('puppeteer')).default;
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  return browser as unknown as PdfBrowser;
}
