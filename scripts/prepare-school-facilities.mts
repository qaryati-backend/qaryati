import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const base = 'https://orthophotos.geomolg.ps/adaptor/rest/services/';
const schoolLayer = base + 'Schools_02/MapServer/0';
const boundaryLayer = base + 'Boundaries_03/MapServer/1';
const communityLayer = base + 'Communities_06/MapServer/1';
const prefix = '';
const norm = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toLowerCase();
type Point = [number, number];
type Feature = {
  attributes: Record<string, string | number | null>;
  geometry?: { rings?: Point[][]; x?: number; y?: number };
};

async function features(
  layer: string,
  id: string,
  fields: string[],
  geometry: boolean,
) {
  const query = async (params: Record<string, string>) => {
    const r = await fetch(
      `${layer}/query?${new URLSearchParams({ where: '1=1', f: 'json', ...params })}`,
      {
        signal: AbortSignal.timeout(30000),
        redirect: 'error',
      },
    );
    if (!r.ok) throw new Error(`GeoMOLG HTTP ${r.status}`);
    return r.json() as Promise<{
      count?: number;
      features?: Feature[];
      spatialReference?: { wkid?: number };
    }>;
  };
  const { count } = await query({ returnCountOnly: 'true' });
  if (!count || !Number.isInteger(count) || count > 10000)
    throw new Error('Unexpected inventory count');
  const rows: Feature[] = [];
  for (let offset = 0; offset < count; offset += 500) {
    const page = await query({
      outFields: [id, ...fields].join(','),
      returnGeometry: String(geometry),
      outSR: '28191',
      orderByFields: id + ' ASC',
      resultOffset: String(offset),
      resultRecordCount: '500',
    });
    if (!page.features || (geometry && page.spatialReference?.wkid !== 28191))
      throw new Error('Unexpected GeoMOLG page');
    rows.push(...page.features);
  }
  if (
    rows.length !== count ||
    new Set(rows.map((r) => r.attributes[id])).size !== count
  )
    throw new Error('GeoMOLG pages incomplete or overlapping');
  return rows;
}

function contains(rings: Point[][], x: number, y: number) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
        inside = !inside;
    }
  }
  return inside;
}

const [schools, boundaries, communities] = await Promise.all([
  features(
    schoolLayer,
    'OBJECTID',
    ['SchoolName_Arabic_02', 'SchoolName_Arabic'],
    true,
  ),
  features(
    boundaryLayer,
    prefix + 'OBJECTID',
    ['Ref_C_MOLG', 'CommunityName_Arabic', 'GovernorateName_Arabic'].map(
      (s) => prefix + s,
    ),
    true,
  ),
  features(
    communityLayer,
    'OBJECTID',
    [
      'Ref_C_MOLG',
      'Ref_C_PCBS',
      'CommunityName_Arabic',
      'GovernorateName_Arabic',
    ],
    false,
  ),
]);
const { entries } = JSON.parse(
  await readFile(
    new URL('../data/pcbs-rural-localities-2017.matched.json', import.meta.url),
    'utf8',
  ),
) as {
  entries: { externalCode: string; nameAr: string }[];
};
const byPcbs = Map.groupBy(communities, (c) =>
  String(c.attributes.Ref_C_PCBS ?? '').trim(),
);
const byMolg = Map.groupBy(boundaries, (b) =>
  String(b.attributes[prefix + 'Ref_C_MOLG'] ?? '').trim(),
);
const linked = new Map<Feature, string>();
for (const { externalCode, nameAr } of entries) {
  const map = byPcbs
    .get(externalCode)
    ?.filter(
      (c) =>
        norm(String(c.attributes.CommunityName_Arabic ?? '')) === norm(nameAr),
    );
  if (map?.length !== 1) continue;
  const attrs = map[0].attributes;
  const code = String(attrs.Ref_C_MOLG ?? '').trim();
  const polygons = byMolg.get(code);
  if (!code || polygons?.length !== 1) continue;
  const polygon = polygons[0];
  if (
    norm(String(polygon.attributes[prefix + 'CommunityName_Arabic'] ?? '')) !==
      norm(nameAr) ||
    norm(
      String(polygon.attributes[prefix + 'GovernorateName_Arabic'] ?? ''),
    ) !== norm(String(attrs.GovernorateName_Arabic ?? ''))
  )
    continue;
  linked.set(polygon, externalCode);
}

const polygons = boundaries.flatMap((feature) => {
  const rings = feature.geometry?.rings;
  if (!rings?.length) return [];
  const points = rings.flat();
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [
    {
      feature,
      rings,
      left: Math.min(...xs),
      right: Math.max(...xs),
      bottom: Math.min(...ys),
      top: Math.max(...ys),
    },
  ];
});
const candidates = schools.flatMap((school) => {
  const { x, y } = school.geometry ?? {};
  const title =
    String(school.attributes.SchoolName_Arabic_02 ?? '').trim() ||
    String(school.attributes.SchoolName_Arabic ?? '').trim();
  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !/\p{Script=Arabic}/u.test(title) ||
    title.length > 250 ||
    norm(title).length < 5
  )
    return [];
  const matches = polygons.filter(
    (p) =>
      x > p.left &&
      x < p.right &&
      y > p.bottom &&
      y < p.top &&
      contains(p.rings, x, y),
  );
  if (matches.length !== 1) return [];
  const code = linked.get(matches[0].feature);
  if (!code) return [];
  return [
    {
      code,
      kind: 'facilities',
      category: 'SCHOOL',
      title,
      description:
        'Listed in the GeoMOLG West Bank schools inventory. Its mapped point falls inside the village land boundary. The inventory does not establish current operating status.',
      source: {
        url: schoolLayer,
        title: 'GeoMOLG Schools of West Bank',
        publisher: 'Palestinian Ministry of Local Government',
      },
      evidence: {
        schoolId: school.attributes.OBJECTID,
        boundaryUrl: boundaryLayer,
        communityUrl: communityLayer,
      },
    },
  ];
});
const grouped = Map.groupBy(candidates, (r) => `${r.code}:${norm(r.title)}`);
const records = [...grouped.values()].flatMap((rows) =>
  rows.length === 1 ? rows : [],
);
const digest = createHash('sha256')
  .update(JSON.stringify(records))
  .digest('hex');
await writeFile(
  new URL('../data/village-schools.geomolg.json', import.meta.url),
  JSON.stringify(
    { checkedAt: new Date().toISOString(), digest, records },
    null,
    2,
  ) + '\n',
  'utf8',
);
console.log(
  JSON.stringify({
    inventory: schools.length,
    linkedPolygons: linked.size,
    schools: records.length,
    villages: new Set(records.map((r) => r.code)).size,
  }),
);
