import { readFile } from 'node:fs/promises';

type Candidate = {
  sourceCode: string;
  governorateCode: string;
  sourceType: 'RURAL' | 'URBAN' | 'CAMP';
  referenceYear: number;
  pdfPage: number;
  nameArCandidate: string;
  nameEnCandidate: string;
  eligibleForImport: boolean;
  reviewStatus: string;
};
try {
  const data = JSON.parse(
    await readFile(
      new URL('../data/pcbs-localities-2017.preview.json', import.meta.url),
      'utf8',
    ),
  ) as {
    mode: string;
    source: { url: string; sha256: string; referenceYear: number };
    summary: { extractedRows: number; ruralCandidates: number };
    policy: { databaseImportEnabled: boolean };
    records: Candidate[];
  };
  if (
    data.mode !== 'REVIEW_ONLY' ||
    data.policy.databaseImportEnabled !== false ||
    data.source.referenceYear !== 2017 ||
    !/^[a-f0-9]{64}$/.test(data.source.sha256)
  )
    throw new Error('Invalid review manifest');
  const codes = new Set<string>();
  const counts = { RURAL: 0, URBAN: 0, CAMP: 0 };
  for (const row of data.records) {
    if (
      !/^[0-9]{6}$/.test(row.sourceCode) ||
      codes.has(row.sourceCode) ||
      !Object.hasOwn(counts, row.sourceType) ||
      row.eligibleForImport !== false ||
      row.reviewStatus !== 'UNREVIEWED' ||
      row.referenceYear !== 2017 ||
      row.governorateCode !== row.sourceCode.slice(0, 2)
    )
      throw new Error('Invalid or incorrectly approved candidate');
    codes.add(row.sourceCode);
    counts[row.sourceType]++;
  }
  if (
    data.records.length !== data.summary.extractedRows ||
    counts.RURAL !== data.summary.ruralCandidates
  )
    throw new Error('Preview summary does not match its records');
  console.log(
    'REVIEW ONLY — no database connection, no import, no current-classification claim.',
  );
  console.log(
    `Source: ${data.source.url}\nReference year: 2017\nPDF SHA-256: ${data.source.sha256}`,
  );
  console.table({
    'Extracted candidate rows': data.records.length,
    'Rural candidates requiring review': counts.RURAL,
    'Urban rows excluded': counts.URBAN,
    'Camp rows excluded': counts.CAMP,
    'Approved for import': 0,
    'Database writes': 0,
  });
} catch {
  console.error(
    'Cannot show preview: manifest/data is missing or inconsistent. No database changes were made.',
  );
  process.exitCode = 1;
}
