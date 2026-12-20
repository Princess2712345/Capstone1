import type { EsiLevel, SymptomHit } from './types'

export type Lang = 'en' | 'fil' | 'ceb'
export type LangChoice = Lang | 'auto'
export type Disposition = 'er' | 'rhu' | 'bhs'

export interface Phrase {
  en: string
  fil: string
  ceb: string
}

export interface ConsultationGuide {
  language: Lang
  languageName: string
  confidence: 'high' | 'mixed' | 'low'
  scores: Record<Lang, number>
  topicId: string
  topicLabel: Phrase
  esi: EsiLevel
  disposition: Disposition
  opening: Phrase
  questions: Phrase[]
  redFlags: Phrase[]
  checks: Phrase[]
  counsel: Phrase[]
  dispositionLine: Phrase
  staffNote: string
}

export const LANG_NAME: Record<Lang, string> = {
  en: 'English',
  fil: 'Filipino',
  ceb: 'Cebuano'
}

const EN_MARKERS = [
  'chest pain', 'shortness of breath', 'difficulty breathing', 'cannot breathe',
  'unresponsive', 'not breathing', 'fever', 'cough', 'pregnant', 'bleeding',
  'diarrhea', 'vomiting', 'headache', 'swelling', 'fracture', 'dizzy',
  'blood pressure', 'sore throat', 'rash', 'child', 'since', 'pain', 'breath'
]

const FIL_MARKERS = [
  'hirap huminga', 'hindi makahinga', 'hinihingal', 'masakit ang dibdib', 'masikip ang dibdib',
  'sakit sa dibdib', 'lagnat', 'pagtatae', 'nagtatae', 'nagsusuka', 'pagsusuka',
  'nahihilo', 'mataas ang dugo', 'sakit ng ulo', 'masakit ang ulo', 'lalamunan', 'tainga', 'nauuhaw',
  'masakit umihi', 'mahapdi', 'sanggol', 'nalulungkot', 'altapresyon', 'pagdurugo',
  'namamaga', 'nabalian', 'mainit ang katawan', 'hindi tumutugon', 'anak ko',
  'masakit', 'hindi', 'kasi', 'yung', 'po'
]

const CEB_MARKERS = [
  'lisod pagginhawa', 'sakit sa dughan', 'sakit sa dibdib', 'walay tubag',
  'hilanat', 'kalibanga', 'nagsuka', 'kaguol', 'dalunggan', 'tutunlan',
  'lutahan', 'hubag', 'nabali', 'samtang', 'kanunay', 'lipong', 'kauhaw',
  'init ang lawas', 'sakit mo-ihi', 'gihapo', 'kaayo', 'akong', 'walay',
  'pagginhawa', 'dughan', 'lisod', 'nagsingot', 'nga '
]

function hits(text: string, markers: string[]) {
  let score = 0
  for (const marker of markers) {
    const found = marker.includes(' ')
      ? text.includes(marker)
      : marker.length <= 3
        ? new RegExp(`\\b${marker}\\b`).test(text)
        : text.includes(marker)
    if (found) score += marker.includes(' ') ? 3 : 1
  }
  return score
}

const CHILD_AGE_WORDS: Record<string, number> = {
  usa: 1, isa: 1, one: 1,
  duha: 2, dalawa: 2, two: 2,
  tulo: 3, tatlo: 3, three: 3,
  upat: 4, apat: 4, four: 4,
  lima: 5, five: 5
}

/** Age of the person the complaint is about, when a caregiver names a child. */
export function subjectAge(complaint: string, chartAge: number) {
  const hay = complaint.toLowerCase()
  if (!/\b(anak|bata|child|baby|sanggol|infant)\b/.test(hay)) return chartAge
  const digit = hay.match(/\b([0-9]|1[0-2])\b(?=\s*(?:ka\s+)?(?:tuig|taon|years?)\b)/)
  if (digit) return Number(digit[1])
  for (const [word, age] of Object.entries(CHILD_AGE_WORDS)) {
    if (new RegExp(`\\b${word}\\b`).test(hay) && /\b(tuig|taon|years?)\b/.test(hay)) return age
  }
  return chartAge
}

export function detectLanguage(text: string): { language: Lang; confidence: ConsultationGuide['confidence']; scores: Record<Lang, number> } {
  const hay = ` ${text.toLowerCase().replace(/\s+/g, ' ')} `
  const scores: Record<Lang, number> = {
    en: hits(hay, EN_MARKERS),
    fil: hits(hay, FIL_MARKERS),
    ceb: hits(hay, CEB_MARKERS)
  }
  const ranked = (Object.entries(scores) as [Lang, number][]).sort((a, b) => b[1] - a[1])
  const [top, next] = ranked
  if (!top || top[1] === 0) {
    return { language: 'en', confidence: 'low', scores }
  }
  const confidence = next && next[1] > 0 && top[1] - next[1] <= 1 ? 'mixed' : 'high'
  return { language: top[0], confidence, scores }
}

interface Topic {
  id: string
  label: Phrase
  questions: Phrase[]
  redFlags: Phrase[]
  checks: Phrase[]
  counsel: Phrase[]
}

const SHARED_OPENING: Phrase = {
  en: 'Good day. Tell me in your own words what you feel. I will ask a few questions. A licensed clinician confirms the plan before any medicine or referral.',
  fil: 'Magandang araw. Sabihin ninyo sa sariling salita ang nararamdaman ninyo. May ilang tanong ako. Kokumpirmahin muna ng lisensyadong doktor ang plano bago ang anumang gamot o referral.',
  ceb: 'Maayong adlaw. Isulti sa imong kaugalingong pulong unsay imong gibati. Mangutana ko ug pipila. Ang lisensyadong doktor maoy mokumpirma sa plano una ang tambal o referral.'
}

const CHILD_QUESTION: Phrase = {
  en: 'How old is the child, are they drinking, and do they have tears when they cry?',
  fil: 'Ilang taon ang bata? Umiinom ba, at may luha ba kapag umiiyak?',
  ceb: 'Pila ka tuig ang bata? Moinom ba, ug naa bay luha kung mohilak?'
}

const SAFETY_QUESTION: Phrase = {
  en: 'Are you thinking of harming yourself right now? You can answer here. I will stay with you.',
  fil: 'Iniisip ba ninyo ngayon na saktan ang sarili? Puwede ninyong sabihin dito. Sasamahan ko kayo.',
  ceb: 'Naghunahuna ka ba karon nga pasakitan ang imong kaugalingon? Puwede ka mosulti dinhi. Uban ko nimo.'
}

const ER_COUNSEL: Phrase[] = [
  {
    en: 'Stay with the patient. Call the City Infirmary ER and ask for municipal transport.',
    fil: 'Samahan ang pasyente. Tawagan ang City Infirmary ER at humingi ng sasakyan ng lungsod.',
    ceb: 'Ubani ang pasyente. Tawagi ang City Infirmary ER ug pangayo og sakyanan sa lungsod.'
  },
  {
    en: 'Do not give food, drink, or a new medicine while waiting.',
    fil: 'Huwag magbigay ng pagkain, inumin, o bagong gamot habang naghihintay.',
    ceb: 'Ayaw hatagi og pagkaon, ilimnon, o bag-ong tambal samtang naghulat.'
  },
  {
    en: 'A second health worker should stay until the patient is received at the ER.',
    fil: 'Dapat may pangalawang health worker na sasama hanggang matanggap sa ER.',
    ceb: 'Kinahanglan adunay ikaduhang health worker nga mouban hangtod madawat sa ER.'
  }
]

const RETURN_IF: Phrase = {
  en: 'Come back the same day, or go to the ER, if a red flag appears. Do not wait for the next clinic day.',
  fil: 'Bumalik sa araw ding ito, o pumunta sa ER, kung may lumitaw na red flag. Huwag hintayin ang susunod na araw ng klinika.',
  ceb: 'Balik sa mao rang adlawa, o adto sa ER, kung motungha ang red flag. Ayaw hulata ang sunod nga adlaw sa klinika.'
}

