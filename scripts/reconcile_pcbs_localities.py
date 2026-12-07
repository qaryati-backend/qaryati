"""Join official sources by locality code; never take Arabic names from PDF glyph guesses."""
import argparse, hashlib, json, re, unicodedata, urllib.request
from pathlib import Path
from html.parser import HTMLParser
from concurrent.futures import ThreadPoolExecutor

NAMES_URL = 'https://microdata.pcbs.gov.ps/statisticsIndicatorsTables.aspx?lang=ar&table_id={}'
CODEBOOK_URL = 'https://pcbs.gov.ps/Portals/_PCBS/Class/English/Geography/localities-2017-class.pdf'
GOVS = ['01','05','10','15','20','25','30','35','40','45','50','55','60','65','70','75']
TABLE_IDS = {'01':695,'05':696,'10':697,'15':698,'20':700,'25':699,'30':701,'35':702,'40':707,'45':704,'50':705,'55':706,'60':708,'65':709,'70':710,'75':711}

class Rows(HTMLParser):
    def __init__(self):
        super().__init__(); self.rows=[]; self.row=None; self.cell=None
    def handle_starttag(self,tag,attrs):
        if tag=='tr': self.row=[]
        if tag in ('td','th') and self.row is not None: self.cell=[]
    def handle_data(self,data):
        if self.cell is not None: self.cell.append(data)
    def handle_endtag(self,tag):
        if tag in ('td','th') and self.cell is not None:
            self.row.append(' '.join(''.join(self.cell).split())); self.cell=None
        if tag=='tr' and self.row is not None: self.rows.append(self.row); self.row=None

def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def arabic_name(value):
    return ' '.join(''.join(c for c in unicodedata.normalize('NFC',value) if unicodedata.category(c)!='Mn' and c!='ـ').split())

def codebook_entry(row):
    code_cells=[i for i,cell in enumerate(row) if cell and re.fullmatch(r'[0-9]{5,6}',cell.strip())]
    if len(code_cells)!=1 or code_cells[0]==0: return None
    index=code_cells[0]
    if not row[index-1]: return None
    name=' '.join(row[index-1].split())
    if not re.search(r'[a-zA-Z]',name): return None
    return row[index].strip().zfill(6),name

def reconcile(preview_path, codebook_path, names_dir, output):
    import pdfplumber
    preview=json.loads(preview_path.read_text(encoding='utf-8'))
    names={}; sources=[]
    for gov in GOVS:
        table=TABLE_IDS[gov]; path=names_dir/f'names-{table}.html'
        parser=Rows(); parser.feed(path.read_text(encoding='utf-8-sig'))
        accepted=0
        for row in parser.rows:
            if len(row)<2 or not re.fullmatch(r'[0-9]{5,6}',row[1]): continue
            code=row[1].zfill(6)
            if code[:2]!=gov: raise ValueError(f'Unexpected governorate in table {table}: {code}')
            normalized=arabic_name(row[0])
            if code in names or not re.search(r'[\u0621-\u064a]',normalized): raise ValueError('Ambiguous Arabic name/code')
            names[code]={'nameAr':normalized,'rawNameAr':row[0],'url':NAMES_URL.format(table),'sha256':sha(path)}; accepted+=1
        if not accepted: raise ValueError(f'No names parsed in table {table}')
        sources.append({'url':NAMES_URL.format(table),'sha256':sha(path),'rows':accepted})
    english={}
    with pdfplumber.open(codebook_path) as pdf:
        for index,page in enumerate(pdf.pages):
            if not re.search(r'Locality\s+name',page.extract_text() or '',re.I): page.close(); continue
            for table in page.extract_tables():
                for row in table:
                    parsed=codebook_entry(row)
                    if not parsed: continue
                    code,name=parsed
                    if code in english and english[code]['nameEn']!=name: raise ValueError(f'Conflicting English names for {code}')
                    english[code]={'nameEn':name,'pdfPage':index+1}
            page.close()
    entries=[]; held=[]; excluded=[]
    for row in preview['records']:
        code=row['sourceCode']
        if row['sourceType']!='RURAL': excluded.append({'code':code,'reason':row['sourceType']}); continue
        if code not in names or code not in english:
            held.append({'code':code,'reason':'Arabic HTML or English codebook match missing'}); continue
        ar=names[code]; en=english[code]
        # Publication-specific footnotes/markers are not silently converted into place names.
        if len(ar['nameAr'])>150 or len(en['nameEn'])>150 or any(c in ar['nameAr']+en['nameEn'] for c in '<>\ufffd*'):
            held.append({'code':code,'reason':'Name needs manual review'}); continue
        entries.append({'externalCode':code,'governorateCode':row['governorateCode'],'nameAr':ar['nameAr'],'nameEn':en['nameEn'],'sourceType':'RURAL','referenceYear':2017,
                        'evidence':{'matchMethod':'OFFICIAL_CODE_JOIN','classificationPage':row['pdfPage'],'classificationSha256':preview['source']['sha256'],
                                    'arabicUrl':ar['url'],'arabicSha256':ar['sha256'],'arabicOriginal':ar['rawNameAr'],
                                    'englishUrl':CODEBOOK_URL,'englishSha256':sha(codebook_path),'englishPage':en['pdfPage']}})
    data={'schemaVersion':1,'id':'pcbs-rural-localities-2017-matched-2026-10-28','provider':'PCBS_LOCALITY','referenceYear':2017,'checkedAt':'2026-10-28',
          'classificationUrl':preview['source']['url'],'classificationSha256':preview['source']['sha256'],
          'scope':'Rural localities in the 2017 statistical classification, not a current or exhaustive village inventory',
          'nameNormalization':'NFC, remove Arabic vowel marks/tatweel and collapse whitespace; preserve original Arabic in evidence',
          'summary':{'candidates':preview['summary']['extractedRows'],'matchedRural':len(entries),'heldRural':len(held),'excludedUrbanOrCamp':len(excluded)},
          'namesSources':sources,'entries':entries,'held':held,'excluded':excluded}
    if len({r['externalCode'] for r in entries})!=len(entries): raise ValueError('Duplicate matched code')
    output.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(data['summary']))

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--fetch',action='store_true');args=p.parse_args()
    root=Path(__file__).resolve().parents[1];cache=root/'.tmp/localities';cache.mkdir(parents=True,exist_ok=True)
    if args.fetch:
        def download(table):
            req=urllib.request.Request(NAMES_URL.format(table),headers={'User-Agent':'Qaryati-course-reference-import/1.0'})
            with urllib.request.urlopen(req,timeout=25) as response: content=response.read()
            (cache/f'names-{table}.html').write_bytes(content)
            return table
        with ThreadPoolExecutor(max_workers=2) as pool: print('Fetched name tables:',list(pool.map(download,TABLE_IDS.values())))
    reconcile(root/'data/pcbs-localities-2017.preview.json',cache/'pcbs-localities-codebook-2017.pdf',cache,root/'data/pcbs-rural-localities-2017.matched.json')

if __name__=='__main__': main()
