function buildPdfBuffer(lines: string[]): Buffer {
  let stream = 'BT\n/F1 16 Tf\n50 740 Td\n';
  let isFirst = true;

  for (const line of lines) {
    if (isFirst) {
      stream += `(${line.replace(/[()\\\\]/g, ' ')}) Tj\n`;
      isFirst = false;
    } else if (line.startsWith('FONT:BOLD:')) {
      const text = line.replace('FONT:BOLD:', '').trim();
      stream += `/F2 13 Tf\n0 -24 Td\n(${text.replace(/[()\\\\]/g, ' ')}) Tj\n`;
    } else if (line.startsWith('FONT:HEADER:')) {
      const text = line.replace('FONT:HEADER:', '').trim();
      stream += `/F2 16 Tf\n0 -28 Td\n(${text.replace(/[()\\\\]/g, ' ')}) Tj\n`;
    } else if (line.startsWith('FONT:SMALL:')) {
      const text = line.replace('FONT:SMALL:', '').trim();
      stream += `/F1 9 Tf\n0 -16 Td\n(${text.replace(/[()\\\\]/g, ' ')}) Tj\n`;
    } else if (line.startsWith('FONT:REGULAR:')) {
      const text = line.replace('FONT:REGULAR:', '').trim();
      stream += `/F1 11 Tf\n0 -18 Td\n(${text.replace(/[()\\\\]/g, ' ')}) Tj\n`;
    } else {
      stream += `0 -18 Td\n(${line.replace(/[()\\\\]/g, ' ')}) Tj\n`;
    }
  }
  stream += 'ET';

  const streamLength = Buffer.byteLength(stream, 'utf-8');
  const pdf = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>
endobj
4 0 obj
<< /Length ${streamLength} >>
stream
${stream}
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
6 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>
endobj
xref
0 7
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000244 00000 n 
0000000370 00000 n 
0000000450 00000 n 
trailer
<< /Size 7 /Root 1 0 R >>
startxref
${550 + streamLength}
%%EOF
`;

  return Buffer.from(pdf, 'utf-8');
}

export function getSeedMarksheetPdf(): Buffer {
  return buildPdfBuffer([
    'FONT:HEADER:CENTRAL BOARD OF SECONDARY EDUCATION',
    'FONT:BOLD:SENIOR SCHOOL CERTIFICATE EXAMINATION (CLASS XII) 2024',
    'FONT:REGULAR:Marks Statement & Academic Performance Record',
    '---------------------------------------------------------------------------------------------------------',
    'Candidate Name: Aarav Sharma',
    'Roll Number: CBSE-2024-884920                 Registration No: D/24/65123/0084',
    'School: Delhi Public School R.K. Puram, New Delhi (Affiliation: 2730018)',
    '---------------------------------------------------------------------------------------------------------',
    'SUB CODE  SUBJECT NAME                  MAX MARKS   MARKS OBTAINED   GRADE',
    '041       MATHEMATICS                   100         88.0             A1',
    '042       PHYSICS (Theory + Practical)  100         85.0             A1',
    '043       CHEMISTRY (Theory + Pract.)   100         82.0             A2',
    '301       ENGLISH CORE                  100         84.0             A2',
    '083       COMPUTER SCIENCE              100         83.5             A2',
    '---------------------------------------------------------------------------------------------------------',
    'FONT:BOLD:TOTAL MARKS: 422.5 / 500       PERCENTAGE: 84.50%       CGPA: 8.71',
    'FONT:BOLD:OVERALL RESULT: PASS (QUALIFIED FOR HIGHER EDUCATION)',
    '---------------------------------------------------------------------------------------------------------',
    'FONT:SMALL:Verified electronically by DigiLocker National Academic Depository (NAD).',
    'FONT:SMALL:Date of Declaration: 13-05-2024       Controller of Examinations, CBSE',
  ]);
}

export function getSeedIncomeCertPdf(): Buffer {
  return buildPdfBuffer([
    'FONT:HEADER:GOVERNMENT OF NCT OF DELHI',
    'FONT:BOLD:OFFICE OF THE TAHSILDAR / SUB-DIVISIONAL MAGISTRATE',
    'FONT:REGULAR:Revenue Department - e-District Delhi Portal',
    '---------------------------------------------------------------------------------------------------------',
    'FONT:BOLD:CERTIFICATE OF ANNUAL FAMILY INCOME',
    'Certificate Number: REV-DEL-2024-99120',
    'Issue Date: 15-06-2024                        Validity: Financial Year 2024-2025',
    '---------------------------------------------------------------------------------------------------------',
    'This is to certify that Shri/Kumari Aarav Sharma',
    'Son/Daughter of: Shri Rajesh Sharma & Smt. Sunita Sharma',
    'Permanent Residence: H.No. 42, Sector 8, R.K. Puram, South West Delhi - 110022',
    'has a total Gross Family Annual Income from all sources of:',
    'FONT:BOLD:Rs. 1,20,000/- (Rupees One Lakh Twenty Thousand Only)',
    '---------------------------------------------------------------------------------------------------------',
    'Source of Income: Private Employment / Services & Agriculture',
    'Purpose: Application for Merit-cum-Means National Scholarship Scheme',
    'FONT:BOLD:Issuing Authority: Tahsildar / Executive Magistrate, Central Delhi',
    '---------------------------------------------------------------------------------------------------------',
    'FONT:SMALL:Digitally Signed using e-Sign via Aadhaar Authentication. No physical signature required.',
    'FONT:SMALL:Verify authenticity at: https://edistrict.delhigovt.nic.in/verify',
  ]);
}

export function getSeedIdentityPdf(): Buffer {
  return buildPdfBuffer([
    'FONT:HEADER:UNIQUE IDENTIFICATION AUTHORITY OF INDIA (UIDAI)',
    'FONT:BOLD:GOVERNMENT OF INDIA - AADHAAR CARD PROOF',
    'FONT:REGULAR:Official Resident Identification Credential',
    '---------------------------------------------------------------------------------------------------------',
    'FONT:BOLD:Name: Aarav Sharma',
    'Date of Birth: 14-08-2005                     Gender: Male',
    'Aadhaar Number: XXXX-XXXX-9182',
    'Father Name: Rajesh Sharma',
    'Address: H.No. 42, Sector 8, R.K. Puram, New Delhi - 110022',
    '---------------------------------------------------------------------------------------------------------',
    'FONT:BOLD:AUTHENTICATION STATUS: DIGILOCKER VERIFIED (LEVEL 3)',
    'Verification Timestamp: 12-07-2024 10:15:22 IST',
    'Unique Verification Token: DL-AADHAAR-VERIF-99882211',
    '---------------------------------------------------------------------------------------------------------',
    'FONT:SMALL:Aadhaar is proof of identity, not of citizenship.',
    'FONT:SMALL:Issued under Section 3 of The Aadhaar Act, 2016.',
  ]);
}
