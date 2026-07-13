import puppeteer from 'puppeteer';
import { getResume } from '@/lib/db';
import { renderResumeHTML } from '@/lib/render-resume';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rec = getResume(id);
  if (!rec) return new Response('Not found', { status: 404 });

  const fit = new URL(req.url).searchParams.get('fit') === '1';
  const html = renderResumeHTML(id, { forPrint: true, fit });

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    const page = await browser.newPage();
    // Wait for @import'd fonts to load so text renders with the right metrics.
    await page.setContent(html, { waitUntil: 'load' });
    try { await page.evaluate('document.fonts.ready'); } catch { /* fonts optional */ }
    // Let the fit-to-page script (if present) apply its zoom before snapshotting.
    await new Promise((r) => setTimeout(r, 180));

    const pdf = await page.pdf({
      printBackground: true,     // include colors/backgrounds from resume.css
      preferCSSPageSize: true,   // honor @page size + margin from settings.css
      displayHeaderFooter: false, // NO browser date/url/title/page-number watermark
    });

    const filename = `${rec.name.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'resume'}.pdf`;
    return new Response(Buffer.from(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    return new Response(`PDF generation failed: ${e instanceof Error ? e.message : String(e)}`, { status: 500 });
  } finally {
    await browser?.close();
  }
}