const TOPICS: Topic[] = [
  {
    id: 'resus',
    label: { en: 'Collapse or not breathing', fil: 'Nanghina o hindi humihinga', ceb: 'Nahugno o dili moginhawa' },
    questions: [
      { en: 'Are they responding when you call or tap their shoulder?', fil: 'Tumutugon ba kapag tinawag o tinapik sa balikat?', ceb: 'Mutubag ba kung tawgon o tapikon sa abaga?' },
      { en: 'Are they breathing, and can you feel a pulse?', fil: 'Humihinga ba, at may pulso ba?', ceb: 'Nagginhawa ba, ug naa bay pulso?' },
      { en: 'When did this start, and what were they doing?', fil: 'Kailan nagsimula, at ano ang ginagawa nila?', ceb: 'Kanus-a nagsugod, ug unsa ang ilang gibuhat?' }
    ],
    redFlags: [
      { en: 'No response, no breathing, or no pulse is an emergency now.', fil: 'Walang tugon, walang hininga, o walang pulso: emergency ito ngayon.', ceb: 'Walay tubag, walay ginhawa, o walay pulso: emergency kini karon.' },
      { en: 'Do not put this patient in the outpatient queue.', fil: 'Huwag ilagay sa pila ng outpatient.', ceb: 'Ayaw ibutang sa pila sa outpatient.' }
    ],
    checks: [
      { en: 'Look, listen, and feel for breathing for 10 seconds only, then call ER.', fil: 'Tingnan, pakinggan, at damhin ang hininga sa loob ng 10 segundo, tapos tawagan ang ER.', ceb: 'Tan-awa, paminawa, ug bati-a ang ginhawa sulod sa 10 segundos, unya tawagi ang ER.' },
      { en: 'Note the time and who is with the patient.', fil: 'Itala ang oras at kung sino ang kasama.', ceb: 'Isulat ang oras ug kinsa ang kauban.' }
    ],
    counsel: ER_COUNSEL
  },
  {
    id: 'stroke',
    label: { en: 'Sudden weakness or speech change', fil: 'Biglang panghihina o pagbabago ng pagsasalita', ceb: 'Kalit nga kahuyang o kausaban sa pagsulti' },
    questions: [
      { en: 'When did the face, arm, or speech change? What time was the person last well?', fil: 'Kailan nagbago ang mukha, braso, o pagsasalita? Anong oras huling ayos ang tao?', ceb: 'Kanus-a nausab ang nawong, bukton, o pagsulti? Unsa nga oras kataposon nga maayo pa?' },
      { en: 'Is one side weak, and is speech slurred?', fil: 'Mahina ba ang isang panig, at malabo ba ang pagsasalita?', ceb: 'Huyang ba ang usa ka kilid, ug malumaw ba ang pagsulti?' },
      { en: 'Any seizure, head injury, or blood-thinner medicine?', fil: 'May seizure, tama sa ulo, o gamot na pampalabnaw ng dugo?', ceb: 'Naa bay seizure, napangdol sa ulo, o tambal nga mopagniwang sa dugo?' }
    ],
    redFlags: [
      { en: 'Face droop, arm weakness, or sudden slurred speech goes to the ER now.', fil: 'Baluktot na mukha, mahinang braso, o biglang malabong salita: ER ngayon.', ceb: 'Bagol ang nawong, huyang ang bukton, o kalit malumaw ang sulti: ER karon.' },
      { en: 'Do not give food, drink, or aspirin on the way.', fil: 'Huwag magbigay ng pagkain, inumin, o aspirin papunta.', ceb: 'Ayaw hatagi og pagkaon, ilimnon, o aspirin samtang padulong.' }
    ],
    checks: [
      { en: 'Ask them to smile, lift both arms, and repeat a short sentence. Record the time.', fil: 'Pakinyabit, paangat ang dalawang braso, at paulitin ang maikling pangungusap. Itala ang oras.', ceb: 'Pangita-a nga mopahiyom, iisa ang duha ka bukton, ug sublion ang mubo nga sentence. Isulat ang oras.' },
      { en: 'Blood pressure once, if it does not delay transport.', fil: 'Isang beses ang blood pressure, kung hindi nito maaantala ang transport.', ceb: 'Kausa ra ang blood pressure, kung dili kini molangan sa transport.' }
    ],
    counsel: ER_COUNSEL
  },
  {
    id: 'chest',
    label: { en: 'Chest pain', fil: 'Sakit sa dibdib', ceb: 'Sakit sa dughan' },
    questions: [
      { en: 'When did the chest pain start, and is it still there?', fil: 'Kailan nagsimula ang sakit sa dibdib, at nariyan pa ba?', ceb: 'Kanus-a nagsugod ang sakit sa dughan, ug naa pa ba?' },
      { en: 'Does it spread to the arm, jaw, neck, or back?', fil: 'Umaabot ba sa braso, panga, leeg, o likod?', ceb: 'Moabot ba sa bukton, apapangig, liog, o likod?' },
      { en: 'Any sweating, nausea, fainting, or trouble breathing?', fil: 'May pawis, pagduduwal, pagkahimatay, o hirap sa paghinga?', ceb: 'Naa bay singot, kasukaon, hinimatay, o lisod pagginhawa?' },
      { en: 'What heart or blood-pressure medicines do you take?', fil: 'Anong gamot sa puso o altapresyon ang iniinom ninyo?', ceb: 'Unsa nga tambal sa kasingkasing o high blood imong giinom?' }
    ],
    redFlags: [
      { en: 'Pain with sweating, fainting, or breathlessness bypasses the outpatient queue.', fil: 'Sakit na may pawis, pagkahimatay, o hirap huminga: huwag sa pila ng outpatient.', ceb: 'Sakit uban ang singot, hinimatay, o lisod pagginhawa: ayaw sa pila sa outpatient.' },
      { en: 'Pain that spreads to the arm or jaw is treated as an emergency until a clinician says otherwise.', fil: 'Sakit na umaabot sa braso o panga: emergency muna hanggang sabihin ng doktor.', ceb: 'Sakit nga moabot sa bukton o apapangig: emergency una hangtod moingon ang doktor.' }
    ],
    checks: [
      { en: 'Blood pressure, pulse, and whether they can speak a full sentence.', fil: 'Blood pressure, pulso, at kung nakakabuo ng buong pangungusap.', ceb: 'Blood pressure, pulso, ug kung makasulti ba og tibuok sentence.' },
      { en: 'List current medicines and the last dose. Do not start aspirin unless the clinician orders it.', fil: 'Ilista ang gamot at ang huling ininom. Huwag magsimula ng aspirin kung walang utos ng doktor.', ceb: 'Ilista ang tambal ug ang kataposang dosis. Ayaw pagsugod og aspirin kung walay sugo sa doktor.' }
    ],
    counsel: [
      { en: 'Sit and rest. Loosen tight clothing. Stay with a health worker.', fil: 'Umupo at magpahinga. Luwagan ang masikip na damit. May health worker na kasama.', ceb: 'Lingkod ug pahuway. Hubari ang hugot nga sinina. Uban ang health worker.' },
      { en: 'Bring the PhilHealth card and medicine list if you are sent to the RHU or ER.', fil: 'Dalhin ang PhilHealth card at listahan ng gamot kung ipapunta sa RHU o ER.', ceb: 'Dala ang PhilHealth card ug lista sa tambal kung ipadala sa RHU o ER.' }
    ]
  },
  {
    id: 'breath',
    label: { en: 'Trouble breathing', fil: 'Hirap huminga', ceb: 'Lisod pagginhawa' },
    questions: [
      { en: 'Did the trouble breathing start suddenly or over days?', fil: 'Bigla ba nagsimula ang hirap huminga, o ilang araw na?', ceb: 'Kalit ba nagsugod ang lisod pagginhawa, o pipila na ka adlaw?' },
      { en: 'Can you speak a full sentence, or only a few words?', fil: 'Nakakabuo ba kayo ng pangungusap, o ilang salita lang?', ceb: 'Makasulti ba og tibuok sentence, o pipila ra ka pulong?' },
      { en: 'Any fever, cough, chest pain, wheeze, or swelling of the lips?', fil: 'May lagnat, ubo, sakit sa dibdib, huni, o pamamaga ng labi?', ceb: 'Naa bay hilanat, ubo, sakit sa dughan, huni, o hubag sa ngabil?' },
      { en: 'Do you use an inhaler, oxygen, or TB medicines?', fil: 'Gumagamit ba kayo ng inhaler, oxygen, o gamot sa TB?', ceb: 'Naggamit ba og inhaler, oxygen, o tambal sa TB?' }
    ],
    redFlags: [
      { en: 'Unable to speak, blue lips, or sudden breathlessness goes to the ER.', fil: 'Hindi makapagsalita, asul na labi, o biglang hirap huminga: sa ER.', ceb: 'Dili makasulti, asul ang ngabil, o kalit lisod pagginhawa: sa ER.' },
      { en: 'A child who is breathing fast or pulling in at the ribs needs the RHU or ER today.', fil: 'Batang mabilis huminga o umuuga ang tadyang: RHU o ER ngayong araw.', ceb: 'Bata nga paspas moginhawa o musud ang gusok: RHU o ER karong adlawa.' }
    ],
    checks: [
      { en: 'Count breaths for 30 seconds and double it. Note fever and oxygen if the station has a pulse oximeter.', fil: 'Bilangin ang hininga sa 30 segundo at doblehin. Itala ang lagnat at oxygen kung may pulse oximeter.', ceb: 'Ihap ang ginhawa sulod sa 30 segundos ug dobleha. Isulat ang hilanat ug oxygen kung naa ang pulse oximeter.' },
      { en: 'Ask about household cough, night sweats, and weight loss before the pulmonology visit.', fil: 'Itanong ang ubo sa bahay, pawis sa gabi, at pangangayayat bago ang pulmonology.', ceb: 'Pangutan-a ang ubo sa balay, singot sa gabii, ug pagniwang una ang pulmonology.' }
    ],
    counsel: [
      { en: 'Sit upright. Use only the inhaler already prescribed for them.', fil: 'Umupo nang tuwid. Gamitin lang ang inhaler na naireseta na sa kanila.', ceb: 'Lingkod nga tul-id. Gamita lang ang inhaler nga gireseta na nila.' },
      { en: 'If cough has lasted more than two weeks, book the RHU for TB screening. Do not start antibiotics at the BHS.', fil: 'Kung mahigit dalawang linggo na ang ubo, magpa-book sa RHU para sa TB screening. Huwag mag-antibiotic sa BHS.', ceb: 'Kung sobra na sa duha ka semana ang ubo, pa-book sa RHU para sa TB screening. Ayaw pagsugod og antibiotic sa BHS.' }
    ]
  },
  {
    id: 'ob',
    label: { en: 'Pregnancy concern', fil: 'Alalahanin sa pagbubuntis', ceb: 'Kabalaan sa pagmabdos' },
    questions: [
      { en: 'How many weeks pregnant, and when was the last prenatal visit?', fil: 'Ilang linggo na ang buntis, at kailan ang huling prenatal?', ceb: 'Pila ka semana na ang buntis, ug kanus-a ang kataposang prenatal?' },
      { en: 'Is there bleeding, water leaking, severe headache, or the baby moving less?', fil: 'May pagdurugo, tumutulong tubig, matinding sakit ng ulo, o mas kaunti ang galaw ng baby?', ceb: 'Naa bay dugo, nagtulo ang tubig, grabe nga sakit sa ulo, o nihinay ang lihok sa baby?' },
      { en: 'Any blurred vision, swelling of the face, or pain in the upper belly?', fil: 'May malabong paningin, namamagang mukha, o sakit sa itaas ng tiyan?', ceb: 'Naa bay hanap nga panan-aw, hubag nga nawong, o sakit sa ibabaw sa tiyan?' },
      { en: 'Which RHU holds the prenatal card?', fil: 'Aling RHU ang may prenatal card?', ceb: 'Asa nga RHU ang naghupot sa prenatal card?' }
    ],
    redFlags: [
      { en: 'Bleeding, convulsions, severe headache, or the baby not moving goes to the ER or the on-call OB today.', fil: 'Pagdurugo, kombulsyon, matinding sakit ng ulo, o hindi gumagalaw ang baby: ER o on-call OB ngayon.', ceb: 'Dugo, kombulsyon, grabe nga sakit sa ulo, o dili mohilak og lihok ang baby: ER o on-call OB karon.' },
      { en: 'Do not do an internal exam at the BHS.', fil: 'Huwag mag-internal exam sa BHS.', ceb: 'Ayaw paghimo og internal exam sa BHS.' }
    ],
    checks: [
      { en: 'Blood pressure, temperature, and fetal heart tones if the midwife is present.', fil: 'Blood pressure, temperatura, at fetal heart tones kung nariyan ang midwife.', ceb: 'Blood pressure, temperatura, ug fetal heart tones kung naa ang midwife.' },
      { en: 'Ask for the prenatal card, blood type, and ferrous sulfate supply.', fil: 'Hingin ang prenatal card, blood type, at supply ng ferrous sulfate.', ceb: 'Pangayo-a ang prenatal card, blood type, ug supply sa ferrous sulfate.' }
    ],
    counsel: [
      { en: 'Lie on the left side while waiting. Note the time bleeding or pain started.', fil: 'Humiga sa kaliwang tagiliran habang naghihintay. Itala kung kailan nagsimula ang dugo o sakit.', ceb: 'Higdang sa wala nga kilid samtang naghulat. Isulat kanus-a nagsugod ang dugo o sakit.' },
      { en: 'Bring the prenatal card to RHU 2 or the ER. Continue ferrous sulfate unless the clinician stops it.', fil: 'Dalhin ang prenatal card sa RHU 2 o ER. Ipagpatuloy ang ferrous sulfate maliban kung ipahinto ng doktor.', ceb: 'Dala ang prenatal card sa RHU 2 o ER. Ipadayon ang ferrous sulfate gawas kung ipahunong sa doktor.' }
    ]
  },
  {
    id: 'injury',
    label: { en: 'Injury or possible fracture', fil: 'Sugat o posibleng bali', ceb: 'Sugat o posible nga nabali' },
    questions: [
      { en: 'How did it happen, and what time?', fil: 'Paano nangyari, at anong oras?', ceb: 'Giunsa pagkahitabo, ug unsa nga oras?' },
      { en: 'Can you move the limb, and is the bone showing or the wound dirty?', fil: 'Nakakagalaw ba ang paa o kamay, at kita ba ang buto o marumi ang sugat?', ceb: 'Makalihok ba ang tiil o kamot, ug kita ba ang bukog o hugaw ang samad?' },
      { en: 'Any bleeding that does not slow when you press, or numbness below the injury?', fil: 'May dugong hindi bumabagal kapag pinipiga, o pamamanhid sa ibaba ng sugat?', ceb: 'Naa bay dugo nga dili mohinay kung pisliton, o pamamanhid ubos sa samad?' },
      { en: 'When was the last tetanus vaccine?', fil: 'Kailan ang huling tetanus vaccine?', ceb: 'Kanus-a ang kataposang tetanus vaccine?' }
    ],
    redFlags: [
      { en: 'Bleeding that does not slow, a bone showing, or a cold pale limb goes to the ER.', fil: 'Dugong hindi bumabagal, kitang buto, o malamig at maputlang paa o kamay: sa ER.', ceb: 'Dugo nga dili mohinay, kita ang bukog, o bugnaw ug luspad nga tiil o kamot: sa ER.' },
      { en: 'A fall with neck pain or confusion is not a routine X-ray booking.', fil: 'Pagkahulog na may sakit sa leeg o pagkalito: hindi ito routine na X-ray booking.', ceb: 'Nahulog nga naay sakit sa liog o libog: dili kini routine nga X-ray booking.' }
    ],
    checks: [
      { en: 'Press a clean cloth on bleeding. Do not remove a cloth that has soaked through. Add another on top.', fil: 'Idiing ang malinis na tela sa dugo. Huwag alisin ang telang basa na. Magdagdag ng panibago sa ibabaw.', ceb: 'Pisli og limpyo nga panapton ang dugo. Ayaw kuhaa ang nahumod na. Butangi og lain sa ibabaw.' },
      { en: 'Keep the limb still. Compare color and warmth with the other side.', fil: 'Huwag galawin ang paa o kamay. Ihambing ang kulay at init sa kabilang panig.', ceb: 'Ayaw paglihoka ang tiil o kamot. Itandi ang kolor ug kainit sa pikas.' }
    ],
    counsel: [
      { en: 'Do not massage, pull, or give a pain medicine until the clinician sees the limb.', fil: 'Huwag i-massage, hilahin, o bigyan ng pain medicine hanggang makita ng doktor.', ceb: 'Ayaw i-massage, bira, o hatagi og pain medicine hangtod makita sa doktor.' },
      { en: 'The RHU can book the limb X-ray if the limb is warm, moving, and bleeding has stopped.', fil: 'Puwedeng i-book ng RHU ang X-ray kung mainit, gumagalaw, at tumigil na ang dugo.', ceb: 'Puwede i-book sa RHU ang X-ray kung init, makalihok, ug mihunong na ang dugo.' }
    ]
  },
  {
    id: 'gi',
    label: { en: 'Diarrhea or vomiting', fil: 'Pagtatae o pagsusuka', ceb: 'Kalibanga o pagsuka' },
    questions: [
      { en: 'How many watery stools or vomiting episodes since yesterday?', fil: 'Ilang beses na ang matubig na dumi o pagsusuka mula kahapon?', ceb: 'Kapila na ang tubig nga tuo o pagsuka sukad kagahapon?' },
      { en: 'Any blood in the stool, very little urine, or no tears in a child?', fil: 'May dugo ba sa dumi, kaunti ang ihi, o walang luha ang bata?', ceb: 'Naa bay dugo sa tuo, gamay ra ang ihi, o walay luha ang bata?' },
      { en: 'Is anyone else at home sick, and where do you get drinking water?', fil: 'May iba pa bang may sakit sa bahay, at saan kayo kumukuha ng inuming tubig?', ceb: 'Naa pa bay lain nga nasakit sa balay, ug asa gikan ang ilimnong tubig?' },
      { en: 'Any severe belly pain, or black stool?', fil: 'May matinding sakit ng tiyan, o itim na dumi?', ceb: 'Naa bay grabe nga sakit sa tiyan, o itom nga tuo?' }
    ],
    redFlags: [
      { en: 'Blood in the stool, confusion, or a child who will not drink goes to the RHU or ER today.', fil: 'Dugo sa dumi, pagkalito, o batang ayaw uminom: RHU o ER ngayong araw.', ceb: 'Dugo sa tuo, libog, o bata nga dili moinom: RHU o ER karong adlawa.' },
      { en: 'Vomiting that never stops, with a hard painful belly, is not a home-care case.', fil: 'Pagsusukang hindi tumitigil, na may matigas at masakit na tiyan: hindi ito home care.', ceb: 'Pagsuka nga dili mohunong, uban ang gahi ug sakit nga tiyan: dili kini home care.' }
    ],
    checks: [
      { en: 'Pinch the skin of the belly, look at the eyes and tears, and count the stools today.', fil: 'Kurutin ang balat ng tiyan, tingnan ang mata at luha, at bilangin ang dumi ngayong araw.', ceb: 'Kupita ang panit sa tiyan, tan-awa ang mata ug luha, ug ihap ang tuo karong adlawa.' },
      { en: 'If the station has ORS packets, offer one prepared as the packet says. Record how much they drink.', fil: 'Kung may ORS packet, ihanda ayon sa nakasulat. Itala kung gaano karami ang nainom.', ceb: 'Kung naa ang ORS packet, andama sumala sa nasulat. Isulat pila ang nainom.' }
    ],
    counsel: [
      { en: 'Sip ORS often. Keep breastfeeding a baby. Avoid anti-diarrheal medicine unless the clinician orders it.', fil: 'Sipsip ng ORS nang madalas. Ipagpatuloy ang breastfeeding. Iwasan ang anti-diarrheal kung walang utos ng doktor.', ceb: 'Sipsip og ORS kanunay. Ipadayon ang breastfeeding. Ayaw og anti-diarrheal kung walay sugo sa doktor.' },
      { en: 'Tell the CHO if several houses on the street have the same illness. That is a supply and outbreak signal.', fil: 'Sabihin sa CHO kung maraming bahay sa kalye ang may parehong sakit. Senyales ito para sa supply at outbreak.', ceb: 'Ingna ang CHO kung daghang balay sa kalsada ang naay sama nga sakit. Senyales kini sa supply ug outbreak.' }
    ]
  },
  {
    id: 'fever',
    label: { en: 'Fever', fil: 'Lagnat', ceb: 'Hilanat' },
    questions: [
      { en: 'How many days has the fever lasted, and what is the highest you measured?', fil: 'Ilang araw na ang lagnat, at ano ang pinakamataas na nasukat?', ceb: 'Pila ka adlaw na ang hilanat, ug unsa ang pinakataas nga nasukod?' },
      { en: 'Any rash, stiff neck, trouble breathing, or bleeding from the gums?', fil: 'May pantal, paninigas ng leeg, hirap huminga, o pagdurugo ng gilagid?', ceb: 'Naa bay pantal, gahi nga liog, lisod pagginhawa, o dugo sa lagos?' },
      { en: 'Any cough, pain when passing urine, or a recent wound?', fil: 'May ubo, sakit kapag umiihi, o bagong sugat?', ceb: 'Naa bay ubo, sakit kung mo-ihi, o bag-ong samad?' },
      { en: 'Is anyone else at home febrile?', fil: 'May iba pa bang nilalagnat sa bahay?', ceb: 'Naa pa bay lain nga gihilantan sa balay?' }
    ],
    redFlags: [
      { en: 'A child under five with fever plus poor drinking, fast breathing, or a fit goes to the RHU today.', fil: 'Batang wala pang lima na may lagnat at ayaw uminom, mabilis huminga, o kombulsyon: RHU ngayong araw.', ceb: 'Bata ubos sa lima ka tuig nga hilanat ug dili moinom, paspas moginhawa, o kombulsyon: RHU karong adlawa.' },
      { en: 'Fever with a stiff neck, confusion, or bleeding spots goes to the ER.', fil: 'Lagnat na may paninigas ng leeg, pagkalito, o mga batik ng dugo: sa ER.', ceb: 'Hilanat uban ang gahi nga liog, libog, o mga lama sa dugo: sa ER.' }
    ],
    checks: [
      { en: 'Temperature now. Respiratory rate if the patient is a child.', fil: 'Temperatura ngayon. Respiratory rate kung bata.', ceb: 'Temperatura karon. Respiratory rate kung bata.' },
      { en: 'Do not give aspirin to a child. Fever medicine waits for the nurse or clinician.', fil: 'Huwag bigyan ng aspirin ang bata. Ang gamot sa lagnat ay sa nurse o doktor.', ceb: 'Ayaw hatagi og aspirin ang bata. Ang tambal sa hilanat maghulat sa nurse o doktor.' }
    ],
    counsel: [
      { en: 'Light clothing, fluids, and rest. Return today if the fever is with a red flag.', fil: 'Manipis na damit, maraming likido, at pahinga. Bumalik ngayong araw kung may red flag.', ceb: 'Nipis nga sinina, daghang likido, ug pahuway. Balik karong adlawa kung naa ang red flag.' },
      { en: 'Book the RHU if fever lasts beyond two days, or the same day for a young child.', fil: 'Magpa-book sa RHU kung lagpas dalawang araw ang lagnat, o sa araw ding ito kung maliit na bata.', ceb: 'Pa-book sa RHU kung molapas og duha ka adlaw ang hilanat, o sa mao rang adlawa kung gagmay nga bata.' }
    ]
  },
  {
    id: 'diabetes',
    label: { en: 'Diabetes follow-up', fil: 'Follow-up sa diabetes', ceb: 'Follow-up sa diabetes' },
    questions: [
      { en: 'Are you more thirsty or passing urine more often than usual?', fil: 'Mas nauuhaw ba kayo o mas madalas umihi kaysa dati?', ceb: 'Mas kauhaw ba, o mas kanunay mo-ihi kaysa sauna?' },
      { en: 'Any vomiting, belly pain, fast breathing, or confusion?', fil: 'May pagsusuka, sakit ng tiyan, mabilis na paghinga, o pagkalito?', ceb: 'Naa bay pagsuka, sakit sa tiyan, paspas nga ginhawa, o libog?' },
      { en: 'Did you take metformin or insulin today, and did you eat?', fil: 'Uminom ba kayo ng metformin o insulin ngayon, at kumain ba?', ceb: 'Nakainom ba og metformin o insulin karon, ug nakaon ba?' },
      { en: 'Any foot wound, numbness, or chest pain?', fil: 'May sugat sa paa, pamamanhid, o sakit sa dibdib?', ceb: 'Naa bay samad sa tiil, pamamanhid, o sakit sa dughan?' }
    ],
    redFlags: [
      { en: 'Vomiting, fast breathing, or confusion in a person with diabetes goes to the ER.', fil: 'Pagsusuka, mabilis na hininga, o pagkalito ng may diabetes: sa ER.', ceb: 'Pagsuka, paspas nga ginhawa, o libog sa tawo nga naay diabetes: sa ER.' },
      { en: 'A foot wound with fever is a same-day RHU visit, not a refill-only visit.', fil: 'Sugat sa paa na may lagnat: RHU sa araw ding ito, hindi refill lang.', ceb: 'Samad sa tiil nga naay hilanat: RHU sa mao rang adlawa, dili refill lang.' }
    ],
    checks: [
      { en: 'Blood pressure and a fingerstick sugar if the station glucometer is working. Record the number and the time.', fil: 'Blood pressure at fingerstick sugar kung gumagana ang glucometer. Itala ang numero at oras.', ceb: 'Blood pressure ug fingerstick sugar kung nagtrabaho ang glucometer. Isulat ang numero ug oras.' },
      { en: 'Look at both feet. Do not cut calluses at the BHS.', fil: 'Tingnan ang dalawang paa. Huwag maggupit ng kalyo sa BHS.', ceb: 'Tan-awa ang duha ka tiil. Ayaw pagputla ang kalyo sa BHS.' }
    ],
    counsel: [
      { en: 'Continue the prescribed metformin or insulin with food unless the clinician changes it.', fil: 'Ipagpatuloy ang niresetang metformin o insulin kasama ng pagkain, maliban kung babaguhin ng doktor.', ceb: 'Ipadayon ang giresetang metformin o insulin uban ang pagkaon, gawas kung usbon sa doktor.' },
      { en: 'Bring the Konsulta booklet and remaining tablets to the RHU so the pharmacist can match the refill.', fil: 'Dalhin ang Konsulta booklet at natitirang tableta sa RHU para itugma ng pharmacist ang refill.', ceb: 'Dala ang Konsulta booklet ug nahibiling tableta sa RHU aron itugma sa pharmacist ang refill.' }
    ]
  },
  {
    id: 'bp',
    label: { en: 'Blood pressure concern', fil: 'Alalahanin sa altapresyon', ceb: 'Kabalaan sa high blood' },
    questions: [
      { en: 'Do you have headache, chest pain, trouble breathing, or weakness on one side?', fil: 'May sakit ng ulo, sakit sa dibdib, hirap huminga, o panghihina sa isang panig?', ceb: 'Naa bay sakit sa ulo, sakit sa dughan, lisod pagginhawa, o kahuyang sa usa ka kilid?' },
      { en: 'Did you take today’s blood-pressure medicine?', fil: 'Nainom na ba ang gamot sa altapresyon ngayong araw?', ceb: 'Nainom na ba ang tambal sa high blood karong adlawa?' },
      { en: 'Any swelling, little urine, or a pounding headache in pregnancy?', fil: 'May pamamaga, kaunting ihi, o matinding sakit ng ulo kung buntis?', ceb: 'Naa bay hubag, gamay nga ihi, o grabe nga sakit sa ulo kung buntis?' },
      { en: 'What was the last reading you remember?', fil: 'Ano ang huling numerong natatandaan ninyo?', ceb: 'Unsa ang kataposang numero nga mahinumdoman?' }
    ],
    redFlags: [
      { en: 'Chest pain, breathlessness, one-sided weakness, or pregnancy with a severe headache is not a refill visit.', fil: 'Sakit sa dibdib, hirap huminga, panghihina ng isang panig, o buntis na may matinding sakit ng ulo: hindi ito refill.', ceb: 'Sakit sa dughan, lisod pagginhawa, kahuyang sa usa ka kilid, o buntis nga grabe ang sakit sa ulo: dili kini refill.' },
      { en: 'Do not double the dose because one dose was missed.', fil: 'Huwag doblehin ang dosis dahil may na-miss.', ceb: 'Ayaw dobliha ang dosis kay naay na-miss.' }
    ],
    checks: [
      { en: 'Rest five minutes, then blood pressure in the seated position. Repeat once if the first reading is very high.', fil: 'Pahinga ng limang minuto, tapos blood pressure nang nakaupo. Ulitin nang isang beses kung napakataas.', ceb: 'Pahuway og lima ka minuto, unya blood pressure nga naglingkod. Balika kausa kung taas kaayo.' },
      { en: 'Write both numbers, the medicine name, and the last dose on the consult note.', fil: 'Isulat ang dalawang numero, pangalan ng gamot, at huling ininom sa consult note.', ceb: 'Isulat ang duha ka numero, ngalan sa tambal, ug kataposang dosis sa consult note.' }
    ],
    counsel: [
      { en: 'Take the usual dose if it was missed and there is no red flag. Do not add a neighbor’s medicine.', fil: 'Inumin ang karaniwang dosis kung na-miss at walang red flag. Huwag humiram ng gamot ng kapitbahay.', ceb: 'Inoma ang kasagaran nga dosis kung na-miss ug walay red flag. Ayaw manghulam og tambal sa silingan.' },
      { en: 'Book the RHU for a refill before the tablets run out so the pharmacy can dispense by expiry.', fil: 'Magpa-book sa RHU para sa refill bago maubos ang tableta, para maka-dispense ang botika ayon sa expiry.', ceb: 'Pa-book sa RHU para sa refill una mahurot ang tableta, aron maka-dispense ang botika sumala sa expiry.' }
    ]
  },
  {
    id: 'uti',
    label: { en: 'Pain when passing urine', fil: 'Sakit kapag umiihi', ceb: 'Sakit kung mo-ihi' },
    questions: [
      { en: 'Burning, frequency, or pain in the side or back?', fil: 'May hapdi, madalas na ihi, o sakit sa tagiliran o likod?', ceb: 'Naa bay hapdi, kanunay nga ihi, o sakit sa kilid o likod?' },
      { en: 'Any fever, vomiting, or blood in the urine?', fil: 'May lagnat, pagsusuka, o dugo sa ihi?', ceb: 'Naa bay hilanat, pagsuka, o dugo sa ihi?' },
      { en: 'Could you be pregnant?', fil: 'Puwede ba kayong buntis?', ceb: 'Puwede ba nga buntis ka?' },
      { en: 'Any allergy to antibiotics, especially penicillin?', fil: 'May allergy ba sa antibiotic, lalo na sa penicillin?', ceb: 'Naa bay allergy sa antibiotic, labi na sa penicillin?' }
    ],
    redFlags: [
      { en: 'Fever, vomiting, or side pain with urinary symptoms is a same-day RHU visit.', fil: 'Lagnat, pagsusuka, o sakit sa tagiliran kasama ng ihi: RHU sa araw ding ito.', ceb: 'Hilanat, pagsuka, o sakit sa kilid uban ang ihi: RHU sa mao rang adlawa.' },
      { en: 'Do not start an antibiotic at the BHS. Pregnancy and allergies change the choice.', fil: 'Huwag magsimula ng antibiotic sa BHS. Binabago ng pagbubuntis at allergy ang pipiliin.', ceb: 'Ayaw pagsugod og antibiotic sa BHS. Ang pagmabdos ug allergy moilis sa pilion.' }
    ],
    checks: [
      { en: 'Temperature and blood pressure. Ask the patient to bring a midstream sample if the RHU can test it today.', fil: 'Temperatura at blood pressure. Magdala ng midstream sample kung kaya ng RHU ngayon.', ceb: 'Temperatura ug blood pressure. Pagdalag midstream sample kung kaya sa RHU karon.' },
      { en: 'Record penicillin allergy on the chart before the consult.', fil: 'Itala ang allergy sa penicillin sa chart bago ang consult.', ceb: 'Isulat ang allergy sa penicillin sa chart una ang consult.' }
    ],
    counsel: [
      { en: 'Drink water through the day. Pass urine when you feel the urge.', fil: 'Uminom ng tubig sa maghapon. Umiihi kapag may urge.', ceb: 'Inom og tubig sa tibuok adlaw. Pag-ihi kung naa ang urge.' },
      { en: 'Return today if fever or back pain starts.', fil: 'Bumalik ngayong araw kung magsimula ang lagnat o sakit sa likod.', ceb: 'Balik karong adlawa kung magsugod ang hilanat o sakit sa likod.' }
    ]
  },
  {
    id: 'mind',
    label: { en: 'Low mood or worry', fil: 'Mababang loob o pag-aalala', ceb: 'Kaguol o kabalaan' },
    questions: [
      { en: 'How is your sleep, and who is with you at home tonight?', fil: 'Kumusta ang tulog, at sino ang kasama ninyo sa bahay mamayang gabi?', ceb: 'Kumusta ang tulog, ug kinsa ang kauban nimo sa balay karong gabii?' },
      { en: 'Have you stopped eating, or stopped medicines for another illness?', fil: 'Tumigil ba kayo sa pagkain, o sa gamot para sa ibang sakit?', ceb: 'Mihunong ba ka sa pagkaon, o sa tambal sa laing sakit?' },
      { en: 'Is there someone you want us to call?', fil: 'May gusto ba kayong tawagan namin?', ceb: 'Naa bay gusto nimo nga tawgan namo?' }
    ],
    redFlags: [
      { en: 'If the person may harm themselves, stay with them and call the RHU or ER. Do not leave them alone.', fil: 'Kung maaaring saktan ang sarili, samahan sila at tawagan ang RHU o ER. Huwag iwan mag-isa.', ceb: 'Kung mahimong pasakitan ang kaugalingon, ubani sila ug tawagi ang RHU o ER. Ayaw ibilin nga mag-inusara.' },
      { en: 'This guide does not decide a psychiatric diagnosis.', fil: 'Hindi nagdedesisyon ang gabay na ito ng psychiatric diagnosis.', ceb: 'Kini nga giya dili magdesisyon og psychiatric diagnosis.' }
    ],
    checks: [
      { en: 'Ask the safety question in the patient’s language, then tell a second staff member.', fil: 'Itanong ang kaligtasan sa wika ng pasyente, tapos sabihin sa pangalawang staff.', ceb: 'Pangutan-a ang kaluwasan sa pinulongan sa pasyente, unya ingna ang ikaduhang staff.' },
      { en: 'Offer water and a quiet corner of the station. Skip the public queue board for this visit.', fil: 'Mag-alok ng tubig at tahimik na sulok. Huwag ilagay sa public queue board ang visit na ito.', ceb: 'Tanyag og tubig ug hilom nga suok. Ayaw ibutang sa public queue board kining bisita.' }
    ],
    counsel: [
      { en: 'You will not be left alone while we call the clinician. Family may sit with you if you want that.', fil: 'Hindi kayo iiwan habang tinatawagan ang doktor. Puwedeng maupo ang pamilya kung gusto ninyo.', ceb: 'Dili ka biyaan samtang nagtawag sa doktor. Puwede molingkod ang pamilya kung gusto nimo.' },
      { en: 'The RHU books the mental-health consult. Medicines wait for that clinician.', fil: 'Ang RHU ang magbu-book ng mental-health consult. Maghihintay ang gamot sa doktor na iyon.', ceb: 'Ang RHU maoy mag-book sa mental-health consult. Maghulat ang tambal nianang doktor.' }
    ]
  },
  {
    id: 'skin',
    label: { en: 'Rash or itch', fil: 'Pantal o kati', ceb: 'Pantal o kati' },
    questions: [
      { en: 'When did the rash start, and is it spreading?', fil: 'Kailan nagsimula ang pantal, at kumakalat ba?', ceb: 'Kanus-a nagsugod ang pantal, ug mikaylap ba?' },
      { en: 'Any new medicine, food, swelling of the lips, or trouble breathing?', fil: 'May bagong gamot, pagkain, pamamaga ng labi, o hirap huminga?', ceb: 'Naa bay bag-ong tambal, pagkaon, hubag sa ngabil, o lisod pagginhawa?' },
      { en: 'Any fever, eye pain, or blisters in the mouth?', fil: 'May lagnat, sakit ng mata, o paltos sa bibig?', ceb: 'Naa bay hilanat, sakit sa mata, o paltos sa baba?' }
    ],
    redFlags: [
      { en: 'Rash with lip swelling or trouble breathing goes to the ER.', fil: 'Pantal na may pamamaga ng labi o hirap huminga: sa ER.', ceb: 'Pantal uban ang hubag sa ngabil o lisod pagginhawa: sa ER.' },
      { en: 'A painful rash with fever in a child is a same-day RHU visit.', fil: 'Masakit na pantal na may lagnat sa bata: RHU sa araw ding ito.', ceb: 'Sakit nga pantal nga naay hilanat sa bata: RHU sa mao rang adlawa.' }
    ],
    checks: [
      { en: 'Temperature. Point to where the rash started. Do not apply steroid cream at the BHS.', fil: 'Temperatura. Ituro kung saan nagsimula ang pantal. Huwag maglagay ng steroid cream sa BHS.', ceb: 'Temperatura. Itudlo asa nagsugod ang pantal. Ayaw pagbutang og steroid cream sa BHS.' }
    ],
    counsel: [
      { en: 'Stop a newly started medicine only if the clinician or pharmacist says so. Keep the pack to show them.', fil: 'Itigil ang bagong gamot kung sabihin ng doktor o pharmacist. Itago ang pack para ipakita.', ceb: 'Hunonga ang bag-ong tambal kung moingon ang doktor o pharmacist. Tipigi ang pack aron ipakita.' },
      { en: 'Cool water on the skin is enough while waiting. Book dermatology or the GP if it is spreading.', fil: 'Sapat ang malamig na tubig habang naghihintay. I-book ang dermatology o GP kung kumakalat.', ceb: 'Igo na ang bugnaw nga tubig samtang naghulat. I-book ang dermatology o GP kung mikaylap.' }
    ]
  },
  {
    id: 'ent',
    label: { en: 'Throat or ear pain', fil: 'Sakit ng lalamunan o tainga', ceb: 'Sakit sa tutunlan o dalunggan' },
    questions: [
      { en: 'Throat, ear, or both, and for how many days?', fil: 'Lalamunan, tainga, o pareho, at ilang araw na?', ceb: 'Tutunlan, dalunggan, o duha, ug pila na ka adlaw?' },
      { en: 'Any drooling, muffled voice, swelling of the neck, or fever?', fil: 'May paglaway, baradong boses, pamamaga ng leeg, o lagnat?', ceb: 'Naa bay paglaway, nabara nga tingog, hubag sa liog, o hilanat?' },
      { en: 'Can the person drink water?', fil: 'Nakakainom ba ng tubig?', ceb: 'Makainom ba og tubig?' }
    ],
    redFlags: [
      { en: 'Drooling, a muffled voice, or inability to drink goes to the ER.', fil: 'Paglaway, baradong boses, o hindi makainom: sa ER.', ceb: 'Paglaway, nabara nga tingog, o dili makainom: sa ER.' },
      { en: 'Ear pain with fever and swelling behind the ear is a same-day RHU visit.', fil: 'Sakit ng tainga na may lagnat at pamamaga sa likod ng tainga: RHU ngayong araw.', ceb: 'Sakit sa dalunggan nga naay hilanat ug hubag sa luyo sa dalunggan: RHU karong adlawa.' }
    ],
    checks: [
      { en: 'Temperature. Look at the neck with a light. Do not poke the ear if there is discharge.', fil: 'Temperatura. Silipin ang leeg na may ilaw. Huwag sundutin ang tainga kung may discharge.', ceb: 'Temperatura. Tan-awa ang liog uban ang suga. Ayaw tusloka ang dalunggan kung naa ang discharge.' }
    ],
    counsel: [
      { en: 'Sip water. Fever medicine waits for the nurse. Antibiotics wait for the clinician.', fil: 'Sipsip ng tubig. Ang gamot sa lagnat ay sa nurse. Ang antibiotic ay sa doktor.', ceb: 'Sipsip og tubig. Ang tambal sa hilanat anaa sa nurse. Ang antibiotic anaa sa doktor.' }
    ]
  },
  {
    id: 'headache',
    label: { en: 'Headache', fil: 'Sakit ng ulo', ceb: 'Sakit sa ulo' },
    questions: [
      { en: 'Is this the worst headache you have had, and did it start suddenly?', fil: 'Ito ba ang pinakamatinding sakit ng ulo, at bigla ba itong nagsimula?', ceb: 'Kini ba ang pinakagrabe nga sakit sa ulo, ug kalit ba nagsugod?' },
      { en: 'Any weakness, slurred speech, fever, neck stiffness, or a recent head injury?', fil: 'May panghihina, malabong salita, lagnat, paninigas ng leeg, o bagong tama sa ulo?', ceb: 'Naa bay kahuyang, malumaw nga sulti, hilanat, gahi nga liog, o bag-ong napangdol sa ulo?' },
      { en: 'Are you pregnant, or did you miss a blood-pressure dose?', fil: 'Buntis ba kayo, o may na-miss na dosis ng altapresyon?', ceb: 'Buntis ba, o naa bay na-miss nga dosis sa high blood?' }
    ],
    redFlags: [
      { en: 'A sudden worst-ever headache, or headache with weakness or confusion, goes to the ER.', fil: 'Biglang pinakamatinding sakit ng ulo, o sakit na may panghihina o pagkalito: sa ER.', ceb: 'Kalit nga pinakagrabe nga sakit sa ulo, o sakit uban ang kahuyang o libog: sa ER.' },
      { en: 'Headache in pregnancy with swelling or blurred vision is a same-day OB visit.', fil: 'Sakit ng ulo sa pagbubuntis na may pamamaga o malabong paningin: OB sa araw ding ito.', ceb: 'Sakit sa ulo sa pagmabdos nga naay hubag o hanap nga panan-aw: OB sa mao rang adlawa.' }
    ],
    checks: [
      { en: 'Blood pressure and temperature. Ask them to smile and lift both arms if the pain is sudden.', fil: 'Blood pressure at temperatura. Pakinyabit at paangat ang braso kung biglaan ang sakit.', ceb: 'Blood pressure ug temperatura. Pahiyom ug ipataas ang bukton kung kalit ang sakit.' }
    ],
    counsel: [
      { en: 'Rest in a dim corner. Do not take a neighbor’s pain tablet. The clinician chooses the medicine.', fil: 'Magpahinga sa madilim na sulok. Huwag uminom ng pain tablet ng kapitbahay. Ang doktor ang pipili ng gamot.', ceb: 'Pahuway sa ngitngit nga suok. Ayaw inom og pain tablet sa silingan. Ang doktor maoy mopili sa tambal.' }
    ]
  },
  {
    id: 'joint',
    label: { en: 'Joint pain', fil: 'Sakit ng kasu-kasuan', ceb: 'Sakit sa lutahan' },
    questions: [
      { en: 'Which joint, and can you bear weight or use the arm?', fil: 'Aling kasu-kasuan, at nakakatayo ba o nagagamit ang braso?', ceb: 'Asa nga lutahan, ug makabarog ba o magamit ang bukton?' },
      { en: 'Is the joint hot, swollen, or following a fever?', fil: 'Mainit ba, namamaga, o kasunod ng lagnat?', ceb: 'Init ba, hubag, o sunod sa hilanat?' },
      { en: 'Any injury today, or a medicine allergy?', fil: 'May injury ngayong araw, o allergy sa gamot?', ceb: 'Naa bay injury karong adlawa, o allergy sa tambal?' }
    ],
    redFlags: [
      { en: 'A hot swollen joint with fever is a same-day RHU visit.', fil: 'Mainit at namamagang kasu-kasuan na may lagnat: RHU ngayong araw.', ceb: 'Init ug hubag nga lutahan nga naay hilanat: RHU karong adlawa.' },
      { en: 'Inability to bear weight after a fall follows the injury guide, not a pain-tablet refill.', fil: 'Hindi makatayo pagkatapos mahulog: sundin ang injury guide, hindi refill ng pain tablet.', ceb: 'Dili makabarog human mahulog: sundon ang injury guide, dili refill sa pain tablet.' }
    ],
    checks: [
      { en: 'Compare swelling and warmth with the other side. Temperature if the joint is hot.', fil: 'Ihambing ang pamamaga at init sa kabila. Temperatura kung mainit ang kasu-kasuan.', ceb: 'Itandi ang hubag ug kainit sa pikas. Temperatura kung init ang lutahan.' }
    ],
    counsel: [
      { en: 'Rest the joint. Ice in a cloth for short periods if the skin is intact. No massage.', fil: 'Ipahinga ang kasu-kasuan. Yelo na may tela sa maikling sandali kung buo ang balat. Walang massage.', ceb: 'Pahuway-a ang lutahan. Yelo nga naay panapton sa mubo nga panahon kung tibuok ang panit. Walay massage.' }
    ]
  },
  {
    id: 'general',
    label: { en: 'General consult', fil: 'Pangkalahatang konsultasyon', ceb: 'Kinatibuk-ang konsultasyon' },
    questions: [
      { en: 'What feels wrong, and when did it start?', fil: 'Ano ang hindi maganda ang pakiramdam, at kailan nagsimula?', ceb: 'Unsa ang dili maayo nga pamati, ug kanus-a nagsugod?' },
      { en: 'What makes it worse, and what have you already tried?', fil: 'Ano ang nagpapalala, at ano na ang nasubukan ninyo?', ceb: 'Unsa ang nagapagrabe, ug unsa na ang nasulayan?' },
      { en: 'Any fever, chest pain, trouble breathing, bleeding, or pregnancy?', fil: 'May lagnat, sakit sa dibdib, hirap huminga, pagdurugo, o pagbubuntis?', ceb: 'Naa bay hilanat, sakit sa dughan, lisod pagginhawa, dugo, o pagmabdos?' },
      { en: 'Is anyone else at home ill, and which medicines are you taking?', fil: 'May iba pa bang may sakit sa bahay, at anong gamot ang iniinom?', ceb: 'Naa pa bay lain nga nasakit sa balay, ug unsa nga tambal imong giinom?' }
    ],
    redFlags: [
      { en: 'Chest pain, collapse, heavy bleeding, trouble breathing, or a seizure stops this general consult and goes to the ER path.', fil: 'Sakit sa dibdib, pagkahimatay, malakas na dugo, hirap huminga, o seizure: tumigil ang general consult at dumaan sa ER.', ceb: 'Sakit sa dughan, hinimatay, kusog nga dugo, lisod pagginhawa, o seizure: hunong ang general consult ug agi sa ER.' }
    ],
    checks: [
      { en: 'Temperature, pulse, and blood pressure. Confirm the home BHS and PhilHealth number.', fil: 'Temperatura, pulso, at blood pressure. Kumpirmahin ang home BHS at PhilHealth number.', ceb: 'Temperatura, pulso, ug blood pressure. Kumpirmaha ang home BHS ug PhilHealth number.' }
    ],
    counsel: [
      { en: 'We will book the nearest open RHU or BHS window. Bring current medicines to the visit.', fil: 'Ibu-book namin ang pinakamalapit na bukas na window sa RHU o BHS. Dalhin ang kasalukuyang gamot.', ceb: 'I-book namo ang pinakaduol nga bukas nga window sa RHU o BHS. Dala ang kasamtangang tambal.' }
    ]
  }
]

