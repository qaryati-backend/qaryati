"""Extract matched locality crop records from the PCBS Table 22 PDFs."""

import hashlib
import json
import re
import unicodedata
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
TABLE = re.compile(
    r"Table\s+22(?:\s*\(Cont\.?\))?\s*:\s*Cultivated Area of Field Crops,\s*"
    r"Vegetables and Tree Horticulture in\s+([\w &’'\-\s]+?)\s+Governorate\s+by\s+Locality", re.I
)
BOOKS = (2649, 2650, 2651, 2652, 2655, 2656, 2657, 2666, 2667, 2668, 2671)
GOVERNORATES = {
    "jenin": "01", "tubas": "05", "tubasandnorthernvalleys": "05",
    "tubasnorthernvalleys": "05", "tulkarm": "10", "nablus": "15",
    "qalqiliya": "20", "qalqilya": "20", "salfit": "25",
    "ramallahandalbireh": "30", "ramallahalbireh": "30",
    "jerichoandalaghwar": "35", "jerichoalaghwar": "35",
    "jerusalem": "40", "bethlehem": "45", "hebron": "50",
}
AMOUNT = re.compile(r"(?:[0-9][0-9,]*\.[0-9]{2}|-)")


def normalize(value):
    return "".join(
        c.casefold() for c in unicodedata.normalize("NFKD", value) if c.isalnum()
    )


def prepare():
    index = defaultdict(list)
    path = ROOT / "data/pcbs-rural-localities-2017.matched.json"
    for row in json.loads(path.read_text(encoding="utf-8"))["entries"]:
        index[(row["governorateCode"], normalize(row["nameEn"]))].append(row)
    candidates = defaultdict(list)
    for book in BOOKS:
        pdf = ROOT / ".tmp" / f"farming-{book}.pdf"
        digest = hashlib.sha256(pdf.read_bytes()).hexdigest()
        reader = PdfReader(pdf)
        found = False
        count = 0
        for page_index, page in enumerate(reader.pages):
            if page_index < 55:
                continue
            if page_index > 145:
                break
            layout = page.extract_text(extraction_mode="layout")
            table = TABLE.search(layout)
            if not table:
                if found:
                    break
                continue
            governorate = " ".join(table[1].split())
            # Book 2666 repeats the Ramallah caption in Table 22. The
            # running header and governorate total identify the Jericho table.
            if book == 2666:
                first_line = layout.splitlines()[0]
                if "jerichoalaghwargovernorate" not in normalize(first_line):
                    continue
                governorate = "Jericho Al-Aghwar"
            code = GOVERNORATES.get(normalize(governorate))
            if not code:
                print(f"{book}: unrecognized governorate {governorate}")
                continue
            for line in layout.splitlines():
                columns = re.split(r"\s{2,}", line.strip())
                if len(columns) != 6 or not all(AMOUNT.fullmatch(x) for x in columns[1:5]):
                    continue
                name, total, orchards, vegetables, field, arabic = columns
                linked = index.get((code, normalize(name)), [])
                if len(linked) != 1 or normalize(linked[0]["nameAr"]) not in {
                    normalize(arabic), normalize(arabic[::-1])
                }:
                    continue
                values = [Decimal(x.replace(",", "")) if x != "-" else Decimal(0)
                          for x in [total, orchards, vegetables, field]]
                if not values[0] or abs(values[0] - sum(values[1:])) > Decimal("0.03"):
                    continue
                locality = linked[0]["externalCode"]
                candidates[locality].append({
                    "code": locality, "kind": "economy", "category": "CROP",
                    "title": "Cultivated crop area (2020/2021)",
                    "description": f"The 2021 agricultural census recorded {values[0]:,} dunums of cultivated crops. "
                                   f"Tree horticulture: {values[1]:,} dunums; vegetables: {values[2]:,}; field crops: {values[3]:,}.",
                    "source": {
                        "url": f"https://pcbs.gov.ps/Downloads/book{book}.pdf",
                        "title": f"Agricultural Census 2021 — {governorate} Governorate",
                        "publisher": "Palestinian Central Bureau of Statistics and Ministry of Agriculture",
                    },
                    "evidence": {"book": book, "table": 22, "pdfPage": page_index + 1,
                                 "sha256": digest, "reportedLocality": name, "referencePeriod": "2020/2021"},
                })
                found = True
                count += 1
        print(f"{book}: {count} matched rows")
    return [rows[0] for _, rows in sorted(candidates.items()) if len(rows) == 1]


if __name__ == "__main__":
    records = prepare()
    if not records:
        raise SystemExit("No unambiguous locality records extracted")
    output = ROOT / "data/village-crops.pcbs-2021.json"
    output.write_text(json.dumps({"records": records}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Prepared {len(records)} uniquely matched village crop records")
