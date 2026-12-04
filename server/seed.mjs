// Starter content for Global Dermatology Exchange (GDEx).
// Members are illustrative. Cases are short summaries
// adapted from the public Gorgas Course case blog (UAB / UPCH) and link to the source.

const now = Date.now();
const daysAgo = (d) => new Date(now - d * 86400000).toISOString();

export const ROLES = [
  'Medical student',
  'Dermatology resident',
  'Pathology resident',
  'Dermatopathology fellow',
  'Dermatopathology attending',
  'Dermatologist',
  'Pathologist',
  'Clinician',
  'Editor',
];

export const users = [
  { id: 'kem-clinician', name: 'Anika Rao', roles: ['Clinician', 'Dermatologist'], institution: 'KEM Hospital, Mumbai', region: 'India' },
  { id: 'nu-fellow', name: 'Jordan Lee', roles: ['Dermatopathology fellow'], institution: 'Northwestern University', region: 'United States' },
  { id: 'nu-attending', name: 'Maria Okafor', roles: ['Dermatopathology attending', 'Editor'], institution: 'Northwestern University', region: 'United States' },
  { id: 'rdtc-resident', name: 'Baraka Mushi', roles: ['Dermatology resident'], institution: 'Regional Dermatology Training Centre, Moshi', region: 'Tanzania' },
  { id: 'nu-student', name: 'Sam Patel', roles: ['Medical student'], institution: 'Northwestern University', region: 'United States' },
  { id: 'lima-clinician', name: 'Lucía Paredes', roles: ['Clinician'], institution: 'Cayetano Heredia Hospital, Lima', region: 'Peru' },
  { id: 'taipei-clinician', name: 'Wei-Lin Chen', roles: ['Dermatologist'], institution: 'National Taiwan University Hospital, Taipei', region: 'Taiwan' },
  { id: 'mgh-resident', name: 'Alex Romero', roles: ['Dermatology resident'], institution: 'Massachusetts General Hospital, Boston', region: 'United States' },
].map((u) => ({ ...u, createdAt: daysAgo(90) }));

export const rewards = [
  { id: 'case-set', title: 'Advanced case set', description: 'A curated set of challenging cases with attending commentary.', cost: 20 },
  { id: 'mentorship', title: 'One-on-one mentorship', description: 'A 45-minute session with a dermatopathology attending.', cost: 100 },
  { id: 'dermatoscope', title: 'Dermatoscope', description: 'A handheld polarized dermatoscope for clinical practice.', cost: 250 },
];

const userById = (id) => users.find((u) => u.id === id);


const base = (submitterId) => {
  const u = userById(submitterId);
  return {
    submitterId,
    site: u.institution,
    region: u.region,
    ageRange: '18–39',
    sex: 'Male',
    fitzpatrick: 'Not stated',
    distribution: [],
    clinicalImages: [],
    histoImages: [],
    captions: {},
    imageCredit: '',
    dermoscopy: false,
    wsiLink: '',
    stains: 'H&E',
    program: '',
    source: null,
    verified: null,
    reviews: [],
  };
};

const gorgas = (n) => ({
  program: 'Gorgas Course 2026',
  source: { label: `Gorgas Case 2026-${n}`, url: n <= 4 ? 'https://www.uab.edu/medicine/gorgas/cases-blog/2026' : `https://www.uab.edu/medicine/gorgas/cases-blog/2026/2026-case${n}` },
});

// Gorgas Course 2026 images, cropped from the blog's lettered panels (served from server/samples).
// Images © Universidad Peruana Cayetano Heredia: pilot use within the team only.
// Panels that give the diagnosis away (e.g. the spider in 2026-1) are left out.
function gImages(n, clinical, histo) {
  const url = (name) => `/samples/gorgas-2026-${n}-${name}.jpg`;
  const captions = {};
  for (const [name, caption] of [...clinical, ...histo]) captions[url(name)] = caption;
  return {
    clinicalImages: clinical.map(([name]) => url(name)),
    histoImages: histo.map(([name]) => url(name)),
    captions,
    imageCredit: `Images © 2026 Universidad Peruana Cayetano Heredia, Gorgas Case 2026-${n}`,
  };
}

