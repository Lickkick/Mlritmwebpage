const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

const SHEET_HEADERS = [
  'S. No.',
  'Competition Name',
  'Student Name',
  'Roll Number',
  'Program',
  'Department',
  'Year',
  'Team Name',
  'Faculty Mentor',
  'Participation Status',
  'Qualification Status',
  'Award / Achievement',
  'Position',
  'Project Title',
  'Description of Achievement',
  'Skills Gained',
  'Certificate / Evidence',
  'Submission Date'
];

function mapAchievementToRow(a, idx) {
  let docs = [];
  try {
    docs = JSON.parse(a.documents_json || '[]');
  } catch {
    docs = [];
  }
  const evidenceText = docs.length
    ? docs.map(d => d.originalName || d.filename).join('; ')
    : 'None';

  return [
    idx + 1,
    a.competition_name || '',
    a.student_name || '',
    a.roll_number || '',
    a.program || '',
    a.department || '',
    a.year_of_study || '',
    a.team_name || (a.participation_type === 'Individual' ? 'Individual' : ''),
    a.faculty_mentor || '',
    a.participated === 'Yes' ? 'Participated' : 'Did Not Participate',
    a.qualified_next_round === 'Yes' ? 'Qualified' : 'No',
    a.won_award === 'Yes' ? (a.prize_award || a.achievement_category || 'Award Won') : 'None',
    a.position || '',
    a.project_title || '',
    a.brief_description || a.key_outcomes || '',
    a.skills_gained || '',
    evidenceText,
    (a.submitted_at || '').slice(0, 10)
  ];
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function buildCsvBuffer(rows) {
  const lines = [SHEET_HEADERS.map(escapeCsvCell).join(',')];
  rows.forEach((a, idx) => {
    lines.push(mapAchievementToRow(a, idx).map(escapeCsvCell).join(','));
  });
  return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf8');
}

async function buildExcelBuffer(rows, reportTitle = 'IIC - MLRITM Achievement Report') {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'IIC - MLRITM Opportunity Management Portal';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Achievements');
  sheet.addRow([reportTitle]);
  sheet.mergeCells(1, 1, 1, SHEET_HEADERS.length);
  sheet.getRow(1).font = { bold: true, size: 13, color: { argb: 'FF0F172A' } };
  sheet.addRow([`Generated on: ${new Date().toISOString().slice(0, 10)} | Total Records: ${rows.length}`]);
  sheet.mergeCells(2, 1, 2, SHEET_HEADERS.length);
  sheet.getRow(2).font = { italic: true, size: 10, color: { argb: 'FF475569' } };
  sheet.addRow([]);

  const headerRow = sheet.addRow(SHEET_HEADERS);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });

  rows.forEach((a, idx) => {
    const r = sheet.addRow(mapAchievementToRow(a, idx));
    r.alignment = { vertical: 'top', wrapText: true };
  });

  sheet.columns.forEach((col, i) => {
    col.width = i === 0 ? 8 : (i === 14 ? 36 : 20);
  });

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function buildPdfBuffer(rows, reportTitle = 'IIC – MLRITM Achievement Data Sheet') {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
    const chunks = [];
    doc.on('data', c => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).fillColor('#1e3a8a').text("Institution's Innovation Council (IIC) – MLRITM", { align: 'left' });
    doc.fontSize(12).fillColor('#0f172a').text(reportTitle);
    doc.fontSize(9).fillColor('#475569').text(`Generated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC  |  Total Records: ${rows.length}`);
    doc.moveDown(0.8);

    if (!rows.length) {
      doc.fontSize(11).fillColor('#334155').text('No achievement records match the selected filters.');
      doc.end();
      return;
    }

    rows.forEach((a, idx) => {
      if (doc.y > 500) doc.addPage();
      const mapped = mapAchievementToRow(a, idx);
      doc.fontSize(10).fillColor('#1e3a8a').text(`${mapped[0]}. ${mapped[2]} (${mapped[3]}) — ${mapped[4]} ${mapped[5]} ${mapped[6]}`);
      doc.fontSize(9).fillColor('#0f172a')
        .text(`Competition: ${mapped[1]} | Team: ${mapped[7] || '-'} | Mentor: ${mapped[8] || '-'}`);
      doc.fontSize(9).fillColor('#334155')
        .text(`Status: ${mapped[9]} | Qualified: ${mapped[10]} | Position: ${mapped[12]} | Award: ${mapped[11]}`);
      if (mapped[13]) doc.text(`Project: ${mapped[13]} — ${mapped[14]}`);
      doc.fontSize(8).fillColor('#64748b')
        .text(`Skills: ${mapped[15] || '-'} | Evidence: ${mapped[16]} | Submitted: ${mapped[17]}`);
      doc.moveDown(0.5);
      doc.strokeColor('#e2e8f0').lineWidth(0.5).moveTo(36, doc.y).lineTo(800, doc.y).stroke();
      doc.moveDown(0.4);
    });

    doc.end();
  });
}

module.exports = {
  SHEET_HEADERS,
  mapAchievementToRow,
  buildCsvBuffer,
  buildExcelBuffer,
  buildPdfBuffer
};
