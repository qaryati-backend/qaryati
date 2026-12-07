import { db } from '../src/prisma/db.ts';

const profiles =
  'https://www.palestineremembered.com/images/V2/Books/Arij/Nablus/';
const narratives = [
  [
    '150785',
    'الناقورة',
    'al-Naqura/en/al-Naqura-vp-en.pdf',
    'The village account published by ARIJ describes a move from the ruins south of the present village to the current settlement. It traces family origins to the Arabian Peninsula, including Yemen.',
    'ARIJ records a village council tradition linking the name An Naqura to Khirbat an Naqula, the ruined site south of the village.',
  ],
  [
    '150910',
    'عزموط',
    'Azmut/en/Azmut-vp-en.pdf',
    'The village council account collected by ARIJ in 2013 puts the establishment of the settlement about six centuries earlier and records family roots in Taif.',
    'ARIJ cites Ihsan Al Nimer’s interpretation of Azmut as a Canaanite name associated with strength and resolve.',
  ],
  [
    '151000',
    'بيت دجن',
    'Bayt-Dajan/en/Bayt-Dajan-vp-en.pdf',
    'The village council account recorded by ARIJ dates the settlement to the Roman period and traces some residents’ family origins to Da’il in Syria and Beit Hanina.',
    'ARIJ records an account linking the village name to Dajon, a Canaanite deity, and associates the name with local wheat cultivation.',
  ],
  [
    '151345',
    'جوريش',
    'Jurish/en/Jurish-vp-en.pdf',
    'The village council told ARIJ in 2013 that Jurish had been established more than three centuries earlier. It identified family roots in nearby villages including Beita, Aqraba, Talfit and Jalud.',
    'ARIJ cites Al-Dabbagh for an explanation connecting Jurish to words for the hand stone of a traditional Palestinian grain mill.',
  ],
  [
    '150805',
    'الباذان',
    'al-Badan/en/al-Badan-vp-en.pdf',
    'ARIJ’s 2014 profile documents twelve historic watermills in Al Badhan and identifies several nearby archaeological ruins, including Khirbat Qarwa and Khirbat Al Khreiba.',
    'ARIJ records two explanations. One links Al Badhan to a Persian expression for green land with springs. The other connects it to a Persian commander called Badhan.',
  ],
  [
    '150825',
    'النصارية',
    'al-Nasiriyya/en/al-Nassariya-vp-en.pdf',
    'According to the village council account recorded by ARIJ, the present village took shape in 1948. Its residents included families with roots in Netanya, Beersheba and Bastet al Faliq.',
    'The village council told ARIJ that the village took its name from a local land basin called An Nassariya.',
  ],
  [
    '150840',
    'العقربانية',
    'al-Aqrabaniya/en/al-Aqrabaniya-vp-en.pdf',
    'The village council account in ARIJ’s profile dates the settlement to 1915. It records family origins in Kafr Qallil, Salim and other localities.',
    'ARIJ cites historian Mustafa Murad al-Dabbagh for a local explanation linking the name to al-aqraban, a term for the male scorpion.',
  ],
  [
    '150860',
    'بيت إيبا',
    'Bayt-Iba/en/Bayt-Iba-vp-en.pdf',
    'The village council account published by ARIJ describes Beit Iba as a settlement with roots going back more than two millennia. It traces some residents’ family origins to Egypt and Haifa.',
    'ARIJ records a village council tradition that associates Beit Iba’s name with a deity of greenery in the Roman period.',
  ],
  [
    '150865',
    'بيت حسن',
    'Bayt-Hasan/en/BaytHasan-vp-en.pdf',
    'As documented by ARIJ from a village council account, the present community formed in 1948. That account traces residents’ family origins to places including Qisarya, Haifa and Jaffa.',
    'The village council account in ARIJ attributes the name to Hasan, a man said to have lived in a lone house at the site.',
  ],
  [
    '151180',
    'أودلا',
    'Udala/en/Udala-vp-en.pdf',
    'ARIJ’s profile cites the village council for a founding date of 1914 and for family origins in Yemen and Syria. The profile also records an old mosque and well.',
    'The village profile records Khirbet Mattar as an earlier name and describes Odala as a later name of Pharaonic origin.',
  ],
  [
    '151385',
    'مجدل بني فاضل',
    'Majdal-Bani-Fadil/en/Majdal-Bani-Fadil-vp-en.pdf',
    'The village council told ARIJ in 2013 that the settlement dated back more than five centuries. Its account connects its founding to the relocation of the Bani Fadil group from As Sawiya.',
    'The village council account in ARIJ traces the name to the Bani Fadil group associated with the village’s founding.',
  ],
] as const;