const G_IMAGES = {
  1: gImages(1, [['a-thigh', 'A · Violaceous plaque, thigh'], ['b-bullae', 'B · Bullae']], []),
  2: gImages(2,
    [['a-oral', 'A · Palate and tongue'], ['b-nose', 'B · Nasal destruction'], ['c-elbow', 'C · Atrophic elbow scar'],
     ['d-neck-xray', 'D · Lateral neck X-ray'], ['e-ct', 'E · CT neck'], ['f-endoscopy', 'F · Laryngoscopy']],
    [['g-biopsy', 'G · Nasal mucosal biopsy']]),
  3: gImages(3,
    [['a-oral', 'A · Oral cavity'], ['b-skin', 'B · Facial papules'], ['c-cxr', 'C · Chest X-ray'],
     ['d-mri-axial', 'D · MRI abdomen, axial'], ['e-mri-coronal', 'E · MRI abdomen, coronal']],
    [['g-he', 'G · H&E'], ['h-he', 'H · H&E, high power'], ['f-koh', 'F · KOH mount']]),
  6: gImages(6,
    [['a-back', 'A · Papules and nodules, back'], ['b-arm', 'B · Arm'], ['c-chest', 'C · Chest and abdomen'],
     ['d-legs', 'D · Legs'], ['e-neck', 'E · Thickened great auricular nerve'], ['f-cornea', 'F · Corneal sensation test']],
    [['g-fite', 'G · Fite-Faraco stain']]),
  7: gImages(7,
    [['a-finger', 'A · Primary lesion, finger'], ['b-arm', 'B · Nodules along the arm'], ['c-forearm', 'C · Lymphatic spread, forearm']],
    [['d-culture', 'D · Sabouraud culture'], ['e-micro', 'E · Culture microscopy'], ['f-micro', 'F · Culture microscopy, high power']]),
  8: gImages(8,
    [['a-arms', 'A · Scaly plaques, arms'], ['b-leg', 'B · Leg'], ['c-palms', 'C · Palms'], ['d-soles', 'D · Soles'], ['e-scalp', 'E · Scalp and alopecia']],
    [['f-biopsy', 'F · Skin biopsy, epidermis'], ['g-biopsy', 'G · Skin biopsy, dermal infiltrate']]),
};