const BY_ID = Object.fromEntries(TOPICS.map(topic => [topic.id, topic])) as Record<string, Topic>

function pickTopic(hits: SymptomHit[], complaint: string, esi: EsiLevel, bypass: boolean) {
  const hay = complaint.toLowerCase()
  const systems = new Set(hits.map(hit => hit.system))
  const codes = new Set(hits.map(hit => hit.icd10))
  if (bypass && (systems.has('Resuscitation') || /unresponsive|walay tubag|hindi tumutugon|no pulse|not breathing|walang pulso/.test(hay))) {
    return BY_ID.resus
  }
  if (codes.has('I64') || /stroke|paralysis|face droop|slurred|baluktot ang mukha/.test(hay)) return BY_ID.stroke
  if (codes.has('R07.9') || /chest pain|sakit sa dughan|sakit sa dibdib|masakit ang dibdib|masikip ang dibdib/.test(hay)) return BY_ID.chest
  if (codes.has('R06.0') || /lisod pagginhawa|shortness of breath|hirap huminga|hinihingal|cannot breathe/.test(hay)) return BY_ID.breath
  if (systems.has('Obstetric') || /buntis|pregnant|pagbubuntis|pagmabdos/.test(hay)) return BY_ID.ob
  if (codes.has('T14.2') || codes.has('R58') || systems.has('Trauma')) return BY_ID.injury
  if (systems.has('Gastrointestinal')) return BY_ID.gi
  if (codes.has('R50.9') || /fever|hilanat|lagnat/.test(hay)) return BY_ID.fever
  if (systems.has('Endocrine')) return BY_ID.diabetes
  if (codes.has('I10')) return BY_ID.bp
  if (systems.has('Genitourinary')) return BY_ID.uti
  if (systems.has('Mental health')) return BY_ID.mind
  if (systems.has('Dermatologic')) return BY_ID.skin
  if (systems.has('ENT')) return BY_ID.ent
  if (codes.has('R51')) return BY_ID.headache
  if (codes.has('M25.5')) return BY_ID.joint
  if (bypass || esi <= 2) return BY_ID.resus
  return BY_ID.general
}

