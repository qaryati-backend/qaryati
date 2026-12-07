"""Extract REVIEW CANDIDATES only. This tool has no database connection or apply mode."""
import argparse
import hashlib
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

SOURCE_URL = 'https://www.pcbs.gov.ps/Downloads/book2498.pdf'
TYPE_LABELS = {'1': 'URBAN', '2': 'RURAL', '3': 'CAMP'}
GOVERNORATE_CODES = {'01', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55', '60', '65', '70', '75'}


def locality_code(value):
    if not re.fullmatch(r'[0-9]{5,6}', value):
        raise ValueError('Expected a five/six digit source locality code')
    code = value.zfill(6)
    if code[:2] not in GOVERNORATE_CODES:
        raise ValueError('Unknown governorate code: ' + code)
    return code


def summarize(records):
    codes = [record['sourceCode'] for record in records]
    if len(codes) != len(set(codes)):
        raise ValueError('Duplicate source locality codes; review extraction')
    if any(record['sourceType'] not in TYPE_LABELS.values() for record in records):
        raise ValueError('Unknown source locality type; review extraction')
    types = dict(Counter(record['sourceType'] for record in records))
    governors = dict(sorted(Counter(record['governorateCode'] for record in records).items()))
    return {'extractedRows': len(records), 'bySourceType': types, 'byGovernorateCode': governors,
            'ruralCandidates': types.get('RURAL', 0), 'approvedForImport': 0,
            'excludedUrbanOrCamp': types.get('URBAN', 0) + types.get('CAMP', 0),
            'databaseWrites': 0}


def extract(pdf_path):
    import pdfplumber
    rows = []
    with pdfplumber.open(pdf_path) as pdf:
        # This adapter is deliberately specific to PCBS publication 2498.
        for index in range(33, min(64, len(pdf.pages))):
            page = pdf.pages[index]
            text = page.extract_text() or ''
            if not re.search(r'Localities in .+ Governorate by Type of Locality', text):
                raise ValueError(f'Unexpected table heading on PDF page {index + 1}')
            words = page.extract_words(y_tolerance=3)
            for word in words:
                if not (635 < word['x0'] < 675 and re.fullmatch(r'[0-9]{5,6}', word['text'])):
                    continue
                code = locality_code(word['text'])
                y = word['top']
                name_en = (page.crop((40, y-1, 141, y+10)).extract_text(y_tolerance=3) or '').strip()
                source_type = (page.crop((597, y-1, 635, y+10)).extract_text(y_tolerance=3) or '').strip()
                if source_type not in TYPE_LABELS:
                    raise ValueError(f'Unknown type near locality {code} on PDF page {index+1}')
                visual_ar = page.crop((676, y+1, 754, y+12)).extract_text(y_tolerance=5) or ''
                # PDF glyph order is visual, not logical Arabic. This is only a review aid.
                candidate_ar = ''.join(ch for ch in visual_ar if unicodedata.category(ch) != 'Mn').replace('\n', ' ')[::-1].strip()
                rows.append({'sourceCode': code, 'governorateCode': code[:2], 'sourceType': TYPE_LABELS[source_type],
                             'referenceYear': 2017, 'pdfPage': index+1, 'nameEnCandidate': name_en,
                             'nameArCandidate': candidate_ar, 'nameArVisualExtraction': visual_ar,
                             'reviewStatus': 'UNREVIEWED', 'eligibleForImport': False,
                             'reviewReasons': ['Verify both names against the cited PDF page or a reliable bilingual source',
                                               'Arabic PDF glyph order, spacing and diacritics can be distorted',
                                               '2017 statistical rural classification is not a current or exhaustive village definition']})
            page.close()
    summary = summarize(rows)
    if set(summary['byGovernorateCode']) != GOVERNORATE_CODES:
        raise ValueError('Not all 16 governorates were extracted; do not treat this as a full preview')
    return {'schemaVersion': 1, 'mode': 'REVIEW_ONLY', 'source': {'publisher': 'Palestinian Central Bureau of Statistics',
                'title': 'PHC 2017: Main Indicators by Locality Type', 'url': SOURCE_URL,
                'referenceYear': 2017, 'publicationDate': '2019-12-30', 'checkedAt': '2026-10-28',
                'sha256': hashlib.sha256(Path(pdf_path).read_bytes()).hexdigest(), 'pdfPagesExamined': [34,64]},
            'policy': {'databaseImportEnabled': False, 'ruralMeansVillageAutomatically': False,
                       'populationCountsImported': False, 'currentClassificationClaimed': False,
                       'notes': 'Only the rural subset is a candidate pool. Names require review. Urban/camp rows are retained for transparent exclusions. No fabricated translations, coordinates or historical facts.'},
            'summary': summary, 'records': rows}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pdf', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    preview = extract(args.pdf)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(preview, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(preview['summary'], ensure_ascii=True))


if __name__ == '__main__':
    main()