export const cases = [
  // ---------- Gorgas Course 2026 (practice cases, answers hidden until you submit) ----------
  {
    ...base('nu-attending'), ...gorgas(1),
    id: 'g1',
    ...G_IMAGES[1],
    site: 'Cayetano Heredia Hospital, Lima', region: 'Peru',
    title: 'Violaceous bullous plaque on the thigh with dark urine, 55M',
    ageRange: '40–64',
    category: 'Envenomation / bites',
    status: 'teaching',
    distribution: ['Lower limbs'],
    history: 'Sudden severe thigh pain on waking, followed within a day by burning, warmth and an 8 cm violaceous plaque with bullae. Developed jaundice and dark urine. Works as a miner and lives in a rustic home where spiders are common. Labs show hemolysis and acute kidney injury.',
    stains: '',
    differential: '',
    question: 'What is the diagnosis, and which complications need monitoring?',
    colors: { clin: '#b49aa6', he: '#a7a3cf' },
    createdAt: daysAgo(70),
    verified: { diagnosis: 'Viscerocutaneous loxoscelism', teachingPoint: 'A painful livedoid or violaceous bullous plaque with hemolysis and kidney injury suggests systemic loxoscelism from a Loxosceles bite.', by: 'nu-attending', at: daysAgo(70) },
  },
  {
    ...base('nu-attending'), ...gorgas(2),
    id: 'g2',
    ...G_IMAGES[2],
    site: 'Cayetano Heredia Hospital, Lima', region: 'Peru',
    title: 'Destructive nasal lesion with an old elbow scar, 60M',
    ageRange: '40–64',
    category: 'Tropical / NTD',
    status: 'teaching',
    distribution: ['Face', 'Mucosa', 'Upper limbs'],
    history: 'Six years of a slowly enlarging nasal lesion that became crusted and ulcerated, with septal perforation, a palatal granulomatous lesion, hoarseness and dysphagia. Decades earlier he farmed in the Peruvian high jungle and had a self-healing elbow ulcer that left an atrophic scar.',
    stains: 'H&E',
    differential: '',
    question: 'What explains the nasal and palatal destruction, and what does the biopsy show?',
    colors: { clin: '#bfa597', he: '#b4a0d3' },
    createdAt: daysAgo(63),
    verified: { diagnosis: 'Mucosal leishmaniasis', teachingPoint: 'Most mucosal leishmaniasis follows earlier cutaneous disease: ask about jungle travel and look for an old atrophic scar. Biopsy can show amastigotes within a mixed infiltrate.', by: 'nu-attending', at: daysAgo(63) },
  },
  {
    ...base('nu-attending'), ...gorgas(3),
    id: 'g3',
    ...G_IMAGES[3],
    site: 'Cayetano Heredia Hospital, Lima', region: 'Peru',
    title: 'Crusted papules, jaundice and lymphadenopathy after steroids, 54M',
    ageRange: '40–64',
    category: 'Infectious',
    status: 'teaching',
    distribution: ['Face', 'Mucosa', 'Upper limbs', 'Lower limbs'],
    history: 'Three months of fever, weight loss and obstructive jaundice. After a week of empirical prednisone he developed generalized lymphadenopathy and papular, crusted skin lesions. Farm worker from the Peruvian high jungle with soil and cave exposure.',
    stains: 'H&E, GMS, KOH',
    differential: '',
    question: 'Which organism fits the skin, nodal and biliary findings?',
    colors: { clin: '#c7ab9b', he: '#a89dd0' },
    createdAt: daysAgo(56),
    verified: { diagnosis: 'Paracoccidioidomycosis (subacute form)', teachingPoint: 'Large yeasts with multiple narrow-based buds (“pilot’s wheel”) point to Paracoccidioides; corticosteroids can unmask disseminated disease.', by: 'nu-attending', at: daysAgo(56) },
  },
  {
    ...base('nu-attending'), ...gorgas(6),
    id: 'g6',
    ...G_IMAGES[6],
    site: 'Cayetano Heredia Hospital, Lima', region: 'Peru',
    title: 'Generalized papules and nodules with numb hands and feet, 54M',
    ageRange: '40–64',
    category: 'Infectious',
    status: 'teaching',
    distribution: ['Face', 'Trunk', 'Upper limbs', 'Lower limbs'],
    history: 'Six months of itchy papules spreading from the abdomen and arms to the whole body, then nosebleeds and numbness of the hands and feet with painless injuries. Exam shows dispersed papules and nodules, thickened nerves, a perforated septum and corneal anesthesia. Born in the Peruvian low jungle.',
    stains: 'H&E, Fite-Faraco',
    differential: '',
    question: 'What does the punch biopsy show, and what is the diagnosis?',
    colors: { clin: '#bca092', he: '#b2a6d8' },
    createdAt: daysAgo(35),
    verified: { diagnosis: 'Lepromatous leprosy', teachingPoint: 'Sheets of vacuolated histiocytes packed with bacilli on Fite-Faraco, with nerve thickening and sensory loss, confirm lepromatous leprosy.', by: 'nu-attending', at: daysAgo(35) },
  },
  {
    ...base('nu-attending'), ...gorgas(7),
    id: 'g7',
    ...G_IMAGES[7],
    site: 'Cayetano Heredia Hospital, Lima', region: 'Peru',
    title: 'Nodules tracking up the arm after a finger wound, 49F',
    ageRange: '40–64',
    sex: 'Female',
    category: 'Infectious',
    status: 'teaching',
    distribution: ['Upper limbs', 'Hands & feet'],
    history: 'A painless nodule appeared at a finger wound from preparing fish, followed over six months by more nodules in a line along the lymphatics of the arm. No fever. Agricultural worker from the Peruvian highlands.',
    stains: 'H&E, PAS, fungal culture',
    differential: '',
    question: 'Which test confirms the diagnosis?',
    colors: { clin: '#c4a99c', he: '#a99acb' },
    createdAt: daysAgo(28),
    verified: { diagnosis: 'Lymphocutaneous sporotrichosis', teachingPoint: 'Nodules in a line along lymphatics after minor trauma suggest sporotrichosis; organisms are sparse in tissue, so send fungal culture.', by: 'nu-attending', at: daysAgo(28) },
  },
  {
    ...base('nu-attending'), ...gorgas(8),
    id: 'g8',
    ...G_IMAGES[8],
    site: 'Cayetano Heredia Hospital, Lima', region: 'Peru',
    title: 'Scaly plaques on the palms and soles with patchy alopecia, 41M',
    ageRange: '40–64',
    category: 'Infectious',
    status: 'teaching',
    distribution: ['Trunk', 'Upper limbs', 'Lower limbs', 'Hands & feet', 'Scalp', 'Genital'],
    history: 'Six months of an itchy maculopapular rash that evolved into finely scaling plaques, with hyperpigmented scaly patches on the palms and soles, scalp scaling, patchy alopecia, genital erosions and inguinal lymphadenopathy. Fever and weight loss. Initial RPR was negative.',
    stains: 'H&E',
    differential: '',
    question: 'What do the biopsy and repeat serology show?',
    colors: { clin: '#b7988b', he: '#bcaedb' },
    createdAt: daysAgo(21),
    verified: { diagnosis: 'Secondary syphilis', teachingPoint: 'Plasma cells with a psoriasiform or lichenoid pattern should prompt syphilis serology; a negative RPR can be a prozone effect.', by: 'nu-attending', at: daysAgo(21) },
  },
];

