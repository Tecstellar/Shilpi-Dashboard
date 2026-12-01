/**
 * Client-side Report Exporters (Excel CSV with UTF-8 BOM & genuine PDF 1.4 binary)
 */

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function downloadExcelReport(
  filenameBase: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenameBase}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapePdfText(str: string): string {
  // Strip non-ASCII currency symbol to "Rs." for Type1 Helvetica compatibility
  const ascii = str.replace(/₹/g, 'Rs. ').replace(/[^\x20-\x7E]/g, '-');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export function downloadPdfReport(
  filenameBase: string,
  title: string,
  subtitle: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 40;
  const maxLinesPerPage = 44;

  const formattedLines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: title, bold: true, size: 14 },
    { text: subtitle, size: 9 },
    { text: `Generated: ${new Date().toLocaleString('en-IN')}`, size: 8 },
    { text: '-'.repeat(92), size: 8 },
    { text: headers.join('  |  '), bold: true, size: 9 },
    { text: '-'.repeat(92), size: 8 },
    ...rows.map((r) => ({
      text: r.map((c) => String(c ?? '')).join('  |  ').slice(0, 105),
      size: 8.5,
    })),
  ];

  // Chunk into pages
  const chunks: typeof formattedLines[] = [];
  for (let i = 0; i < formattedLines.length; i += maxLinesPerPage) {
    chunks.push(formattedLines.slice(i, i + maxLinesPerPage));
  }
  if (chunks.length === 0) chunks.push([]);

  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const catalogObjId = addObj(''); // placeholder 1
  const pagesObjId = addObj(''); // placeholder 2
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds: number[] = [];

  for (const lines of chunks) {
    const streamCommands: string[] = ['BT'];
    let y = pageHeight - 48;
    for (const line of lines) {
      const fontName = line.bold ? '/F2' : '/F1';
      const fontSize = line.size || 9;
      streamCommands.push(`${fontName} ${fontSize} Tf`);
      streamCommands.push(`1 0 0 1 ${marginX} ${y} Tm (${escapePdfText(line.text)}) Tj`);
      y -= fontSize + 6;
    }
    streamCommands.push('ET');
    const streamBody = streamCommands.join('\n');
    const contentId = addObj(
      `<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream`
    );
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogObjId - 1] = `<< /Type /Catalog /Pages ${pagesObjId} 0 R >>`;
  objects[pagesObjId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogObjId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenameBase}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