try {
  const args = process.argv.slice(2);
  const apply = args.length === 1 && args[0] === '--apply';
  if (args.length && !apply)
    throw new Error('Use no arguments to preview or --apply');
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const actor =
    apply && email
      ? await db.orm.public.User.first({ email, role: 'ADMIN', isActive: true })
      : null;
  if (apply && !actor)
    throw new Error('Set SEED_ADMIN_EMAIL to an active administrator');

  const report = await db.transaction(async (tx) => {
    if (actor)
      await tx.execute(
        db.raw.sql`SELECT pg_advisory_xact_lock(710021)`
          .affectedCount()
          .build(),
      );
    const result = [];
    for (const [
      externalCode,
      nameAr,
      path,
      historicalOverview,
      namingOrigin,
    ] of narratives) {
      const ref = await tx.orm.public.VillageReference.first({
        provider: 'PCBS_LOCALITY',
        externalCode,
      });
      if (!ref) throw new Error(`Missing PCBS reference ${externalCode}`);
      const id = ref.villageId;
      if (actor)
        await tx.execute(
          db.raw
            .sql`SELECT "id" FROM "public"."Village" WHERE "id" = ${id} FOR UPDATE`
            .affectedCount()
            .build(),
        );
      const village = await tx.orm.public.Village.first({
        id,
        deletedAt: null,
      });
      if (!village || village.nameAr !== nameAr)
        throw new Error(`Village identity mismatch for ${externalCode}`);

      const {
        historicalOverview: overview,
        namingOrigin: origin,
        overviewSourceId,
        version,
      } = village;
      const url = profiles + path + '#page=6';
      const existing = await tx.orm.public.Source.where({ url })
        .orderBy((source) => source.id.asc())
        .first();
      if (
        (overview && origin) ||
        (overviewSourceId !== null && existing?.id !== overviewSourceId)
      ) {
        result.push({ id, nameAr, status: 'preserved' });
        continue;
      }

      if (actor) {
        const source =
          existing ??
          (await tx.orm.public.Source.create({
            url,
            title: `ARIJ village profile: ${village.nameEn || nameAr} — History`,
            publisher: 'Applied Research Institute – Jerusalem (ARIJ)',
            publicationYear: 2014,
            referenceText:
              'History section and the adjacent religious and archaeological sites section, where applicable.',
          }));
        if (!existing)
          await tx.orm.public.AuditLog.create({
            actorId: actor.id,
            action: 'CREATE',
            entityType: 'Source',
            entityId: source.id,
            after: source,
          });
        const after = {
          historicalOverview: overview ?? historicalOverview,
          namingOrigin: origin ?? namingOrigin,
          overviewSourceId: source.id,
          version: version + 1,
        };
        await tx.orm.public.Village.where({ id }).updateAll(after);
        await tx.orm.public.AuditLog.create({
          actorId: actor.id,
          action: 'UPDATE',
          entityType: 'Village',
          entityId: id,
          before: {
            historicalOverview: overview,
            namingOrigin: origin,
            overviewSourceId,
            version,
          },
          after,
        });
      }
      result.push({ id, nameAr, status: apply ? 'updated' : 'planned' });
    }
    return result;
  });
  console.log(JSON.stringify({ villages: report }));
} finally {
  await db.close();
}