export const ledger = users.map((u) => ({
  id: `seed-${u.id}`,
  userId: u.id,
  amount: u.roles.includes('Dermatopathology attending') ? 120 : 42,
  reason: 'Starting balance',
  caseId: null,
  at: daysAgo(60),
}));

// ---------- Community forum ----------
export const FORUM_TOPICS = ['Case discussion', 'Question', 'Resources', 'Events', 'General'];

const comment = (n, authorId, body, d) => ({ id: `fc-seed-${n}`, authorId, body, createdAt: daysAgo(d) });

export const posts = [
  {
    id: 'fp-seed-1',
    authorId: 'lima-clinician',
    topic: 'Question',
    caseId: null,
    title: 'Sporotrichosis vs. leishmaniasis when the nodules follow the lymphatics',
    body: 'In our highland clinics both present with a nodular lymphangitic pattern after minor trauma. Apart from culture, which features help you lean one way at the first visit? We often wait weeks for culture results.',
    createdAt: daysAgo(6),
    comments: [
      comment(1, 'nu-attending', 'History of the injury helps: plant or fish trauma for sporotrichosis, an ulcer with raised borders and a sand-fly exposure for leishmaniasis. On biopsy, look for the asteroid body; amastigotes are usually easy to find in early leishmaniasis.', 5),
      comment(2, 'rdtc-resident', 'We do a smear from the ulcer edge with Giemsa the same day. It is cheap and positive surprisingly often.', 4),
    ],
  },
  {
    id: 'fp-seed-2',
    authorId: 'nu-attending',
    topic: 'Events',
    caseId: null,
    title: 'Global grand rounds: first Thursday of each month',
    body: 'We will present two community cases each month over video. Submit a case and mark it for grand rounds, or reply here with topics you would like covered.',
    createdAt: daysAgo(3),
    comments: [
      comment(3, 'kem-clinician', 'Could we do one session on pigmentary disorders in darker skin types? Happy to bring cases from Mumbai.', 2),
    ],
  },
  {
    id: 'fp-seed-3',
    authorId: 'nu-student',
    topic: 'Resources',
    caseId: null,
    title: 'Free resources for learning Fite and other special stains?',
    body: 'I am a second-year student starting a dermatopathology elective. Are there free atlases or videos you recommend for special stains?',
    createdAt: daysAgo(1),
    comments: [],
  },
];
