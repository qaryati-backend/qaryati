# Village geography review

All 360 active demo villages have a location description. Existing populated fields and every village ID were preserved. Verified area values in the API and frontend renderer across all records. A second preview planned zero writes.

- Initial pass: 359 descriptions and 5 land areas added.
- GeoMOLG pass: 117 land areas added.
- Published profile pass: 8 land areas added from ARIJ and the Land Research Center.
- PCBS code normalization pass: 29 further GeoMOLG land boundary areas added.
- 200 villages still lack a verified area from the sources matched in these passes.

The December 8 API check counted coordinates and location descriptions for all
360 active villages and land area for 160.
The [local authority import](local-authority-coverage.md) brought authority coverage
to all 360 villages. The elevation import added 359 terrain estimates from
[Open-Meteo / Copernicus DEM GLO-90](https://open-meteo.com/en/docs/elevation-api)
and preserved the existing elevation for Asira al Qibliya. All 360 villages
now have elevation values. The estimates use the recorded village point and
the 90 m terrain model, with provenance in the API and village detail page.

| ID | Arabic | English | Governorate | Updated fields across all passes | Area (km²) | Location description |
| ---: | --- | --- | --- | --- | ---: | --- |
| 1 | زبوبا | Zububa | Jenin | Location description and GeoMOLG land area | 2.201 | Present |
| 2 | رمانة | Rummana | Jenin | Location description and GeoMOLG land area | 9.988 | Present |
| 3 | تعنك | Ti'innik | Jenin | Location description and GeoMOLG land area | 4.787 | Present |
| 4 | الطيبة | At Tayba | Jenin | Location description | Unavailable | Present |
| 5 | عربونة | 'Arabbuna | Jenin | Location description and GeoMOLG land area | 6.958 | Present |
| 6 | الجلمة | Al Jalama | Jenin | Location description and GeoMOLG land area | 3.122 | Present |
| 7 | عانين | 'Anin | Jenin | Location description and GeoMOLG land area | 11.082 | Present |
| 8 | عرانة | 'Arrana | Jenin | Location description and GeoMOLG land area | 7.574 | Present |
| 9 | دير غزالة | Deir Ghazala | Jenin | Location description and GeoMOLG land area | 6.588 | Present |
| 10 | فقوعة | Faqqu'a | Jenin | Location description and GeoMOLG land area | 9.601 | Present |
| 11 | أم الريحان | Umm ar Rihan | Jenin | Location description | Unavailable | Present |
| 12 | خربة عبد الله اليونس | Khirbet 'Abdallah al Yunis | Jenin | Location description | Unavailable | Present |
| 13 | مشروع بيت قاد (الشمالي) | Mashru' Beit Qad )Ash Shamali) | Jenin | Location description | Unavailable | Present |
| 14 | ظهر المالح | Dhaher al Malih | Jenin | Location description | Unavailable | Present |
| 15 | برطعة الشرقية | Barta'a ash Sharqiya | Jenin | Location description | Unavailable | Present |
| 16 | العرقة | Al 'Araqa | Jenin | Location description and GeoMOLG land area | 5.309 | Present |
| 17 | بيت قاد (الجنوبي) | Beit Qad)Al Janubi) | Jenin | Location description | Unavailable | Present |
| 18 | طورة الغربية | Tura al Gharbiya | Jenin | Location description | Unavailable | Present |
| 19 | طورة الشرقية | Tura ash Sharqiya | Jenin | Location description | Unavailable | Present |
| 20 | الهاشمية | Al Hashimiya | Jenin | Location description and GeoMOLG land area | 2.755 | Present |
| 21 | نزلة الشيخ زيد | Nazlat ash Sheikh Zeid | Jenin | Location description | Unavailable | Present |
| 22 | الطرم | At Tarem | Jenin | Location description | Unavailable | Present |
| 23 | جلبون | Jalbun | Jenin | Location description and GeoMOLG land area | 9.855 | Present |
| 24 | عابا (الغربية) | 'Aba (Al Gharbiya) | Jenin | Location description | Unavailable | Present |
| 25 | كفر قود | Kafr Qud | Jenin | Location description and GeoMOLG land area | 5.424 | Present |
| 26 | دير ابو ضعيف | Deir Abu Da'if | Jenin | Location description and GeoMOLG land area | 13.012 | Present |
| 27 | أم دار | Umm Dar | Jenin | Location description | Unavailable | Present |
| 28 | الخلجان | Al Khuljan | Jenin | Location description | Unavailable | Present |
| 29 | وادي الضبع (عابا الشرقية) | Wad ad Dabi' ) 'Aba ash rqiya) | Jenin | Location description | Unavailable | Present |
| 30 | ظهر العبد | Dhaher al 'Abed | Jenin | Location description | Unavailable | Present |
| 31 | زبدة | Zabda | Jenin | Location description | Unavailable | Present |
| 32 | كفيرت | Kufeirit | Jenin | Location description | Unavailable | Present |
| 33 | إمريحة | Imreiha | Jenin | Location description | Unavailable | Present |
| 34 | أم التوت | Umm at Tut | Jenin | Location description | Unavailable | Present |
| 35 | الشهداء (مثلث الشهداء) | Ash Shuhada (Mothalth Ash Shuhada) | Jenin | Location description | Unavailable | Present |
| 36 | جلقموس | Jalqamus | Jenin | Location description and GeoMOLG land area | 4.433 | Present |
| 37 | المغير | Al Mughayyir | Jenin | Location description and GeoMOLG land area | 12.567 | Present |
| 38 | المطلة | Al Mutilla | Jenin | Location description | Unavailable | Present |
| 39 | بير الباشا | Bir al Basha | Jenin | Location description | Unavailable | Present |
| 40 | الضمايرة | Ad Damayra | Jenin | Location description | Unavailable | Present |
| 41 | تلفيت | Telfit | Jenin | Location description | Unavailable | Present |
| 42 | مركة | Mirka | Jenin | Location description and GeoMOLG land area | 4.424 | Present |
| 43 | وادي دعوق | Wadi Du'oq | Jenin | Location description | Unavailable | Present |
| 44 | فحمة الجديدة | Fahma al Jadida | Jenin | Location description | Unavailable | Present |
| 45 | رابا | Raba | Jenin | Location description and GeoMOLG land area | 22.21 | Present |
| 46 | المنصورة | Al Mansura | Jenin | Location description | Unavailable | Present |
| 47 | مسلية | Misliya | Jenin | Location description and GeoMOLG land area | 8.692 | Present |
| 48 | فحمة | Fahma | Jenin | Location description and GeoMOLG land area | 4.858 | Present |
| 49 | الزاوية | Az Zawiya | Jenin | Location description | Unavailable | Present |
| 50 | صير | Sir | Jenin | Location description | Unavailable | Present |
| 51 | عنزة | 'Anza | Jenin | Location description and GeoMOLG land area | 4.711 | Present |
| 52 | صانور | Sanur | Jenin | Location description and GeoMOLG land area | 9.394 | Present |
| 53 | الرامة | Ar Rama | Jenin | Location description and GeoMOLG land area | 4.874 | Present |
| 54 | الجديدة | Al Judeida | Jenin | Location description and GeoMOLG land area | 6.532 | Present |
| 55 | العصاعصة | Al 'Asa'asa | Jenin | Location description | Unavailable | Present |
| 56 | العطارة | Al 'Attara | Jenin | Location description and GeoMOLG land area | 4.062 | Present |
| 57 | سيريس | Siris | Jenin | Location description and GeoMOLG land area | 12.341 | Present |
| 58 | الفندقومية | Al Fandaqumiya | Jenin | Location description and GeoMOLG land area | 4.076 | Present |
| 59 | بردلة | Bardala | Tubas & Northern Valleys | Location description and GeoMOLG land area | 32.79 | Present |
| 60 | عين البيضا | 'Ein el Beida | Tubas & Northern Valleys | Location description | Unavailable | Present |
| 61 | كردلة | Kardala | Tubas & Northern Valleys | Location description | Unavailable | Present |
| 62 | إبزيق | Ibziq | Tubas & Northern Valleys | Location description | Unavailable | Present |
| 63 | سلحب | Salhab | Tubas & Northern Valleys | Location description | Unavailable | Present |
| 64 | تياسير | Tayasir | Tubas & Northern Valleys | Location description and GeoMOLG land area | 25.017 | Present |
| 65 | الفارسية | Al Farisiya | Tubas & Northern Valleys | Location description | Unavailable | Present |
| 66 | العقبة | Al 'Aqaba | Tubas & Northern Valleys | Location description | Unavailable | Present |
| 67 | المالح | Al Malih | Tubas & Northern Valleys | Location description | Unavailable | Present |
| 68 | راس الفارعة | Ras al Far'a | Tubas & Northern Valleys | Location description | Unavailable | Present |
| 69 | خربة عاطوف | Khirbet 'Atuf | Tubas & Northern Valleys | Location description | Unavailable | Present |
| 70 | الحديدية | Al Hadidiya | Tubas & Northern Valleys | Location description | Unavailable | Present |
| 71 | عكابة | 'Akkaba | Tulkarm | Location description | Unavailable | Present |
| 72 | نزلة عيسى | Nazlat 'Isa | Tulkarm | Location description, Area (GeoMOLG) | 2.06 | Present |
| 73 | النزلة الشرقية | An Nazla ash Sharqiya | Tulkarm | Location description, Area (GeoMOLG) | 4.074 | Present |
| 74 | النزلة الوسطى | An Nazla al Wusta | Tulkarm | Location description | Unavailable | Present |
| 75 | النزلة الغربية | An Nazla al Gharbiya | Tulkarm | Location description | Unavailable | Present |
| 76 | صيدا | Seida | Tulkarm | Location description, Area (GeoMOLG) | 5.064 | Present |
| 77 | الجاروشية | Al Jarushiya | Tulkarm | Location description | Unavailable | Present |
| 78 | المسقوفة | Al Masqufa | Tulkarm | Location description | Unavailable | Present |
| 79 | إكتابا | Iktaba | Tulkarm | Location description | Unavailable | Present |
| 80 | عزبة الخلال | 'Izbat al Khilal | Tulkarm | Location description | Unavailable | Present |
| 81 | كفا | Kafa | Tulkarm | Location description | Unavailable | Present |
| 82 | الحفاصي | Al Haffasi | Tulkarm | Location description | Unavailable | Present |
| 83 | عزبة شوفة | 'Izbat Shufa | Tulkarm | Location description | Unavailable | Present |
| 84 | رامين | Ramin | Tulkarm | Location description, Area (GeoMOLG) | 8.934 | Present |
| 85 | فرعون | Far'un | Tulkarm | Location description, Area (GeoMOLG) | 5.666 | Present |
| 86 | شوفة | Shufa | Tulkarm | Location description, Area (GeoMOLG) | 11.321 | Present |
| 87 | خربة جبارة | Khirbet Jubara | Tulkarm | Location description, Area (GeoMOLG) | 2.561 | Present |
| 88 | سفارين | Saffarin | Tulkarm | Location description, Area (GeoMOLG) | 9.681 | Present |
| 89 | الراس | Ar Ras | Tulkarm | Location description, Area (GeoMOLG) | 5.83 | Present |
| 90 | كفر صور | Kafr Sur | Tulkarm | Location description, Area (GeoMOLG) | 11.167 | Present |
| 91 | كور | Kur | Tulkarm | Location description, Area (GeoMOLG) | 8.689 | Present |
| 92 | كفر زيباد | Kafr Zibad | Tulkarm | Location description, Area (GeoMOLG) | 7.016 | Present |
| 93 | كفر جمال | Kafr Jammal | Tulkarm | Location description, Area (GeoMOLG) | 14.842 | Present |
| 94 | كفر عبوش | Kafr 'Abbush | Tulkarm | Location description, Area (GeoMOLG) | 4.905 | Present |
| 95 | بزارية | Bazzariya | Nablus | Location description, Area (GeoMOLG) | 4.366 | Present |
| 96 | برقة | Burqa | Nablus | Location description, Area (GeoMOLG) | 18.732 | Present |
| 97 | ياصيد | Yasid | Nablus | Location description, Area (GeoMOLG) | 9.456 | Present |
| 98 | بيت إمرين | Beit Imrin | Nablus | Location description | Unavailable | Present |
| 99 | نصف جبيل | Nisf Jubeil | Nablus | Location description, Area (GeoMOLG) | 4.968 | Present |
| 100 | إجنسنيا | Ijnisinya | Nablus | Location description | Unavailable | Present |
| 101 | طلوزة | Talluza | Nablus | Location description, Area (GeoMOLG) | 58.109 | Present |
| 102 | الناقورة | An Naqura | Nablus | Location description, Area (GeoMOLG) | 5.496 | Present |
| 103 | الباذان | Al Badhan | Nablus | Location description and published land area | 13.281 | Present |
| 104 | دير شرف | Deir Sharaf | Nablus | Location description, Area (GeoMOLG) | 7.265 | Present |
| 105 | النصارية | An Nassariya | Nablus | Location description and published land area | 8.203 | Present |
| 106 | زواتا | Zawata | Nablus | Location description, Area (GeoMOLG) | 3.607 | Present |
| 107 | العقربانية | Al 'Aqrabaniya | Nablus | Location description and published land area | 13.574 | Present |
| 108 | قوصين | Qusin | Nablus | Location description, Area (GeoMOLG) | 4.559 | Present |
| 109 | بيت إيبا | Beit Iba | Nablus | Location description and published land area | 4.565 | Present |
| 110 | بيت حسن | Beit Hasan | Nablus | Location description and published land area | 4.281 | Present |
| 111 | بيت وزن | Beit Wazan | Nablus | Location description, Area (GeoMOLG) | 3.715 | Present |
| 112 | عين شبلي | 'Ein Shibli | Nablus | Location description | Unavailable | Present |
| 113 | عزموط | 'Azmut | Nablus | Location description, Area (GeoMOLG) | 9.882 | Present |
| 114 | دير الحطب | Deir al Hatab | Nablus | Location description, Area (GeoMOLG) | 11.565 | Present |
| 115 | صرة | Sarra | Nablus | Location description, Area (GeoMOLG) | 5.914 | Present |
| 116 | سالم | Salim | Nablus | Location description, Area (GeoMOLG) | 10.274 | Present |
| 117 | عراق بورين | 'Iraq Burin | Nablus | Location description | Unavailable | Present |
| 118 | تل | Tell | Nablus | Location description, Area (GeoMOLG) | 13.875 | Present |
| 119 | بيت دجن | Beit Dajan | Nablus | Location description, Area (GeoMOLG) | 44.102 | Present |
| 120 | روجيب | Rujeib | Nablus | Location description, Area (GeoMOLG) | 6.998 | Present |
| 121 | كفر قليل | Kafr Qallil | Nablus | Location description, Area (GeoMOLG) | 4.987 | Present |
| 122 | فروش بيت دجن | Furush Beit Dajan | Nablus | Location description and published land area | 20.082 | Present |
| 123 | مادما | Madama | Nablus | Location description, Area (GeoMOLG) | 3.392 | Present |
| 124 | بورين | Burin | Nablus | Location description, Area (GeoMOLG) | 18.366 | Present |
| 125 | عصيرة القبلية | 'Asira al Qibliya | Nablus | Preserved | 6.44 | Present |
| 126 | عورتا | 'Awarta | Nablus | Location description, Area (GeoMOLG) | 16.088 | Present |
| 127 | عوريف | 'Urif | Nablus | Location description, Area (GeoMOLG) | 3.981 | Present |
| 128 | أودلا | Odala | Nablus | Location description and published land area | 1.466 | Present |
| 129 | عينبوس | 'Einabus | Nablus | Location description, Area (GeoMOLG) | 4.06 | Present |
| 130 | زيتا جماعين | Zeita Jamma'in | Nablus | Location description, Area (GeoMOLG) | 12.868 | Present |
| 131 | أوصرين | Osarin | Nablus | Location description | Unavailable | Present |
| 132 | الطويل وتل الخشبة | Alttawel and Tall al Khashaba | Nablus | Location description | Unavailable | Present |
| 133 | يتما | Yatma | Nablus | Location description, Area (GeoMOLG) | 3.784 | Present |
| 134 | جوريش | Jurish | Nablus | Location description, Area (GeoMOLG) | 8.176 | Present |
| 135 | تلفيت | Talfit | Nablus | Location description, Area (GeoMOLG) | 6.296 | Present |
| 136 | الساوية | As Sawiya | Nablus | Location description, Area (GeoMOLG) | 10.807 | Present |
| 137 | مجدل بني فاضل | Majdal Bani Fadil | Nablus | Location description and published land area | 6.651 | Present |
| 138 | أللبن الشرقية | Al Lubban ash Sharqiya | Nablus | Location description | Unavailable | Present |
| 139 | قريوت | Qaryut | Nablus | Location description, Area (GeoMOLG) | 7.501 | Present |
| 140 | جالود | Jalud | Nablus | Location description, Area (GeoMOLG) | 15.815 | Present |
| 141 | عمورية | 'Ammuriya | Nablus | Location description, Area (GeoMOLG) | 3.11 | Present |
| 142 | دوما | Duma | Nablus | Location description, Area (GeoMOLG) | 17.375 | Present |
| 143 | فلامية | Falamya | Qalqilya | Location description | Unavailable | Present |
| 144 | كفر قدوم | Kafr Qaddum | Qalqilya | Location description, Area (GeoMOLG) | 18.838 | Present |
| 145 | جيت | Jit | Qalqilya | Location description, Area (GeoMOLG) | 6.394 | Present |
| 146 | باقة الحطب | Baqat al Hatab | Qalqilya | Location description | Unavailable | Present |
| 147 | حجة | Hajja | Qalqilya | Location description, Area (GeoMOLG) | 13.12 | Present |
| 148 | خربة صير | Khirbet Sir | Qalqilya | Location description | Unavailable | Present |
| 149 | فرعتا | Far'ata | Qalqilya | Location description, Area (GeoMOLG) | 1.682 | Present |
| 150 | إماتين | Immatin | Qalqilya | Location description | Unavailable | Present |
| 151 | الفندق | Al Funduq | Qalqilya | Location description, Area (GeoMOLG) | 1.622 | Present |
| 152 | النبي إلياس | An Nabi Elyas | Qalqilya | Location description | Unavailable | Present |
| 153 | كفر لاقف | Kafr Laqif | Qalqilya | Location description, Area (GeoMOLG) | 2.88 | Present |
| 154 | عرب أبو فردة | 'Arab Abu Farda | Qalqilya | Location description | Unavailable | Present |
| 155 | عزبة الطبيب | 'Izbat at Tabib | Qalqilya | Location description | Unavailable | Present |
| 156 | جنصافوط | Jinsafut | Qalqilya | Location description | Unavailable | Present |
| 157 | عرب الرماضين الجنوبي | 'Arab ar Ramadin al Janubi | Qalqilya | Location description | Unavailable | Present |
| 158 | عسلة | 'Isla | Qalqilya | Location description | Unavailable | Present |
| 159 | وادي الرشا | Wadi ar Rasha | Qalqilya | Location description | Unavailable | Present |
| 160 | راس الطيرة | Ras at Tira | Qalqilya | Location description | Unavailable | Present |
| 161 | راس عطية | Ras 'Atiya | Qalqilya | Location description | Unavailable | Present |
| 162 | الضبعة | Ad Dab'a | Qalqilya | Location description | Unavailable | Present |
| 163 | عزبة جلعود | 'Izbat Jal'ud | Qalqilya | Location description | Unavailable | Present |
| 164 | المدور | Al Mudawwar | Qalqilya | Location description | Unavailable | Present |
| 165 | عزبة سلمان | 'Izbat Salman | Qalqilya | Location description | Unavailable | Present |
| 166 | عزبة الأشقر | 'Izbat al Ashqar | Qalqilya | Location description | Unavailable | Present |
| 167 | بيت أمين | Beit Amin | Qalqilya | Location description | Unavailable | Present |
| 168 | سنيريا | Sanniriya | Qalqilya | Location description, Area (GeoMOLG) | 14.262 | Present |
| 169 | عزون عتمة | 'Azzun 'Atma | Qalqilya | Location description | Unavailable | Present |
| 170 | قيرة | Qira | Salfit | Location description, Area (GeoMOLG) | 2.258 | Present |
| 171 | مردا | Marda | Salfit | Location description | Unavailable | Present |
| 172 | حارس | Haris | Salfit | Location description, Area (GeoMOLG) | 8.393 | Present |
| 173 | ياسوف | Yasuf | Salfit | Location description, Area (published) | 6.037 | Present |
| 174 | مسحة | Mas-ha | Salfit | Location description, Area (GeoMOLG) | 8.217 | Present |
| 175 | إسكاكا | Iskaka | Salfit | Location description | Unavailable | Present |
| 176 | سرطة | Sarta | Salfit | Location description, Area (GeoMOLG) | 5.6 | Present |
| 177 | رافات | Rafat | Salfit | Location description | Unavailable | Present |
| 178 | فرخة | Farkha | Salfit | Location description, Area (GeoMOLG) | 5.635 | Present |
| 179 | خربة قيس | Khirbet Qeis | Salfit | Location description, Area (GeoMOLG) | 3.38 | Present |
| 180 | قراوة بني زيد | Qarawat Bani Zeid | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 5.069 | Present |
| 181 | مزارع النوباني | Mazari' an Nubani | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 9.677 | Present |
| 182 | كفر عين | Kafr 'Ein | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 7.192 | Present |
| 183 | بيت ريما | Beit Reema | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 184 | دير غسانة | Deir Ghassana | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 185 | عارورة | 'Arura | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 9.646 | Present |
| 186 | اللبن الغربي | Al Lubban al Gharbi | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 11.305 | Present |
| 187 | دير السودان | Deir as Sudan | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 5.852 | Present |
| 188 | رنتيس | Rantis | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 10.924 | Present |
| 189 | جلجيليا | Jilijliya | Ramallah and Al Bireh | Location description, Area (published) | 7.499 | Present |
| 190 | عجول | 'Ajjul | Ramallah and Al Bireh | Location description, Area (published) | 6.547 | Present |
| 191 | المغير | Al Mughayyir | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 192 | عابود | 'Abud | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 14.867 | Present |
| 193 | النبي صالح | An Nabi Salih | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 194 | خربة أبو فلاح | Khirbet Abu Falah | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 195 | أم صفا | Umm Safa | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 196 | دير نظام | Deir Nidham | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 4.771 | Present |
| 197 | دير أبو مشعل | Deir Abu Mash'al | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 198 | جيبيا | Jibiya | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 1.635 | Present |
| 199 | برهام | Burham | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 1.702 | Present |
| 200 | كفر مالك | Kafr Malik | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 51.202 | Present |
| 201 | شقبا | Shuqba | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 15.098 | Present |
| 202 | كوبر | Kobar | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 9.658 | Present |
| 203 | قبيا | Qibya | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 16.812 | Present |
| 204 | يبرود | Yabrud | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 2.282 | Present |
| 205 | بيتللو | Beitillu | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 206 | شبتين | Shabtin | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 4.503 | Present |
| 207 | جمالا | Jammala | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 208 | الدوحة | Ad Doha | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 209 | عين سينيا | 'Ein Siniya | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 3.155 | Present |
| 210 | دير جرير | Deir Jarir | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 211 | دير عمار | Deir 'Ammar | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 7.174 | Present |
| 212 | بدرس | Budrus | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 3.647 | Present |
| 213 | ابو شخيدم | Abu Shukheidim | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 1.718 | Present |
| 214 | جفنا | Jifna | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 6.05 | Present |
| 215 | دورا القرع | Dura al Qar' | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 4.013 | Present |
| 216 | المزرعة القبلية | Al Mazra'a al Qibliya | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 13.089 | Present |
| 217 | ابو قش | Abu Qash | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 4.896 | Present |
| 218 | دير قديس | Deir Qaddis | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 8.232 | Present |
| 219 | عين يبرود | 'Ein Yabrud | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 11.511 | Present |
| 220 | خربثا بني حارث | Kharbatha Bani Harith | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 7.136 | Present |
| 221 | راس كركر | Ras Karkar | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 13.521 | Present |
| 222 | صردا | Surda | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 223 | الجانية | Al Janiya | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 224 | المدية | Al Midya | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 7.031 | Present |
| 225 | رمون | Rammun | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 30.157 | Present |
| 226 | كفر نعمة | Kafr Ni'ma | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 9.697 | Present |
| 227 | بلعين | Bil'in | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 4.664 | Present |
| 228 | بيتين | Beitin | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 5.141 | Present |
| 229 | عين قينيا | 'Ein Qiniya | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 2.391 | Present |
| 230 | بدو المعرجات | Badiw al Mu'arrajat | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 231 | دير إبزيع | Deir Ibzi' | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 232 | عين عريك | 'Ein 'Arik | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 6.246 | Present |
| 233 | صفا | Saffa | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 13.672 | Present |
| 234 | برقة | Burqa | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 235 | بيت عور التحتا | Beit 'Ur at Tahta | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 4.619 | Present |
| 236 | بيت سيرا | Beit Sira | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 5.668 | Present |
| 237 | خربثا المصباح | Kharbatha al Misbah | Ramallah and Al Bireh | Location description | Unavailable | Present |
| 238 | بيت عور الفوقا | Beit 'Ur al Fauqa | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 3.73 | Present |
| 239 | الطيرة | At Tira | Ramallah and Al Bireh | Location description, Area (GeoMOLG) | 3.969 | Present |
| 240 | مرج نعجة | Marj Na'ja | Jericho and Al Aghwar | Location description | Unavailable | Present |
| 241 | الزبيدات | Az Zubeidat | Jericho and Al Aghwar | Location description | Unavailable | Present |
| 242 | مرج الغزال | Marj al Ghazal | Jericho and Al Aghwar | Location description | Unavailable | Present |
| 243 | الجفتلك | Al Jiftlik | Jericho and Al Aghwar | Location description, Area (GeoMOLG) | 82.962 | Present |
| 244 | فصايل | Fasayil | Jericho and Al Aghwar | Location description, Area (GeoMOLG) | 46.829 | Present |
| 245 | النويعمة | An Nuwei'ma | Jericho and Al Aghwar | Location description | Unavailable | Present |
| 246 | عين الديوك الفوقا | 'Ein ad Duyuk al Fauqa | Jericho and Al Aghwar | Location description, Area (GeoMOLG) | 21.984 | Present |
| 247 | النبي موسى | An Nabi Musa | Jericho and Al Aghwar | Location description, Area (GeoMOLG) | 130.986 | Present |
| 248 | رافات | Rafat | Jerusalem | Location description | Unavailable | Present |
| 249 | مخماس | Mikhmas | Jerusalem | Location description, Area (GeoMOLG) | 15.303 | Present |
| 250 | قلنديا | Qalandiya | Jerusalem | Location description, Area (GeoMOLG) | 4.202 | Present |
| 251 | بيت دقو | Beit Duqqu | Jerusalem | Location description, Area (GeoMOLG) | 5.522 | Present |
| 252 | جبع | Jaba' | Jerusalem | Location description, Area (GeoMOLG) | 13.365 | Present |
| 253 | الجديرة | Al Judeira | Jerusalem | Location description, Area (GeoMOLG) | 2.062 | Present |
| 254 | الجيب | Al Jib | Jerusalem | Location description, Area (GeoMOLG) | 8.201 | Present |
| 255 | بيت إجزا | Beit Ijza | Jerusalem | Location description | Unavailable | Present |
| 256 | القبيبة | Al Qubeiba | Jerusalem | Location description | Unavailable | Present |
| 257 | خرائب أم اللحم | Kharayib Umm al Lahim | Jerusalem | Location description | Unavailable | Present |
| 258 | النبي صموئيل | An Nabi Samwil | Jerusalem | Location description | Unavailable | Present |
| 259 | حزما | Hizma | Jerusalem | Location description, Area (GeoMOLG) | 10.181 | Present |
| 260 | بيت حنينا البلد | Beit Hanina al Balad | Jerusalem | Location description | Unavailable | Present |
| 261 | بيت إكسا | Beit Iksa | Jerusalem | Location description | Unavailable | Present |
| 262 | الكعابنة (تجمع بدوي) | Al Ka'abina (Tajammu' Badawi) | Jerusalem | Location description | Unavailable | Present |
| 263 | الزعيم | Az Za'ayyem | Jerusalem | Location description | Unavailable | Present |
| 264 | عرب الجهالين (سلامات) | 'Arab al Jahalin (Salamat) | Jerusalem | Location description | Unavailable | Present |
| 265 | الولجة | Al Walaja | Bethlehem | Location description, Area (published) | 4.328 | Present |
| 266 | خلة النعمان | Khallet an Nu'man | Bethlehem | Location description | Unavailable | Present |
| 267 | الخاص | Al Khas | Bethlehem | Location description | Unavailable | Present |
| 268 | خلة حمامة | Khallet Hamameh | Bethlehem | Location description | Unavailable | Present |
| 269 | دار صلاح | Dar Salah | Bethlehem | Location description | Unavailable | Present |
| 270 | حوسان | Husan | Bethlehem | Location description, Area (published) | 7.361 | Present |
| 271 | وادي فوكين | Wadi Fukin | Bethlehem | Location description, Area (GeoMOLG) | 10.193 | Present |
| 272 | هندازة وبريضعة | Hindaza and Bureid'a | Bethlehem | Location description | Unavailable | Present |
| 273 | الشواورة | Ash Shawawra | Bethlehem | Location description | Unavailable | Present |
| 274 | إرطاس | Artas | Bethlehem | Location description | Unavailable | Present |
| 275 | بيت تعمر | Beit Ta'mir | Bethlehem | Location description, Area (GeoMOLG) | 221.315 | Present |
| 276 | خلة اللوزة | Khallet al Louza | Bethlehem | Location description | Unavailable | Present |
| 277 | الجبعة | Al Jab'a | Bethlehem | Location description, Area (GeoMOLG) | 7.252 | Present |
| 278 | الفريديس | Al Fureidis | Bethlehem | Location description | Unavailable | Present |
| 279 | وادي رحال | Wadi Rahhal | Bethlehem | Location description | Unavailable | Present |
| 280 | جب الذيب | Jub adh Dhib | Bethlehem | Location description | Unavailable | Present |
| 281 | خلة سكاريا | Khallet Sakariya | Bethlehem | Location description | Unavailable | Present |
| 282 | خلة الحداد | Khallet al Haddad | Bethlehem | Location description | Unavailable | Present |
| 283 | المعصرة | Al Ma'sara | Bethlehem | Location description | Unavailable | Present |
| 284 | وادي النيص | Wadi an Nis | Bethlehem | Location description | Unavailable | Present |
| 285 | خربة الدير | Khirbet ad Deir | Bethlehem | Location description | Unavailable | Present |
| 286 | جورة الشمعة | Jurat ash Sham'a | Bethlehem | Location description | Unavailable | Present |
| 287 | مراح معلا | Marah Ma'alla | Bethlehem | Location description | Unavailable | Present |
| 288 | الحلقوم | Al Halqum | Bethlehem | Location description | Unavailable | Present |
| 289 | أم سلمونة | Umm Salamuna | Bethlehem | Location description | Unavailable | Present |
| 290 | المنشية | Al Manshiya | Bethlehem | Location description | Unavailable | Present |
| 291 | مراح رباح | Marah Rabah | Bethlehem | Location description | Unavailable | Present |
| 292 | وادي امحيميد | Wadi Immhamid | Bethlehem | Location description | Unavailable | Present |
| 293 | خربة تقوع | Khirbet Tuqu' | Bethlehem | Location description | Unavailable | Present |
| 294 | المنيا | Al Maniya | Bethlehem | Location description | Unavailable | Present |
| 295 | كيسان | Kisan | Bethlehem | Location description | Unavailable | Present |
| 296 | عرب الرشايدة | 'Arab ar Rashayida | Bethlehem | Location description, Area (GeoMOLG) | 196.914 | Present |
| 297 | خربة الدير | Khirbet ad Deir | Hebron | Location description | Unavailable | Present |
| 298 | جالا | Jala | Hebron | Location description | Unavailable | Present |
| 299 | حتا | Hitta | Hebron | Location description | Unavailable | Present |
| 300 | شيوخ العروب | Shuyukh al 'Arrub | Hebron | Location description | Unavailable | Present |
| 301 | كوازيبا | Kuziba | Hebron | Location description | Unavailable | Present |
| 302 | قلاع زيتا | Qla’a Zeta | Hebron | Location description | Unavailable | Present |
| 303 | وادي الريم | Wadi ar Rim | Hebron | Location description | Unavailable | Present |
| 304 | سوبا | Suba | Hebron | Location description | Unavailable | Present |
| 305 | قنان النمر | Qinan an Namir | Hebron | Location description | Unavailable | Present |
| 306 | بيت مقدوم | Beit Maqdum | Hebron | Location description | Unavailable | Present |
| 307 | ألكوم | El Kaum | Hebron | Location description | Unavailable | Present |
| 308 | البويرة (البقعة) | Al Bouaierah (Al Baq'a) | Hebron | Location description | Unavailable | Present |
| 309 | البويرة (عقبة انجيلة) | Al Bouaierah (Aqabat Injeleh) | Hebron | Location description | Unavailable | Present |
| 310 | المورق | Al Muwarraq | Hebron | Location description | Unavailable | Present |
| 311 | طاروسة | Tarusa | Hebron | Location description | Unavailable | Present |
| 312 | دير سامت | Deir Samit | Hebron | Location description | Unavailable | Present |
| 313 | مسافر بني نعيم (خلة المسافر) | Masafer Bani Na'im )Khallet Al Masafer( | Hebron | Location description | Unavailable | Present |
| 314 | سكة | Sikka | Hebron | Location description | Unavailable | Present |
| 315 | بيرين | Birin | Hebron | Location description | Unavailable | Present |
| 316 | العين | Al'en | Hebron | Location description | Unavailable | Present |
| 317 | طواس | Tawas | Hebron | Location description | Unavailable | Present |
| 318 | خرسا | Khursa | Hebron | Location description | Unavailable | Present |
| 319 | طرامة | Tarrama | Hebron | Location description | Unavailable | Present |
| 320 | المجد | Al Majd | Hebron | Location description | Unavailable | Present |
| 321 | مراح البقار | Marah al Baqqar | Hebron | Location description | Unavailable | Present |
| 322 | حدب ألفوار | Hadab al Fawwar | Hebron | Location description | Unavailable | Present |
| 323 | دير العسل التحتا | Deir al 'Asal at Tahta | Hebron | Location description | Unavailable | Present |
| 324 | وادي الشاجنة | Wadi ash Shajina | Hebron | Location description | Unavailable | Present |
| 325 | الصرة | As Sura | Hebron | Location description | Unavailable | Present |
| 326 | دير رازح | Deir Razih | Hebron | Location description | Unavailable | Present |
| 327 | الريحية | Ar Rihiya | Hebron | Location description | Unavailable | Present |
| 328 | زيف | Zif | Hebron | Location description | Unavailable | Present |
| 329 | دير العسل الفوقا | Deir al 'Asal al Fauqa | Hebron | Location description | Unavailable | Present |
| 330 | إمريش | Imreish | Hebron | Location description | Unavailable | Present |
| 331 | إسكيك | Iskeik | Hebron | Location description | Unavailable | Present |
| 332 | البويب | Al Buweib | Hebron | Location description, Area (GeoMOLG) | 141.432 | Present |
| 333 | بيت الروش التحتا | Beit ar Rush at Tahta | Hebron | Location description | Unavailable | Present |
| 334 | بيت مرسم | Beit Mirsim | Hebron | Location description | Unavailable | Present |
| 335 | بيت الروش الفوقا | Beit ar Rush al Fauqa | Hebron | Location description | Unavailable | Present |
| 336 | كرمة | Karma | Hebron | Location description | Unavailable | Present |
| 337 | بيت عمرة | Beit 'Amra | Hebron | Location description | Unavailable | Present |
| 338 | الكعابنه - أم الدرج (الزويدين) | Al Ka’abneh -Om Adaraj (Alzoyedeen) | Hebron | Location description | Unavailable | Present |
| 339 | أم الشقحان | Umm Ashoqhan | Hebron | Location description | Unavailable | Present |
| 340 | خلة المية | Khallet al Maiyya | Hebron | Location description | Unavailable | Present |
| 341 | الرفاعية والديرات | Ar Rifa'iyya and Ad Deirat | Hebron | Location description | Unavailable | Present |
| 342 | خشم الكرم | Khashem al Karem | Hebron | Location description | Unavailable | Present |
| 343 | كرزة | Kurza | Hebron | Location description | Unavailable | Present |
| 344 | رابود | Rabud | Hebron | Location description | Unavailable | Present |
| 345 | أم لصفا وابو شبان | Umm Lasafa and Abu Shabban | Hebron | Location description | Unavailable | Present |
| 346 | البرج والبيرة | Al Burj and Al Bira | Hebron | Location description | Unavailable | Present |
| 347 | مجد الباع | Majd AlBa' | Hebron | Location description | Unavailable | Present |
| 348 | قنان جابر | Qinan Jaber | Hebron | Location description | Unavailable | Present |
| 349 | سومرة | Somara | Hebron | Location description | Unavailable | Present |
| 350 | التواني | At Tuwani | Hebron | Location description | Unavailable | Present |
| 351 | النجادة | An Najada | Hebron | Location description | Unavailable | Present |
| 352 | خربة شويكة | Khirbet Shuweika | Hebron | Location description | Unavailable | Present |
| 353 | عناب الكبير | 'Anab al Kabir | Hebron | Location description | Unavailable | Present |
| 354 | شعب البطم | Shi'b al Batim | Hebron | Location description | Unavailable | Present |
| 355 | الرماضين | Ar Ramadin | Hebron | Location description, Area (GeoMOLG) | 10.648 | Present |
| 356 | خربة الفخيت | Khirbet al Fakheit | Hebron | Location description | Unavailable | Present |
| 357 | خربة بير العد | Khirbet Bir al 'Idd | Hebron | Location description | Unavailable | Present |
| 358 | خربة زنوتة | Khirbet Zanuta | Hebron | Location description | Unavailable | Present |
| 359 | إمنيزل | Imneizil | Hebron | Location description | Unavailable | Present |
| 360 | عرب الفريجات | 'Arab al Fureijat | Hebron | Location description | Unavailable | Present |