function dispositionFor(topicId: string, esi: EsiLevel, bypass: boolean, complaint: string): Disposition {
  const hay = complaint.toLowerCase()
  const crisis = /suicid|kill myself|gustong magpakamatay|pasakitan ang kaugalingon|saktan ang sarili/.test(hay)
  if (crisis || bypass || esi <= 2 || topicId === 'resus' || topicId === 'stroke') return 'er'
  if (topicId === 'ob' && /dugo|bleed|pagdurugo/.test(hay)) return 'er'
  if (esi === 3 || topicId === 'chest' || topicId === 'breath' || topicId === 'ob' || topicId === 'injury') return 'rhu'
  return 'bhs'
}

const DISPOSITION_LINE: Record<Disposition, Phrase> = {
  er: {
    en: 'Send this patient to the City Infirmary ER now. Do not place them on the 15-minute outpatient board.',
    fil: 'Ipadala ang pasyente sa City Infirmary ER ngayon. Huwag ilagay sa 15-minute outpatient board.',
    ceb: 'Ipadala ang pasyente sa City Infirmary ER karon. Ayaw ibutang sa 15-minute outpatient board.'
  },
  rhu: {
    en: 'Book a same-day RHU window. The barangay station can start the questions, and the clinician completes the visit.',
    fil: 'Mag-book ng RHU window sa araw ding ito. Puwedeng simulan ng BHS ang mga tanong, at tatapusin ng doktor ang visit.',
    ceb: 'Pag-book og RHU window sa mao rang adlawa. Puwede sugdan sa BHS ang mga pangutana, ug humanon sa doktor ang bisita.'
  },
  bhs: {
    en: 'Finish this consult at the home BHS and book the RHU if a red flag appears or the problem lasts.',
    fil: 'Tapusin ang consult sa home BHS at mag-book sa RHU kung may red flag o kung tumatagal ang problema.',
    ceb: 'Human-a ang consult sa home BHS ug pag-book sa RHU kung naa ang red flag o kung magdugay ang problema.'
  }
}

