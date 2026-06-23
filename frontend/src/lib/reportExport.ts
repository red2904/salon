import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

export type ReportColumn = { key: string; title: string };
export type ReportRow = Record<string, any>;

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeHtml(value: any) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeCell(value: any) {
  if (value instanceof Date) return format(value, 'dd.MM.yyyy');
  if (typeof value === 'number') return Number.isInteger(value) ? value.toString() : value.toFixed(2);
  if (value == null) return '—';
  return String(value);
}

export function exportRowsToExcel(filename: string, title: string, columns: ReportColumn[], rows: ReportRow[]) {
  const html = `
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; padding: 16px; }
          h1 { font-size: 18px; margin-bottom: 12px; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #d4d4d8; padding: 8px; font-size: 12px; text-align: left; }
          th { background: #f4f4f5; }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(title)}</h1>
        <table>
          <thead>
            <tr>${columns.map((column) => `<th>${escapeHtml(column.title)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${rows.map((row) => `<tr>${columns.map((column) => `<td>${escapeHtml(normalizeCell(row[column.key]))}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </body>
    </html>
  `;

  downloadBlob(`${filename}.xls`, new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' }));
}

function escapePdfText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function buildPdfContent(title: string, summaryLines: string[], columns: ReportColumn[], rows: ReportRow[]) {
  const lines: string[] = [title, '', ...summaryLines, ''];

  if (columns.length) {
    lines.push(columns.map((column) => column.title).join(' | '));
    lines.push('-'.repeat(Math.max(40, columns.map((column) => column.title.length).reduce((a, b) => a + b, 0))));
  }

  rows.forEach((row) => {
    lines.push(columns.map((column) => normalizeCell(row[column.key])).join(' | '));
  });

  return lines;
}

export function exportRowsToPdf(filename: string, title: string, summaryLines: string[], columns: ReportColumn[], rows: ReportRow[]) {
  const lines = buildPdfContent(title, summaryLines, columns, rows);
  const maxLinesPerPage = 42;
  const pages: string[][] = [];

  for (let i = 0; i < lines.length; i += maxLinesPerPage) {
    pages.push(lines.slice(i, i + maxLinesPerPage));
  }

  const objects: string[] = [];
  const addObject = (content: string) => {
    objects.push(content);
    return objects.length;
  };

  const fontObjectId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pageObjectIds: number[] = [];

  const contentObjectIds = pages.map((pageLines) => {
    const content = [
      'BT',
      '/F1 11 Tf',
      '50 790 Td',
      '14 TL',
      ...pageLines.map((line, index) => `${index === 0 ? '' : 'T* '}(${escapePdfText(line)}) Tj`).map((line, index) => index === 0 ? line : line),
      'ET',
    ].join('\n');

    return addObject(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });

  const pagesObjectIdPlaceholder = objects.length + contentObjectIds.length + pages.length + 2;

  pages.forEach((_pageLines, index) => {
    const pageObjectId = addObject(
      `<< /Type /Page /Parent ${pagesObjectIdPlaceholder} 0 R /MediaBox [0 0 595 842] /Contents ${contentObjectIds[index]} 0 R /Resources << /Font << /F1 ${fontObjectId} 0 R >> >> >>`,
    );
    pageObjectIds.push(pageObjectId);
  });

  const pagesObjectId = addObject(`<< /Type /Pages /Count ${pageObjectIds.length} /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] >>`);
  const catalogObjectId = addObject(`<< /Type /Catalog /Pages ${pagesObjectId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];

  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogObjectId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  downloadBlob(`${filename}.pdf`, new Blob([pdf], { type: 'application/pdf' }));
}

export function formatReportMonth(date: Date) {
  return format(date, 'LLLL yyyy', { locale: ru });
}
