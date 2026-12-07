import { KnowledgeService } from '../src/knowledge/knowledge.service.ts';
import { PopulationService } from '../src/population/population.service.ts';
import { db } from '../src/prisma/db.ts';
import { PrismaService } from '../src/prisma/prisma.service.ts';

const ministry = 'Palestinian Ministry of Tourism and Antiquities';
const ministryOverview = 'https://tourism.ps/palestine/';
const landmarks = [
  {
    code: '301535',
    title: 'Saint Barbara Church',
    category: 'RELIGIOUS',
    description:
      'A historic church on a rocky hill about one kilometre west of Abud, near the route of the ancient Roman road.',
    publisher: ministry,
    url: 'https://www.travelpalestine.ps/en/Site/416/St-Barbara-Church-in-Aboud',
  },
  {
    code: '301535',
    title: 'Dormition of the Theotokos Church',
    category: 'RELIGIOUS',
    description:
      'This Greek Orthodox church in the centre of Abud is known locally as Al-Aboudieh. The tourism ministry describes Byzantine origins and a documented rebuilding in 1058.',
    publisher: ministry,
    url: 'https://www.travelpalestine.ps/en/Site/29/Dormition-of-the-Theotokos-Church---Al-Aboudieh',
  },
  {
    code: '301675',
    title: 'Al-Khader Church remains',
    category: 'ARCHAEOLOGICAL',
    description:
      'The remains of a Byzantine church dedicated to Al-Khader include part of its eastern section. The surviving side walls date to the Crusader period, according to the tourism ministry.',
    publisher: ministry,
    url: 'https://www.travelpalestine.ps/en/Site/10/Jifna',
  },
  {
    code: '301770',
    title: 'Ein Qiniya Nature Reserve',
    category: 'NATURAL',
    description:
      'The reserve northwest of Ramallah takes its name from a natural spring. The tourism ministry describes a landscape with wild plants and wildlife.',
    publisher: ministry,
    url: ministryOverview,
  },
  {
    code: '402000',
    title: 'Nabi Samwil mosque and tomb',
    category: 'RELIGIOUS',
    description:
      'The hilltop complex in Nabi Samwil includes a mosque and a chamber identified in local tradition as the tomb of the prophet Samuel.',
    publisher: ministry,
    url: ministryOverview,
  },
  {
    code: '010085',
    title: 'Umm Al-Rihan Forest',
    category: 'NATURAL',
    description:
      'A Mediterranean forest in the Jenin area. The Palestinian delegation submitted the site to UNESCO’s Tentative List in 2012.',
    publisher: 'UNESCO World Heritage Centre',
    url: 'https://whc.unesco.org/en/tentativelists/5721/',
  },
];

try {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  if (!email)
    throw new Error('Set SEED_ADMIN_EMAIL to an active administrator');
  const actor = await db.orm.public.User.first({
    email,
    role: 'ADMIN',
    isActive: true,
  });
  if (!actor) throw new Error('Select an active administrator');
  const prisma = new PrismaService();
  const knowledge = new KnowledgeService(prisma);
  const sources = new PopulationService(prisma);
  const report = [];

  for (const {
    code,
    title,
    category,
    description,
    publisher,
    url,
  } of landmarks) {
    const ref = await db.orm.public.VillageReference.first({
      provider: 'PCBS_LOCALITY',
      externalCode: code,
    });
    if (
      !ref ||
      !(await db.orm.public.Village.first({
        id: ref.villageId,
        deletedAt: null,
      }))
    ) {
      report.push({ code, title, status: 'unlinked' });
      continue;
    }
    const existing = await db.orm.public.KnowledgeRecord.first({
      villageId: ref.villageId,
      kind: 'landmarks',
      title,
    });
    if (existing) {
      report.push({ code, title, status: 'preserved' });
      continue;
    }
    const saved = await db.orm.public.Source.where({ url })
      .orderBy((source) => source.id.asc())
      .first();
    const source =
      saved ??
      (await sources.createSource(
        {
          title: url === ministryOverview ? 'Palestine visitor guide' : title,
          publisher,
          url,
        },
        actor.id,
      ));
    const draft = await knowledge.write(ref.villageId, 'landmarks', actor.id, {
      title,
      category,
      description,
      sourceId: source.id,
    });
    await knowledge.write(
      ref.villageId,
      'landmarks',
      actor.id,
      undefined,
      draft.id,
      draft.version,
      'VERIFY',
    );
    report.push({ code, villageId: ref.villageId, title, status: 'verified' });
  }
  console.log(JSON.stringify(report, null, 2));
} finally {
  await db.close();
}