export function buildConsultationGuide(input: {
  complaint: string
  age: number
  preference: LangChoice
  hits: SymptomHit[]
  esi: EsiLevel
  bypass: boolean
}): ConsultationGuide {
  const detected = detectLanguage(input.complaint)
  const language = input.preference === 'auto' ? detected.language : input.preference
  const topic = pickTopic(input.hits, input.complaint, input.esi, input.bypass)
  const disposition = dispositionFor(topic.id, input.esi, input.bypass, input.complaint)
  const questions = [...topic.questions]
  const aboutChild = input.age < 12 || /\b(anak|bata|child|baby|sanggol)\b/.test(input.complaint.toLowerCase())
  if (aboutChild) questions.push(CHILD_QUESTION)
  if (topic.id === 'mind' || /suicid|kill myself|gustong magpakamatay/.test(input.complaint.toLowerCase())) {
    questions.unshift(SAFETY_QUESTION)
  }
  const counsel = disposition === 'er'
    ? ER_COUNSEL
    : [...topic.counsel, RETURN_IF]

  return {
    language,
    languageName: LANG_NAME[language],
    confidence: input.preference === 'auto' ? detected.confidence : 'high',
    scores: detected.scores,
    topicId: topic.id,
    topicLabel: topic.label,
    esi: input.esi,
    disposition,
    opening: SHARED_OPENING,
    questions,
    redFlags: topic.redFlags,
    checks: topic.checks,
    counsel,
    dispositionLine: DISPOSITION_LINE[disposition],
    staffNote: `Read the ${LANG_NAME[language]} script aloud. Tick each question you asked. A clinician confirms ESI ${input.esi} and any medicine before the patient leaves the station.`
  }
}
