// Upazilas and metropolitan thanas, the level below the district.
//
// The district became a closed set in 0003 for a reason (see geography.ts): a
// free-text location splits one place into four spellings and any aggregation
// over it is fiction. Upazila stayed free text only because there was no vetted
// list in the repo, which meant "Sarail", "sarail" and "সরাইল" were three
// places, and the office pages that key on location could never be trusted.
//
// SOURCE. The Bangla and English names come from the bangladesh-geocode dataset
// (nuhil/bangladesh-geocode), which carries both scripts for all 64 districts.
// They were cross-checked against the Election Commission's own list of 514
// upazila and thana election offices, which is where the metropolitan thanas
// below come from.
//
// The EC list is NOT the source of the spellings, and that is deliberate: the
// published PDF has been through a global find-and-replace of "th" with
// "Thana", so Saltha reads "SalThanaa", Patharghata reads "PaThanaorghata" and
// Jhalokathi reads "JhalokaThanai" in the original. Its groupings are also laid
// out in a two-column table that does not survive text extraction in order. It
// is a good census of WHICH offices exist and a bad source for what they are
// called.
//
// METROPOLITAN THANAS. The dataset has only the five rural upazilas of Dhaka
// district, so a complaint from Dhanmondi had nowhere to land. Dhaka's fifteen
// thana election offices are carried here with `kind: 'thana'`. The other
// metropolitan areas still have only their rural upazilas; adding them needs a
// clean per-city source, and inventing the names is exactly the failure this
// registry exists to end.
//
// IDS are `district-name`, because "Sadar" and "Kotwali" and "Nawabganj" each
// occur in several districts and a bare slug would collide. The id is what is
// stored; the display name is looked up per language, so switching the site to
// English cannot change what a row means.

export type Upazila = {
  id: string
  bn: string
  en: string
  /** District['id'] from geography.ts. */
  district: string
  /** A city thana rather than a rural upazila. Shown, not filtered on. */
  kind?: 'thana'
}

export const UPAZILAS: readonly Upazila[] = [

  // dhaka, 20
  { id: 'dhaka-savar', bn: 'সাভার', en: 'Savar', district: 'dhaka' },
  { id: 'dhaka-dhamrai', bn: 'ধামরাই', en: 'Dhamrai', district: 'dhaka' },
  { id: 'dhaka-keraniganj', bn: 'কেরাণীগঞ্জ', en: 'Keraniganj', district: 'dhaka' },
  { id: 'dhaka-nawabganj', bn: 'নবাবগঞ্জ', en: 'Nawabganj', district: 'dhaka' },
  { id: 'dhaka-dohar', bn: 'দোহার', en: 'Dohar', district: 'dhaka' },
  { id: 'dhaka-kotwali', bn: 'কোতোয়ালী', en: 'Kotwali', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-mohammadpur', bn: 'মোহাম্মদপুর', en: 'Mohammadpur', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-lalbagh', bn: 'লালবাগ', en: 'Lalbagh', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-sutrapur', bn: 'সূত্রাপুর', en: 'Sutrapur', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-motijheel', bn: 'মতিঝিল', en: 'Motijheel', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-demra', bn: 'ডেমরা', en: 'Demra', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-sabujbagh', bn: 'সবুজবাগ', en: 'Sabujbagh', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-mirpur', bn: 'মিরপুর', en: 'Mirpur', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-gulshan', bn: 'গুলশান', en: 'Gulshan', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-uttara', bn: 'উত্তরা', en: 'Uttara', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-pallabi', bn: 'পল্লবী', en: 'Pallabi', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-cantonment', bn: 'ক্যান্টনমেন্ট', en: 'Cantonment', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-dhanmondi', bn: 'ধানমন্ডি', en: 'Dhanmondi', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-tejgaon', bn: 'তেজগাঁও', en: 'Tejgaon', district: 'dhaka', kind: 'thana' },
  { id: 'dhaka-ramna', bn: 'রমনা', en: 'Ramna', district: 'dhaka', kind: 'thana' },

  // faridpur, 9
  { id: 'faridpur-faridpur-sadar', bn: 'ফরিদপুর সদর', en: 'Faridpur Sadar', district: 'faridpur' },
  { id: 'faridpur-alfadanga', bn: 'আলফাডাঙ্গা', en: 'Alfadanga', district: 'faridpur' },
  { id: 'faridpur-boalmari', bn: 'বোয়ালমারী', en: 'Boalmari', district: 'faridpur' },
  { id: 'faridpur-sadarpur', bn: 'সদরপুর', en: 'Sadarpur', district: 'faridpur' },
  { id: 'faridpur-nagarkanda', bn: 'নগরকান্দা', en: 'Nagarkanda', district: 'faridpur' },
  { id: 'faridpur-bhanga', bn: 'ভাঙ্গা', en: 'Bhanga', district: 'faridpur' },
  { id: 'faridpur-charbhadrasan', bn: 'চরভদ্রাসন', en: 'Charbhadrasan', district: 'faridpur' },
  { id: 'faridpur-madhukhali', bn: 'মধুখালী', en: 'Madhukhali', district: 'faridpur' },
  { id: 'faridpur-saltha', bn: 'সালথা', en: 'Saltha', district: 'faridpur' },

  // gazipur, 5
  { id: 'gazipur-kaliganj', bn: 'কালীগঞ্জ', en: 'Kaliganj', district: 'gazipur' },
  { id: 'gazipur-kaliakair', bn: 'কালিয়াকৈর', en: 'Kaliakair', district: 'gazipur' },
  { id: 'gazipur-kapasia', bn: 'কাপাসিয়া', en: 'Kapasia', district: 'gazipur' },
  { id: 'gazipur-gazipur-sadar', bn: 'গাজীপুর সদর', en: 'Gazipur Sadar', district: 'gazipur' },
  { id: 'gazipur-sreepur', bn: 'শ্রীপুর', en: 'Sreepur', district: 'gazipur' },

  // gopalganj, 5
  { id: 'gopalganj-gopalganj-sadar', bn: 'গোপালগঞ্জ সদর', en: 'Gopalganj Sadar', district: 'gopalganj' },
  { id: 'gopalganj-kashiani', bn: 'কাশিয়ানী', en: 'Kashiani', district: 'gopalganj' },
  { id: 'gopalganj-tungipara', bn: 'টুংগীপাড়া', en: 'Tungipara', district: 'gopalganj' },
  { id: 'gopalganj-kotalipara', bn: 'কোটালীপাড়া', en: 'Kotalipara', district: 'gopalganj' },
  { id: 'gopalganj-muksudpur', bn: 'মুকসুদপুর', en: 'Muksudpur', district: 'gopalganj' },

  // kishoreganj, 13
  { id: 'kishoreganj-itna', bn: 'ইটনা', en: 'Itna', district: 'kishoreganj' },
  { id: 'kishoreganj-katiadi', bn: 'কটিয়াদী', en: 'Katiadi', district: 'kishoreganj' },
  { id: 'kishoreganj-bhairab', bn: 'ভৈরব', en: 'Bhairab', district: 'kishoreganj' },
  { id: 'kishoreganj-tarail', bn: 'তাড়াইল', en: 'Tarail', district: 'kishoreganj' },
  { id: 'kishoreganj-hossainpur', bn: 'হোসেনপুর', en: 'Hossainpur', district: 'kishoreganj' },
  { id: 'kishoreganj-pakundia', bn: 'পাকুন্দিয়া', en: 'Pakundia', district: 'kishoreganj' },
  { id: 'kishoreganj-kuliarchar', bn: 'কুলিয়ারচর', en: 'Kuliarchar', district: 'kishoreganj' },
  { id: 'kishoreganj-kishoreganj-sadar', bn: 'কিশোরগঞ্জ সদর', en: 'Kishoreganj Sadar', district: 'kishoreganj' },
  { id: 'kishoreganj-karimgonj', bn: 'করিমগঞ্জ', en: 'Karimgonj', district: 'kishoreganj' },
  { id: 'kishoreganj-bajitpur', bn: 'বাজিতপুর', en: 'Bajitpur', district: 'kishoreganj' },
  { id: 'kishoreganj-austagram', bn: 'অষ্টগ্রাম', en: 'Austagram', district: 'kishoreganj' },
  { id: 'kishoreganj-mithamoin', bn: 'মিঠামইন', en: 'Mithamoin', district: 'kishoreganj' },
  { id: 'kishoreganj-nikli', bn: 'নিকলী', en: 'Nikli', district: 'kishoreganj' },

  // madaripur, 5
  { id: 'madaripur-madaripur-sadar', bn: 'মাদারীপুর সদর', en: 'Madaripur Sadar', district: 'madaripur' },
  { id: 'madaripur-shibchar', bn: 'শিবচর', en: 'Shibchar', district: 'madaripur' },
  { id: 'madaripur-kalkini', bn: 'কালকিনি', en: 'Kalkini', district: 'madaripur' },
  { id: 'madaripur-rajoir', bn: 'রাজৈর', en: 'Rajoir', district: 'madaripur' },
  { id: 'madaripur-dasar', bn: 'ডাসার', en: 'Dasar', district: 'madaripur' },

  // manikganj, 7
  { id: 'manikganj-harirampur', bn: 'হরিরামপুর', en: 'Harirampur', district: 'manikganj' },
  { id: 'manikganj-saturia', bn: 'সাটুরিয়া', en: 'Saturia', district: 'manikganj' },
  { id: 'manikganj-manikganj-sadar', bn: 'মানিকগঞ্জ সদর', en: 'Manikganj Sadar', district: 'manikganj' },
  { id: 'manikganj-gior', bn: 'ঘিওর', en: 'Gior', district: 'manikganj' },
  { id: 'manikganj-shibaloy', bn: 'শিবালয়', en: 'Shibaloy', district: 'manikganj' },
  { id: 'manikganj-doulatpur', bn: 'দৌলতপুর', en: 'Doulatpur', district: 'manikganj' },
  { id: 'manikganj-singiar', bn: 'সিংগাইর', en: 'Singiar', district: 'manikganj' },

  // munshiganj, 6
  { id: 'munshiganj-munshiganj-sadar', bn: 'মুন্সিগঞ্জ সদর', en: 'Munshiganj Sadar', district: 'munshiganj' },
  { id: 'munshiganj-sreenagar', bn: 'শ্রীনগর', en: 'Sreenagar', district: 'munshiganj' },
  { id: 'munshiganj-sirajdikhan', bn: 'সিরাজদিখান', en: 'Sirajdikhan', district: 'munshiganj' },
  { id: 'munshiganj-louhajanj', bn: 'লৌহজং', en: 'Louhajanj', district: 'munshiganj' },
  { id: 'munshiganj-gajaria', bn: 'গজারিয়া', en: 'Gajaria', district: 'munshiganj' },
  { id: 'munshiganj-tongibari', bn: 'টংগীবাড়ি', en: 'Tongibari', district: 'munshiganj' },

  // narayanganj, 5
  { id: 'narayanganj-araihazar', bn: 'আড়াইহাজার', en: 'Araihazar', district: 'narayanganj' },
  { id: 'narayanganj-bandar', bn: 'বন্দর', en: 'Bandar', district: 'narayanganj' },
  { id: 'narayanganj-narayanganj-sadar', bn: 'নারায়নগঞ্জ সদর', en: 'Narayanganj Sadar', district: 'narayanganj' },
  { id: 'narayanganj-rupganj', bn: 'রূপগঞ্জ', en: 'Rupganj', district: 'narayanganj' },
  { id: 'narayanganj-sonargaon', bn: 'সোনারগাঁ', en: 'Sonargaon', district: 'narayanganj' },

  // narsingdi, 6
  { id: 'narsingdi-belabo', bn: 'বেলাবো', en: 'Belabo', district: 'narsingdi' },
  { id: 'narsingdi-monohardi', bn: 'মনোহরদী', en: 'Monohardi', district: 'narsingdi' },
  { id: 'narsingdi-narsingdi-sadar', bn: 'নরসিংদী সদর', en: 'Narsingdi Sadar', district: 'narsingdi' },
  { id: 'narsingdi-palash', bn: 'পলাশ', en: 'Palash', district: 'narsingdi' },
  { id: 'narsingdi-raipura', bn: 'রায়পুরা', en: 'Raipura', district: 'narsingdi' },
  { id: 'narsingdi-shibpur', bn: 'শিবপুর', en: 'Shibpur', district: 'narsingdi' },

  // rajbari, 5
  { id: 'rajbari-rajbari-sadar', bn: 'রাজবাড়ী সদর', en: 'Rajbari Sadar', district: 'rajbari' },
  { id: 'rajbari-goalanda', bn: 'গোয়ালন্দ', en: 'Goalanda', district: 'rajbari' },
  { id: 'rajbari-pangsa', bn: 'পাংশা', en: 'Pangsa', district: 'rajbari' },
  { id: 'rajbari-baliakandi', bn: 'বালিয়াকান্দি', en: 'Baliakandi', district: 'rajbari' },
  { id: 'rajbari-kalukhali', bn: 'কালুখালী', en: 'Kalukhali', district: 'rajbari' },

  // shariatpur, 6
  { id: 'shariatpur-shariatpur-sadar', bn: 'শরিয়তপুর সদর', en: 'Shariatpur Sadar', district: 'shariatpur' },
  { id: 'shariatpur-naria', bn: 'নড়িয়া', en: 'Naria', district: 'shariatpur' },
  { id: 'shariatpur-zajira', bn: 'জাজিরা', en: 'Zajira', district: 'shariatpur' },
  { id: 'shariatpur-gosairhat', bn: 'গোসাইরহাট', en: 'Gosairhat', district: 'shariatpur' },
  { id: 'shariatpur-bhedarganj', bn: 'ভেদরগঞ্জ', en: 'Bhedarganj', district: 'shariatpur' },
  { id: 'shariatpur-damudya', bn: 'ডামুড্যা', en: 'Damudya', district: 'shariatpur' },

  // tangail, 12
  { id: 'tangail-basail', bn: 'বাসাইল', en: 'Basail', district: 'tangail' },
  { id: 'tangail-bhuapur', bn: 'ভুয়াপুর', en: 'Bhuapur', district: 'tangail' },
  { id: 'tangail-delduar', bn: 'দেলদুয়ার', en: 'Delduar', district: 'tangail' },
  { id: 'tangail-ghatail', bn: 'ঘাটাইল', en: 'Ghatail', district: 'tangail' },
  { id: 'tangail-gopalpur', bn: 'গোপালপুর', en: 'Gopalpur', district: 'tangail' },
  { id: 'tangail-madhupur', bn: 'মধুপুর', en: 'Madhupur', district: 'tangail' },
  { id: 'tangail-mirzapur', bn: 'মির্জাপুর', en: 'Mirzapur', district: 'tangail' },
  { id: 'tangail-nagarpur', bn: 'নাগরপুর', en: 'Nagarpur', district: 'tangail' },
  { id: 'tangail-sakhipur', bn: 'সখিপুর', en: 'Sakhipur', district: 'tangail' },
  { id: 'tangail-tangail-sadar', bn: 'টাঙ্গাইল সদর', en: 'Tangail Sadar', district: 'tangail' },
  { id: 'tangail-kalihati', bn: 'কালিহাতী', en: 'Kalihati', district: 'tangail' },
  { id: 'tangail-dhanbari', bn: 'ধনবাড়ী', en: 'Dhanbari', district: 'tangail' },

  // bandarban, 7
  { id: 'bandarban-bandarban-sadar', bn: 'বান্দরবান সদর', en: 'Bandarban Sadar', district: 'bandarban' },
  { id: 'bandarban-alikadam', bn: 'আলীকদম', en: 'Alikadam', district: 'bandarban' },
  { id: 'bandarban-naikhongchhari', bn: 'নাইক্ষ্যংছড়ি', en: 'Naikhongchhari', district: 'bandarban' },
  { id: 'bandarban-rowangchhari', bn: 'রোয়াংছড়ি', en: 'Rowangchhari', district: 'bandarban' },
  { id: 'bandarban-lama', bn: 'লামা', en: 'Lama', district: 'bandarban' },
  { id: 'bandarban-ruma', bn: 'রুমা', en: 'Ruma', district: 'bandarban' },
  { id: 'bandarban-thanchi', bn: 'থানচি', en: 'Thanchi', district: 'bandarban' },

  // brahmanbaria, 9
  { id: 'brahmanbaria-brahmanbaria-sadar', bn: 'ব্রাহ্মণবাড়িয়া সদর', en: 'Brahmanbaria Sadar', district: 'brahmanbaria' },
  { id: 'brahmanbaria-kasba', bn: 'কসবা', en: 'Kasba', district: 'brahmanbaria' },
  { id: 'brahmanbaria-nasirnagar', bn: 'নাসিরনগর', en: 'Nasirnagar', district: 'brahmanbaria' },
  { id: 'brahmanbaria-sarail', bn: 'সরাইল', en: 'Sarail', district: 'brahmanbaria' },
  { id: 'brahmanbaria-ashuganj', bn: 'আশুগঞ্জ', en: 'Ashuganj', district: 'brahmanbaria' },
  { id: 'brahmanbaria-akhaura', bn: 'আখাউড়া', en: 'Akhaura', district: 'brahmanbaria' },
  { id: 'brahmanbaria-nabinagar', bn: 'নবীনগর', en: 'Nabinagar', district: 'brahmanbaria' },
  { id: 'brahmanbaria-bancharampur', bn: 'বাঞ্ছারামপুর', en: 'Bancharampur', district: 'brahmanbaria' },
  { id: 'brahmanbaria-bijoynagar', bn: 'বিজয়নগর', en: 'Bijoynagar', district: 'brahmanbaria' },

  // chandpur, 8
  { id: 'chandpur-haimchar', bn: 'হাইমচর', en: 'Haimchar', district: 'chandpur' },
  { id: 'chandpur-kachua', bn: 'কচুয়া', en: 'Kachua', district: 'chandpur' },
  { id: 'chandpur-shahrasti', bn: 'শাহরাস্তি	', en: 'Shahrasti', district: 'chandpur' },
  { id: 'chandpur-chandpur-sadar', bn: 'চাঁদপুর সদর', en: 'Chandpur Sadar', district: 'chandpur' },
  { id: 'chandpur-matlab-south', bn: 'মতলব দক্ষিণ', en: 'Matlab South', district: 'chandpur' },
  { id: 'chandpur-hajiganj', bn: 'হাজীগঞ্জ', en: 'Hajiganj', district: 'chandpur' },
  { id: 'chandpur-matlab-north', bn: 'মতলব উত্তর', en: 'Matlab North', district: 'chandpur' },
  { id: 'chandpur-faridgonj', bn: 'ফরিদগঞ্জ', en: 'Faridgonj', district: 'chandpur' },

  // chattogram, 15
  { id: 'chattogram-rangunia', bn: 'রাঙ্গুনিয়া', en: 'Rangunia', district: 'chattogram' },
  { id: 'chattogram-sitakunda', bn: 'সীতাকুন্ড', en: 'Sitakunda', district: 'chattogram' },
  { id: 'chattogram-mirsharai', bn: 'মীরসরাই', en: 'Mirsharai', district: 'chattogram' },
  { id: 'chattogram-patiya', bn: 'পটিয়া', en: 'Patiya', district: 'chattogram' },
  { id: 'chattogram-sandwip', bn: 'সন্দ্বীপ', en: 'Sandwip', district: 'chattogram' },
  { id: 'chattogram-banshkhali', bn: 'বাঁশখালী', en: 'Banshkhali', district: 'chattogram' },
  { id: 'chattogram-boalkhali', bn: 'বোয়ালখালী', en: 'Boalkhali', district: 'chattogram' },
  { id: 'chattogram-anwara', bn: 'আনোয়ারা', en: 'Anwara', district: 'chattogram' },
  { id: 'chattogram-chandanaish', bn: 'চন্দনাইশ', en: 'Chandanaish', district: 'chattogram' },
  { id: 'chattogram-satkania', bn: 'সাতকানিয়া', en: 'Satkania', district: 'chattogram' },
  { id: 'chattogram-lohagara', bn: 'লোহাগাড়া', en: 'Lohagara', district: 'chattogram' },
  { id: 'chattogram-hathazari', bn: 'হাটহাজারী', en: 'Hathazari', district: 'chattogram' },
  { id: 'chattogram-fatikchhari', bn: 'ফটিকছড়ি', en: 'Fatikchhari', district: 'chattogram' },
  { id: 'chattogram-raozan', bn: 'রাউজান', en: 'Raozan', district: 'chattogram' },
  { id: 'chattogram-karnafuli', bn: 'কর্ণফুলী', en: 'Karnafuli', district: 'chattogram' },

  // coxsbazar, 9
  { id: 'coxsbazar-coxsbazar-sadar', bn: 'কক্সবাজার সদর', en: 'Coxsbazar Sadar', district: 'coxsbazar' },
  { id: 'coxsbazar-chakaria', bn: 'চকরিয়া', en: 'Chakaria', district: 'coxsbazar' },
  { id: 'coxsbazar-kutubdia', bn: 'কুতুবদিয়া', en: 'Kutubdia', district: 'coxsbazar' },
  { id: 'coxsbazar-ukhiya', bn: 'উখিয়া', en: 'Ukhiya', district: 'coxsbazar' },
  { id: 'coxsbazar-moheshkhali', bn: 'মহেশখালী', en: 'Moheshkhali', district: 'coxsbazar' },
  { id: 'coxsbazar-pekua', bn: 'পেকুয়া', en: 'Pekua', district: 'coxsbazar' },
  { id: 'coxsbazar-ramu', bn: 'রামু', en: 'Ramu', district: 'coxsbazar' },
  { id: 'coxsbazar-teknaf', bn: 'টেকনাফ', en: 'Teknaf', district: 'coxsbazar' },
  { id: 'coxsbazar-eidgaon', bn: 'ঈদগাঁও', en: 'Eidgaon', district: 'coxsbazar' },

  // cumilla, 17
  { id: 'cumilla-debidwar', bn: 'দেবিদ্বার', en: 'Debidwar', district: 'cumilla' },
  { id: 'cumilla-barura', bn: 'বরুড়া', en: 'Barura', district: 'cumilla' },
  { id: 'cumilla-brahmanpara', bn: 'ব্রাহ্মণপাড়া', en: 'Brahmanpara', district: 'cumilla' },
  { id: 'cumilla-chandina', bn: 'চান্দিনা', en: 'Chandina', district: 'cumilla' },
  { id: 'cumilla-chauddagram', bn: 'চৌদ্দগ্রাম', en: 'Chauddagram', district: 'cumilla' },
  { id: 'cumilla-daudkandi', bn: 'দাউদকান্দি', en: 'Daudkandi', district: 'cumilla' },
  { id: 'cumilla-homna', bn: 'হোমনা', en: 'Homna', district: 'cumilla' },
  { id: 'cumilla-laksam', bn: 'লাকসাম', en: 'Laksam', district: 'cumilla' },
  { id: 'cumilla-muradnagar', bn: 'মুরাদনগর', en: 'Muradnagar', district: 'cumilla' },
  { id: 'cumilla-nangalkot', bn: 'নাঙ্গলকোট', en: 'Nangalkot', district: 'cumilla' },
  { id: 'cumilla-comilla-sadar', bn: 'কুমিল্লা সদর', en: 'Comilla Sadar', district: 'cumilla' },
  { id: 'cumilla-meghna', bn: 'মেঘনা', en: 'Meghna', district: 'cumilla' },
  { id: 'cumilla-monohargonj', bn: 'মনোহরগঞ্জ', en: 'Monohargonj', district: 'cumilla' },
  { id: 'cumilla-sadarsouth', bn: 'সদর দক্ষিণ', en: 'Sadarsouth', district: 'cumilla' },
  { id: 'cumilla-titas', bn: 'তিতাস', en: 'Titas', district: 'cumilla' },
  { id: 'cumilla-burichang', bn: 'বুড়িচং', en: 'Burichang', district: 'cumilla' },
  { id: 'cumilla-lalmai', bn: 'লালমাই', en: 'Lalmai', district: 'cumilla' },

  // feni, 6
  { id: 'feni-chhagalnaiya', bn: 'ছাগলনাইয়া', en: 'Chhagalnaiya', district: 'feni' },
  { id: 'feni-feni-sadar', bn: 'ফেনী সদর', en: 'Feni Sadar', district: 'feni' },
  { id: 'feni-sonagazi', bn: 'সোনাগাজী', en: 'Sonagazi', district: 'feni' },
  { id: 'feni-fulgazi', bn: 'ফুলগাজী', en: 'Fulgazi', district: 'feni' },
  { id: 'feni-parshuram', bn: 'পরশুরাম', en: 'Parshuram', district: 'feni' },
  { id: 'feni-daganbhuiyan', bn: 'দাগনভূঞা', en: 'Daganbhuiyan', district: 'feni' },

  // khagrachhari, 9
  { id: 'khagrachhari-khagrachhari-sadar', bn: 'খাগড়াছড়ি সদর', en: 'Khagrachhari Sadar', district: 'khagrachhari' },
  { id: 'khagrachhari-dighinala', bn: 'দিঘীনালা', en: 'Dighinala', district: 'khagrachhari' },
  { id: 'khagrachhari-panchari', bn: 'পানছড়ি', en: 'Panchari', district: 'khagrachhari' },
  { id: 'khagrachhari-laxmichhari', bn: 'লক্ষীছড়ি', en: 'Laxmichhari', district: 'khagrachhari' },
  { id: 'khagrachhari-mohalchari', bn: 'মহালছড়ি', en: 'Mohalchari', district: 'khagrachhari' },
  { id: 'khagrachhari-manikchari', bn: 'মানিকছড়ি', en: 'Manikchari', district: 'khagrachhari' },
  { id: 'khagrachhari-ramgarh', bn: 'রামগড়', en: 'Ramgarh', district: 'khagrachhari' },
  { id: 'khagrachhari-matiranga', bn: 'মাটিরাঙ্গা', en: 'Matiranga', district: 'khagrachhari' },
  { id: 'khagrachhari-guimara', bn: 'গুইমারা', en: 'Guimara', district: 'khagrachhari' },

  // lakshmipur, 5
  { id: 'lakshmipur-lakshmipur-sadar', bn: 'লক্ষ্মীপুর সদর', en: 'Lakshmipur Sadar', district: 'lakshmipur' },
  { id: 'lakshmipur-kamalnagar', bn: 'কমলনগর', en: 'Kamalnagar', district: 'lakshmipur' },
  { id: 'lakshmipur-raipur', bn: 'রায়পুর', en: 'Raipur', district: 'lakshmipur' },
  { id: 'lakshmipur-ramgati', bn: 'রামগতি', en: 'Ramgati', district: 'lakshmipur' },
  { id: 'lakshmipur-ramganj', bn: 'রামগঞ্জ', en: 'Ramganj', district: 'lakshmipur' },

  // noakhali, 9
  { id: 'noakhali-noakhali-sadar', bn: 'নোয়াখালী সদর', en: 'Noakhali Sadar', district: 'noakhali' },
  { id: 'noakhali-companiganj', bn: 'কোম্পানীগঞ্জ', en: 'Companiganj', district: 'noakhali' },
  { id: 'noakhali-begumganj', bn: 'বেগমগঞ্জ', en: 'Begumganj', district: 'noakhali' },
  { id: 'noakhali-hatia', bn: 'হাতিয়া', en: 'Hatia', district: 'noakhali' },
  { id: 'noakhali-subarnachar', bn: 'সুবর্ণচর', en: 'Subarnachar', district: 'noakhali' },
  { id: 'noakhali-kabirhat', bn: 'কবিরহাট', en: 'Kabirhat', district: 'noakhali' },
  { id: 'noakhali-senbug', bn: 'সেনবাগ', en: 'Senbug', district: 'noakhali' },
  { id: 'noakhali-chatkhil', bn: 'চাটখিল', en: 'Chatkhil', district: 'noakhali' },
  { id: 'noakhali-sonaimori', bn: 'সোনাইমুড়ী', en: 'Sonaimori', district: 'noakhali' },

  // rangamati, 10
  { id: 'rangamati-rangamati-sadar', bn: 'রাঙ্গামাটি সদর', en: 'Rangamati Sadar', district: 'rangamati' },
  { id: 'rangamati-kaptai', bn: 'কাপ্তাই', en: 'Kaptai', district: 'rangamati' },
  { id: 'rangamati-kawkhali', bn: 'কাউখালী', en: 'Kawkhali', district: 'rangamati' },
  { id: 'rangamati-baghaichari', bn: 'বাঘাইছড়ি', en: 'Baghaichari', district: 'rangamati' },
  { id: 'rangamati-barkal', bn: 'বরকল', en: 'Barkal', district: 'rangamati' },
  { id: 'rangamati-langadu', bn: 'লংগদু', en: 'Langadu', district: 'rangamati' },
  { id: 'rangamati-rajasthali', bn: 'রাজস্থলী', en: 'Rajasthali', district: 'rangamati' },
  { id: 'rangamati-belaichari', bn: 'বিলাইছড়ি', en: 'Belaichari', district: 'rangamati' },
  { id: 'rangamati-juraichari', bn: 'জুরাছড়ি', en: 'Juraichari', district: 'rangamati' },
  { id: 'rangamati-naniarchar', bn: 'নানিয়ারচর', en: 'Naniarchar', district: 'rangamati' },

  // bogura, 12
  { id: 'bogura-kahaloo', bn: 'কাহালু', en: 'Kahaloo', district: 'bogura' },
  { id: 'bogura-bogra-sadar', bn: 'বগুড়া সদর', en: 'Bogra Sadar', district: 'bogura' },
  { id: 'bogura-shariakandi', bn: 'সারিয়াকান্দি', en: 'Shariakandi', district: 'bogura' },
  { id: 'bogura-shajahanpur', bn: 'শাজাহানপুর', en: 'Shajahanpur', district: 'bogura' },
  { id: 'bogura-dupchanchia', bn: 'দুপচাচিঁয়া', en: 'Dupchanchia', district: 'bogura' },
  { id: 'bogura-adamdighi', bn: 'আদমদিঘি', en: 'Adamdighi', district: 'bogura' },
  { id: 'bogura-nondigram', bn: 'নন্দিগ্রাম', en: 'Nondigram', district: 'bogura' },
  { id: 'bogura-sonatala', bn: 'সোনাতলা', en: 'Sonatala', district: 'bogura' },
  { id: 'bogura-dhunot', bn: 'ধুনট', en: 'Dhunot', district: 'bogura' },
  { id: 'bogura-gabtali', bn: 'গাবতলী', en: 'Gabtali', district: 'bogura' },
  { id: 'bogura-sherpur', bn: 'শেরপুর', en: 'Sherpur', district: 'bogura' },
  { id: 'bogura-shibganj', bn: 'শিবগঞ্জ', en: 'Shibganj', district: 'bogura' },

  // chapainawabganj, 5
  { id: 'chapainawabganj-chapainawabganj-sadar', bn: 'চাঁপাইনবাবগঞ্জ সদর', en: 'Chapainawabganj Sadar', district: 'chapainawabganj' },
  { id: 'chapainawabganj-gomostapur', bn: 'গোমস্তাপুর', en: 'Gomostapur', district: 'chapainawabganj' },
  { id: 'chapainawabganj-nachol', bn: 'নাচোল', en: 'Nachol', district: 'chapainawabganj' },
  { id: 'chapainawabganj-bholahat', bn: 'ভোলাহাট', en: 'Bholahat', district: 'chapainawabganj' },
  { id: 'chapainawabganj-shibganj', bn: 'শিবগঞ্জ', en: 'Shibganj', district: 'chapainawabganj' },

  // joypurhat, 5
  { id: 'joypurhat-akkelpur', bn: 'আক্কেলপুর', en: 'Akkelpur', district: 'joypurhat' },
  { id: 'joypurhat-kalai', bn: 'কালাই', en: 'Kalai', district: 'joypurhat' },
  { id: 'joypurhat-khetlal', bn: 'ক্ষেতলাল', en: 'Khetlal', district: 'joypurhat' },
  { id: 'joypurhat-panchbibi', bn: 'পাঁচবিবি', en: 'Panchbibi', district: 'joypurhat' },
  { id: 'joypurhat-joypurhat-sadar', bn: 'জয়পুরহাট সদর', en: 'Joypurhat Sadar', district: 'joypurhat' },

  // naogaon, 11
  { id: 'naogaon-mohadevpur', bn: 'মহাদেবপুর', en: 'Mohadevpur', district: 'naogaon' },
  { id: 'naogaon-badalgachi', bn: 'বদলগাছী', en: 'Badalgachi', district: 'naogaon' },
  { id: 'naogaon-patnitala', bn: 'পত্নিতলা', en: 'Patnitala', district: 'naogaon' },
  { id: 'naogaon-dhamoirhat', bn: 'ধামইরহাট', en: 'Dhamoirhat', district: 'naogaon' },
  { id: 'naogaon-niamatpur', bn: 'নিয়ামতপুর', en: 'Niamatpur', district: 'naogaon' },
  { id: 'naogaon-manda', bn: 'মান্দা', en: 'Manda', district: 'naogaon' },
  { id: 'naogaon-atrai', bn: 'আত্রাই', en: 'Atrai', district: 'naogaon' },
  { id: 'naogaon-raninagar', bn: 'রাণীনগর', en: 'Raninagar', district: 'naogaon' },
  { id: 'naogaon-naogaon-sadar', bn: 'নওগাঁ সদর', en: 'Naogaon Sadar', district: 'naogaon' },
  { id: 'naogaon-porsha', bn: 'পোরশা', en: 'Porsha', district: 'naogaon' },
  { id: 'naogaon-sapahar', bn: 'সাপাহার', en: 'Sapahar', district: 'naogaon' },

  // natore, 7
  { id: 'natore-natore-sadar', bn: 'নাটোর সদর', en: 'Natore Sadar', district: 'natore' },
  { id: 'natore-singra', bn: 'সিংড়া', en: 'Singra', district: 'natore' },
  { id: 'natore-baraigram', bn: 'বড়াইগ্রাম', en: 'Baraigram', district: 'natore' },
  { id: 'natore-bagatipara', bn: 'বাগাতিপাড়া', en: 'Bagatipara', district: 'natore' },
  { id: 'natore-lalpur', bn: 'লালপুর', en: 'Lalpur', district: 'natore' },
  { id: 'natore-gurudaspur', bn: 'গুরুদাসপুর', en: 'Gurudaspur', district: 'natore' },
  { id: 'natore-naldanga', bn: 'নলডাঙ্গা', en: 'Naldanga', district: 'natore' },

  // pabna, 9
  { id: 'pabna-sujanagar', bn: 'সুজানগর', en: 'Sujanagar', district: 'pabna' },
  { id: 'pabna-ishurdi', bn: 'ঈশ্বরদী', en: 'Ishurdi', district: 'pabna' },
  { id: 'pabna-bhangura', bn: 'ভাঙ্গুড়া', en: 'Bhangura', district: 'pabna' },
  { id: 'pabna-pabna-sadar', bn: 'পাবনা সদর', en: 'Pabna Sadar', district: 'pabna' },
  { id: 'pabna-bera', bn: 'বেড়া', en: 'Bera', district: 'pabna' },
  { id: 'pabna-atghoria', bn: 'আটঘরিয়া', en: 'Atghoria', district: 'pabna' },
  { id: 'pabna-chatmohar', bn: 'চাটমোহর', en: 'Chatmohar', district: 'pabna' },
  { id: 'pabna-santhia', bn: 'সাঁথিয়া', en: 'Santhia', district: 'pabna' },
  { id: 'pabna-faridpur', bn: 'ফরিদপুর', en: 'Faridpur', district: 'pabna' },

  // rajshahi, 9
  { id: 'rajshahi-paba', bn: 'পবা', en: 'Paba', district: 'rajshahi' },
  { id: 'rajshahi-durgapur', bn: 'দুর্গাপুর', en: 'Durgapur', district: 'rajshahi' },
  { id: 'rajshahi-mohonpur', bn: 'মোহনপুর', en: 'Mohonpur', district: 'rajshahi' },
  { id: 'rajshahi-charghat', bn: 'চারঘাট', en: 'Charghat', district: 'rajshahi' },
  { id: 'rajshahi-puthia', bn: 'পুঠিয়া', en: 'Puthia', district: 'rajshahi' },
  { id: 'rajshahi-bagha', bn: 'বাঘা', en: 'Bagha', district: 'rajshahi' },
  { id: 'rajshahi-godagari', bn: 'গোদাগাড়ী', en: 'Godagari', district: 'rajshahi' },
  { id: 'rajshahi-tanore', bn: 'তানোর', en: 'Tanore', district: 'rajshahi' },
  { id: 'rajshahi-bagmara', bn: 'বাগমারা', en: 'Bagmara', district: 'rajshahi' },

  // sirajganj, 9
  { id: 'sirajganj-belkuchi', bn: 'বেলকুচি', en: 'Belkuchi', district: 'sirajganj' },
  { id: 'sirajganj-chauhali', bn: 'চৌহালি', en: 'Chauhali', district: 'sirajganj' },
  { id: 'sirajganj-kamarkhand', bn: 'কামারখন্দ', en: 'Kamarkhand', district: 'sirajganj' },
  { id: 'sirajganj-kazipur', bn: 'কাজীপুর', en: 'Kazipur', district: 'sirajganj' },
  { id: 'sirajganj-raigonj', bn: 'রায়গঞ্জ', en: 'Raigonj', district: 'sirajganj' },
  { id: 'sirajganj-shahjadpur', bn: 'শাহজাদপুর', en: 'Shahjadpur', district: 'sirajganj' },
  { id: 'sirajganj-sirajganj-sadar', bn: 'সিরাজগঞ্জ সদর', en: 'Sirajganj Sadar', district: 'sirajganj' },
  { id: 'sirajganj-tarash', bn: 'তাড়াশ', en: 'Tarash', district: 'sirajganj' },
  { id: 'sirajganj-ullapara', bn: 'উল্লাপাড়া', en: 'Ullapara', district: 'sirajganj' },

  // bagerhat, 9
  { id: 'bagerhat-fakirhat', bn: 'ফকিরহাট', en: 'Fakirhat', district: 'bagerhat' },
  { id: 'bagerhat-bagerhat-sadar', bn: 'বাগেরহাট সদর', en: 'Bagerhat Sadar', district: 'bagerhat' },
  { id: 'bagerhat-mollahat', bn: 'মোল্লাহাট', en: 'Mollahat', district: 'bagerhat' },
  { id: 'bagerhat-sarankhola', bn: 'শরণখোলা', en: 'Sarankhola', district: 'bagerhat' },
  { id: 'bagerhat-rampal', bn: 'রামপাল', en: 'Rampal', district: 'bagerhat' },
  { id: 'bagerhat-morrelganj', bn: 'মোড়েলগঞ্জ', en: 'Morrelganj', district: 'bagerhat' },
  { id: 'bagerhat-kachua', bn: 'কচুয়া', en: 'Kachua', district: 'bagerhat' },
  { id: 'bagerhat-mongla', bn: 'মোংলা', en: 'Mongla', district: 'bagerhat' },
  { id: 'bagerhat-chitalmari', bn: 'চিতলমারী', en: 'Chitalmari', district: 'bagerhat' },

  // chuadanga, 4
  { id: 'chuadanga-chuadanga-sadar', bn: 'চুয়াডাঙ্গা সদর', en: 'Chuadanga Sadar', district: 'chuadanga' },
  { id: 'chuadanga-alamdanga', bn: 'আলমডাঙ্গা', en: 'Alamdanga', district: 'chuadanga' },
  { id: 'chuadanga-damurhuda', bn: 'দামুড়হুদা', en: 'Damurhuda', district: 'chuadanga' },
  { id: 'chuadanga-jibannagar', bn: 'জীবননগর', en: 'Jibannagar', district: 'chuadanga' },

  // jashore, 8
  { id: 'jashore-manirampur', bn: 'মণিরামপুর', en: 'Manirampur', district: 'jashore' },
  { id: 'jashore-abhaynagar', bn: 'অভয়নগর', en: 'Abhaynagar', district: 'jashore' },
  { id: 'jashore-bagherpara', bn: 'বাঘারপাড়া', en: 'Bagherpara', district: 'jashore' },
  { id: 'jashore-chougachha', bn: 'চৌগাছা', en: 'Chougachha', district: 'jashore' },
  { id: 'jashore-jhikargacha', bn: 'ঝিকরগাছা', en: 'Jhikargacha', district: 'jashore' },
  { id: 'jashore-keshabpur', bn: 'কেশবপুর', en: 'Keshabpur', district: 'jashore' },
  { id: 'jashore-jessore-sadar', bn: 'যশোর সদর', en: 'Jessore Sadar', district: 'jashore' },
  { id: 'jashore-sharsha', bn: 'শার্শা', en: 'Sharsha', district: 'jashore' },

  // jhenaidah, 6
  { id: 'jhenaidah-jhenaidah-sadar', bn: 'ঝিনাইদহ সদর', en: 'Jhenaidah Sadar', district: 'jhenaidah' },
  { id: 'jhenaidah-shailkupa', bn: 'শৈলকুপা', en: 'Shailkupa', district: 'jhenaidah' },
  { id: 'jhenaidah-harinakundu', bn: 'হরিণাকুন্ডু', en: 'Harinakundu', district: 'jhenaidah' },
  { id: 'jhenaidah-kaliganj', bn: 'কালীগঞ্জ', en: 'Kaliganj', district: 'jhenaidah' },
  { id: 'jhenaidah-kotchandpur', bn: 'কোটচাঁদপুর', en: 'Kotchandpur', district: 'jhenaidah' },
  { id: 'jhenaidah-moheshpur', bn: 'মহেশপুর', en: 'Moheshpur', district: 'jhenaidah' },

  // khulna, 9
  { id: 'khulna-paikgasa', bn: 'পাইকগাছা', en: 'Paikgasa', district: 'khulna' },
  { id: 'khulna-fultola', bn: 'ফুলতলা', en: 'Fultola', district: 'khulna' },
  { id: 'khulna-digholia', bn: 'দিঘলিয়া', en: 'Digholia', district: 'khulna' },
  { id: 'khulna-rupsha', bn: 'রূপসা', en: 'Rupsha', district: 'khulna' },
  { id: 'khulna-terokhada', bn: 'তেরখাদা', en: 'Terokhada', district: 'khulna' },
  { id: 'khulna-dumuria', bn: 'ডুমুরিয়া', en: 'Dumuria', district: 'khulna' },
  { id: 'khulna-botiaghata', bn: 'বটিয়াঘাটা', en: 'Botiaghata', district: 'khulna' },
  { id: 'khulna-dakop', bn: 'দাকোপ', en: 'Dakop', district: 'khulna' },
  { id: 'khulna-koyra', bn: 'কয়রা', en: 'Koyra', district: 'khulna' },

  // kushtia, 6
  { id: 'kushtia-kushtia-sadar', bn: 'কুষ্টিয়া সদর', en: 'Kushtia Sadar', district: 'kushtia' },
  { id: 'kushtia-kumarkhali', bn: 'কুমারখালী', en: 'Kumarkhali', district: 'kushtia' },
  { id: 'kushtia-khoksa', bn: 'খোকসা', en: 'Khoksa', district: 'kushtia' },
  { id: 'kushtia-mirpur', bn: 'মিরপুর', en: 'Mirpur', district: 'kushtia' },
  { id: 'kushtia-daulatpur', bn: 'দৌলতপুর', en: 'Daulatpur', district: 'kushtia' },
  { id: 'kushtia-bheramara', bn: 'ভেড়ামারা', en: 'Bheramara', district: 'kushtia' },

  // magura, 4
  { id: 'magura-shalikha', bn: 'শালিখা', en: 'Shalikha', district: 'magura' },
  { id: 'magura-sreepur', bn: 'শ্রীপুর', en: 'Sreepur', district: 'magura' },
  { id: 'magura-magura-sadar', bn: 'মাগুরা সদর', en: 'Magura Sadar', district: 'magura' },
  { id: 'magura-mohammadpur', bn: 'মহম্মদপুর', en: 'Mohammadpur', district: 'magura' },

  // meherpur, 3
  { id: 'meherpur-mujibnagar', bn: 'মুজিবনগর', en: 'Mujibnagar', district: 'meherpur' },
  { id: 'meherpur-meherpur-sadar', bn: 'মেহেরপুর সদর', en: 'Meherpur Sadar', district: 'meherpur' },
  { id: 'meherpur-gangni', bn: 'গাংনী', en: 'Gangni', district: 'meherpur' },

  // narail, 3
  { id: 'narail-narail-sadar', bn: 'নড়াইল সদর', en: 'Narail Sadar', district: 'narail' },
  { id: 'narail-lohagara', bn: 'লোহাগড়া', en: 'Lohagara', district: 'narail' },
  { id: 'narail-kalia', bn: 'কালিয়া', en: 'Kalia', district: 'narail' },

  // satkhira, 7
  { id: 'satkhira-assasuni', bn: 'আশাশুনি', en: 'Assasuni', district: 'satkhira' },
  { id: 'satkhira-debhata', bn: 'দেবহাটা', en: 'Debhata', district: 'satkhira' },
  { id: 'satkhira-kalaroa', bn: 'কলারোয়া', en: 'Kalaroa', district: 'satkhira' },
  { id: 'satkhira-satkhira-sadar', bn: 'সাতক্ষীরা সদর', en: 'Satkhira Sadar', district: 'satkhira' },
  { id: 'satkhira-shyamnagar', bn: 'শ্যামনগর', en: 'Shyamnagar', district: 'satkhira' },
  { id: 'satkhira-tala', bn: 'তালা', en: 'Tala', district: 'satkhira' },
  { id: 'satkhira-kaliganj', bn: 'কালিগঞ্জ', en: 'Kaliganj', district: 'satkhira' },

  // barguna, 6
  { id: 'barguna-amtali', bn: 'আমতলী', en: 'Amtali', district: 'barguna' },
  { id: 'barguna-barguna-sadar', bn: 'বরগুনা সদর', en: 'Barguna Sadar', district: 'barguna' },
  { id: 'barguna-betagi', bn: 'বেতাগী', en: 'Betagi', district: 'barguna' },
  { id: 'barguna-bamna', bn: 'বামনা', en: 'Bamna', district: 'barguna' },
  { id: 'barguna-pathorghata', bn: 'পাথরঘাটা', en: 'Pathorghata', district: 'barguna' },
  { id: 'barguna-taltali', bn: 'তালতলি', en: 'Taltali', district: 'barguna' },

  // barishal, 10
  { id: 'barishal-barisal-sadar', bn: 'বরিশাল সদর', en: 'Barisal Sadar', district: 'barishal' },
  { id: 'barishal-bakerganj', bn: 'বাকেরগঞ্জ', en: 'Bakerganj', district: 'barishal' },
  { id: 'barishal-babuganj', bn: 'বাবুগঞ্জ', en: 'Babuganj', district: 'barishal' },
  { id: 'barishal-wazirpur', bn: 'উজিরপুর', en: 'Wazirpur', district: 'barishal' },
  { id: 'barishal-banaripara', bn: 'বানারীপাড়া', en: 'Banaripara', district: 'barishal' },
  { id: 'barishal-gournadi', bn: 'গৌরনদী', en: 'Gournadi', district: 'barishal' },
  { id: 'barishal-agailjhara', bn: 'আগৈলঝাড়া', en: 'Agailjhara', district: 'barishal' },
  { id: 'barishal-mehendiganj', bn: 'মেহেন্দিগঞ্জ', en: 'Mehendiganj', district: 'barishal' },
  { id: 'barishal-muladi', bn: 'মুলাদী', en: 'Muladi', district: 'barishal' },
  { id: 'barishal-hizla', bn: 'হিজলা', en: 'Hizla', district: 'barishal' },

  // bhola, 7
  { id: 'bhola-bhola-sadar', bn: 'ভোলা সদর', en: 'Bhola Sadar', district: 'bhola' },
  { id: 'bhola-borhan-sddin', bn: 'বোরহান উদ্দিন', en: 'Borhan Sddin', district: 'bhola' },
  { id: 'bhola-charfesson', bn: 'চরফ্যাশন', en: 'Charfesson', district: 'bhola' },
  { id: 'bhola-doulatkhan', bn: 'দৌলতখান', en: 'Doulatkhan', district: 'bhola' },
  { id: 'bhola-monpura', bn: 'মনপুরা', en: 'Monpura', district: 'bhola' },
  { id: 'bhola-tazumuddin', bn: 'তজুমদ্দিন', en: 'Tazumuddin', district: 'bhola' },
  { id: 'bhola-lalmohan', bn: 'লালমোহন', en: 'Lalmohan', district: 'bhola' },

  // jhalokati, 4
  { id: 'jhalokati-jhalakathi-sadar', bn: 'ঝালকাঠি সদর', en: 'Jhalakathi Sadar', district: 'jhalokati' },
  { id: 'jhalokati-kathalia', bn: 'কাঠালিয়া', en: 'Kathalia', district: 'jhalokati' },
  { id: 'jhalokati-nalchity', bn: 'নলছিটি', en: 'Nalchity', district: 'jhalokati' },
  { id: 'jhalokati-rajapur', bn: 'রাজাপুর', en: 'Rajapur', district: 'jhalokati' },

  // patuakhali, 8
  { id: 'patuakhali-bauphal', bn: 'বাউফল', en: 'Bauphal', district: 'patuakhali' },
  { id: 'patuakhali-patuakhali-sadar', bn: 'পটুয়াখালী সদর', en: 'Patuakhali Sadar', district: 'patuakhali' },
  { id: 'patuakhali-dumki', bn: 'দুমকি', en: 'Dumki', district: 'patuakhali' },
  { id: 'patuakhali-dashmina', bn: 'দশমিনা', en: 'Dashmina', district: 'patuakhali' },
  { id: 'patuakhali-kalapara', bn: 'কলাপাড়া', en: 'Kalapara', district: 'patuakhali' },
  { id: 'patuakhali-mirzaganj', bn: 'মির্জাগঞ্জ', en: 'Mirzaganj', district: 'patuakhali' },
  { id: 'patuakhali-galachipa', bn: 'গলাচিপা', en: 'Galachipa', district: 'patuakhali' },
  { id: 'patuakhali-rangabali', bn: 'রাঙ্গাবালী', en: 'Rangabali', district: 'patuakhali' },

  // pirojpur, 7
  { id: 'pirojpur-pirojpur-sadar', bn: 'পিরোজপুর সদর', en: 'Pirojpur Sadar', district: 'pirojpur' },
  { id: 'pirojpur-nazirpur', bn: 'নাজিরপুর', en: 'Nazirpur', district: 'pirojpur' },
  { id: 'pirojpur-kawkhali', bn: 'কাউখালী', en: 'Kawkhali', district: 'pirojpur' },
  { id: 'pirojpur-zianagar', bn: 'জিয়ানগর', en: 'Zianagar', district: 'pirojpur' },
  { id: 'pirojpur-bhandaria', bn: 'ভান্ডারিয়া', en: 'Bhandaria', district: 'pirojpur' },
  { id: 'pirojpur-mathbaria', bn: 'মঠবাড়ীয়া', en: 'Mathbaria', district: 'pirojpur' },
  { id: 'pirojpur-nesarabad', bn: 'নেছারাবাদ', en: 'Nesarabad', district: 'pirojpur' },

  // habiganj, 8
  { id: 'habiganj-nabiganj', bn: 'নবীগঞ্জ', en: 'Nabiganj', district: 'habiganj' },
  { id: 'habiganj-bahubal', bn: 'বাহুবল', en: 'Bahubal', district: 'habiganj' },
  { id: 'habiganj-ajmiriganj', bn: 'আজমিরীগঞ্জ', en: 'Ajmiriganj', district: 'habiganj' },
  { id: 'habiganj-baniachong', bn: 'বানিয়াচং', en: 'Baniachong', district: 'habiganj' },
  { id: 'habiganj-lakhai', bn: 'লাখাই', en: 'Lakhai', district: 'habiganj' },
  { id: 'habiganj-chunarughat', bn: 'চুনারুঘাট', en: 'Chunarughat', district: 'habiganj' },
  { id: 'habiganj-habiganj-sadar', bn: 'হবিগঞ্জ সদর', en: 'Habiganj Sadar', district: 'habiganj' },
  { id: 'habiganj-madhabpur', bn: 'মাধবপুর', en: 'Madhabpur', district: 'habiganj' },

  // moulvibazar, 7
  { id: 'moulvibazar-barlekha', bn: 'বড়লেখা', en: 'Barlekha', district: 'moulvibazar' },
  { id: 'moulvibazar-kamolganj', bn: 'কমলগঞ্জ', en: 'Kamolganj', district: 'moulvibazar' },
  { id: 'moulvibazar-kulaura', bn: 'কুলাউড়া', en: 'Kulaura', district: 'moulvibazar' },
  { id: 'moulvibazar-moulvibazar-sadar', bn: 'মৌলভীবাজার সদর', en: 'Moulvibazar Sadar', district: 'moulvibazar' },
  { id: 'moulvibazar-rajnagar', bn: 'রাজনগর', en: 'Rajnagar', district: 'moulvibazar' },
  { id: 'moulvibazar-sreemangal', bn: 'শ্রীমঙ্গল', en: 'Sreemangal', district: 'moulvibazar' },
  { id: 'moulvibazar-juri', bn: 'জুড়ী', en: 'Juri', district: 'moulvibazar' },

  // sunamganj, 12
  { id: 'sunamganj-sunamganj-sadar', bn: 'সুনামগঞ্জ সদর', en: 'Sunamganj Sadar', district: 'sunamganj' },
  { id: 'sunamganj-south-sunamganj', bn: 'দক্ষিণ সুনামগঞ্জ', en: 'South Sunamganj', district: 'sunamganj' },
  { id: 'sunamganj-bishwambarpur', bn: 'বিশ্বম্ভরপুর', en: 'Bishwambarpur', district: 'sunamganj' },
  { id: 'sunamganj-chhatak', bn: 'ছাতক', en: 'Chhatak', district: 'sunamganj' },
  { id: 'sunamganj-jagannathpur', bn: 'জগন্নাথপুর', en: 'Jagannathpur', district: 'sunamganj' },
  { id: 'sunamganj-dowarabazar', bn: 'দোয়ারাবাজার', en: 'Dowarabazar', district: 'sunamganj' },
  { id: 'sunamganj-tahirpur', bn: 'তাহিরপুর', en: 'Tahirpur', district: 'sunamganj' },
  { id: 'sunamganj-dharmapasha', bn: 'ধর্মপাশা', en: 'Dharmapasha', district: 'sunamganj' },
  { id: 'sunamganj-jamalganj', bn: 'জামালগঞ্জ', en: 'Jamalganj', district: 'sunamganj' },
  { id: 'sunamganj-shalla', bn: 'শাল্লা', en: 'Shalla', district: 'sunamganj' },
  { id: 'sunamganj-derai', bn: 'দিরাই', en: 'Derai', district: 'sunamganj' },
  { id: 'sunamganj-madhyanagar', bn: 'মধ্যনগর', en: 'Madhyanagar', district: 'sunamganj' },

  // sylhet, 13
  { id: 'sylhet-balaganj', bn: 'বালাগঞ্জ', en: 'Balaganj', district: 'sylhet' },
  { id: 'sylhet-beanibazar', bn: 'বিয়ানীবাজার', en: 'Beanibazar', district: 'sylhet' },
  { id: 'sylhet-bishwanath', bn: 'বিশ্বনাথ', en: 'Bishwanath', district: 'sylhet' },
  { id: 'sylhet-companiganj', bn: 'কোম্পানীগঞ্জ', en: 'Companiganj', district: 'sylhet' },
  { id: 'sylhet-fenchuganj', bn: 'ফেঞ্চুগঞ্জ', en: 'Fenchuganj', district: 'sylhet' },
  { id: 'sylhet-golapganj', bn: 'গোলাপগঞ্জ', en: 'Golapganj', district: 'sylhet' },
  { id: 'sylhet-gowainghat', bn: 'গোয়াইনঘাট', en: 'Gowainghat', district: 'sylhet' },
  { id: 'sylhet-jaintiapur', bn: 'জৈন্তাপুর', en: 'Jaintiapur', district: 'sylhet' },
  { id: 'sylhet-kanaighat', bn: 'কানাইঘাট', en: 'Kanaighat', district: 'sylhet' },
  { id: 'sylhet-sylhet-sadar', bn: 'সিলেট সদর', en: 'Sylhet Sadar', district: 'sylhet' },
  { id: 'sylhet-zakiganj', bn: 'জকিগঞ্জ', en: 'Zakiganj', district: 'sylhet' },
  { id: 'sylhet-dakshinsurma', bn: 'দক্ষিণ সুরমা', en: 'Dakshinsurma', district: 'sylhet' },
  { id: 'sylhet-osmaninagar', bn: 'ওসমানী নগর', en: 'Osmaninagar', district: 'sylhet' },

  // dinajpur, 13
  { id: 'dinajpur-nawabganj', bn: 'নবাবগঞ্জ', en: 'Nawabganj', district: 'dinajpur' },
  { id: 'dinajpur-birganj', bn: 'বীরগঞ্জ', en: 'Birganj', district: 'dinajpur' },
  { id: 'dinajpur-ghoraghat', bn: 'ঘোড়াঘাট', en: 'Ghoraghat', district: 'dinajpur' },
  { id: 'dinajpur-birampur', bn: 'বিরামপুর', en: 'Birampur', district: 'dinajpur' },
  { id: 'dinajpur-parbatipur', bn: 'পার্বতীপুর', en: 'Parbatipur', district: 'dinajpur' },
  { id: 'dinajpur-bochaganj', bn: 'বোচাগঞ্জ', en: 'Bochaganj', district: 'dinajpur' },
  { id: 'dinajpur-kaharol', bn: 'কাহারোল', en: 'Kaharol', district: 'dinajpur' },
  { id: 'dinajpur-fulbari', bn: 'ফুলবাড়ী', en: 'Fulbari', district: 'dinajpur' },
  { id: 'dinajpur-dinajpur-sadar', bn: 'দিনাজপুর সদর', en: 'Dinajpur Sadar', district: 'dinajpur' },
  { id: 'dinajpur-hakimpur', bn: 'হাকিমপুর', en: 'Hakimpur', district: 'dinajpur' },
  { id: 'dinajpur-khansama', bn: 'খানসামা', en: 'Khansama', district: 'dinajpur' },
  { id: 'dinajpur-birol', bn: 'বিরল', en: 'Birol', district: 'dinajpur' },
  { id: 'dinajpur-chirirbandar', bn: 'চিরিরবন্দর', en: 'Chirirbandar', district: 'dinajpur' },

  // gaibandha, 7
  { id: 'gaibandha-sadullapur', bn: 'সাদুল্লাপুর', en: 'Sadullapur', district: 'gaibandha' },
  { id: 'gaibandha-gaibandha-sadar', bn: 'গাইবান্ধা সদর', en: 'Gaibandha Sadar', district: 'gaibandha' },
  { id: 'gaibandha-palashbari', bn: 'পলাশবাড়ী', en: 'Palashbari', district: 'gaibandha' },
  { id: 'gaibandha-saghata', bn: 'সাঘাটা', en: 'Saghata', district: 'gaibandha' },
  { id: 'gaibandha-gobindaganj', bn: 'গোবিন্দগঞ্জ', en: 'Gobindaganj', district: 'gaibandha' },
  { id: 'gaibandha-sundarganj', bn: 'সুন্দরগঞ্জ', en: 'Sundarganj', district: 'gaibandha' },
  { id: 'gaibandha-phulchari', bn: 'ফুলছড়ি', en: 'Phulchari', district: 'gaibandha' },

  // kurigram, 9
  { id: 'kurigram-kurigram-sadar', bn: 'কুড়িগ্রাম সদর', en: 'Kurigram Sadar', district: 'kurigram' },
  { id: 'kurigram-nageshwari', bn: 'নাগেশ্বরী', en: 'Nageshwari', district: 'kurigram' },
  { id: 'kurigram-bhurungamari', bn: 'ভুরুঙ্গামারী', en: 'Bhurungamari', district: 'kurigram' },
  { id: 'kurigram-phulbari', bn: 'ফুলবাড়ী', en: 'Phulbari', district: 'kurigram' },
  { id: 'kurigram-rajarhat', bn: 'রাজারহাট', en: 'Rajarhat', district: 'kurigram' },
  { id: 'kurigram-ulipur', bn: 'উলিপুর', en: 'Ulipur', district: 'kurigram' },
  { id: 'kurigram-chilmari', bn: 'চিলমারী', en: 'Chilmari', district: 'kurigram' },
  { id: 'kurigram-rowmari', bn: 'রৌমারী', en: 'Rowmari', district: 'kurigram' },
  { id: 'kurigram-charrajibpur', bn: 'চর রাজিবপুর', en: 'Charrajibpur', district: 'kurigram' },

  // lalmonirhat, 5
  { id: 'lalmonirhat-lalmonirhat-sadar', bn: 'লালমনিরহাট সদর', en: 'Lalmonirhat Sadar', district: 'lalmonirhat' },
  { id: 'lalmonirhat-kaliganj', bn: 'কালীগঞ্জ', en: 'Kaliganj', district: 'lalmonirhat' },
  { id: 'lalmonirhat-hatibandha', bn: 'হাতীবান্ধা', en: 'Hatibandha', district: 'lalmonirhat' },
  { id: 'lalmonirhat-patgram', bn: 'পাটগ্রাম', en: 'Patgram', district: 'lalmonirhat' },
  { id: 'lalmonirhat-aditmari', bn: 'আদিতমারী', en: 'Aditmari', district: 'lalmonirhat' },

  // nilphamari, 6
  { id: 'nilphamari-syedpur', bn: 'সৈয়দপুর', en: 'Syedpur', district: 'nilphamari' },
  { id: 'nilphamari-domar', bn: 'ডোমার', en: 'Domar', district: 'nilphamari' },
  { id: 'nilphamari-dimla', bn: 'ডিমলা', en: 'Dimla', district: 'nilphamari' },
  { id: 'nilphamari-jaldhaka', bn: 'জলঢাকা', en: 'Jaldhaka', district: 'nilphamari' },
  { id: 'nilphamari-kishorganj', bn: 'কিশোরগঞ্জ', en: 'Kishorganj', district: 'nilphamari' },
  { id: 'nilphamari-nilphamari-sadar', bn: 'নীলফামারী সদর', en: 'Nilphamari Sadar', district: 'nilphamari' },

  // panchagarh, 5
  { id: 'panchagarh-panchagarh-sadar', bn: 'পঞ্চগড় সদর', en: 'Panchagarh Sadar', district: 'panchagarh' },
  { id: 'panchagarh-debiganj', bn: 'দেবীগঞ্জ', en: 'Debiganj', district: 'panchagarh' },
  { id: 'panchagarh-boda', bn: 'বোদা', en: 'Boda', district: 'panchagarh' },
  { id: 'panchagarh-atwari', bn: 'আটোয়ারী', en: 'Atwari', district: 'panchagarh' },
  { id: 'panchagarh-tetulia', bn: 'তেতুলিয়া', en: 'Tetulia', district: 'panchagarh' },

  // rangpur, 8
  { id: 'rangpur-rangpur-sadar', bn: 'রংপুর সদর', en: 'Rangpur Sadar', district: 'rangpur' },
  { id: 'rangpur-gangachara', bn: 'গংগাচড়া', en: 'Gangachara', district: 'rangpur' },
  { id: 'rangpur-taragonj', bn: 'তারাগঞ্জ', en: 'Taragonj', district: 'rangpur' },
  { id: 'rangpur-badargonj', bn: 'বদরগঞ্জ', en: 'Badargonj', district: 'rangpur' },
  { id: 'rangpur-mithapukur', bn: 'মিঠাপুকুর', en: 'Mithapukur', district: 'rangpur' },
  { id: 'rangpur-pirgonj', bn: 'পীরগঞ্জ', en: 'Pirgonj', district: 'rangpur' },
  { id: 'rangpur-kaunia', bn: 'কাউনিয়া', en: 'Kaunia', district: 'rangpur' },
  { id: 'rangpur-pirgacha', bn: 'পীরগাছা', en: 'Pirgacha', district: 'rangpur' },

  // thakurgaon, 5
  { id: 'thakurgaon-thakurgaon-sadar', bn: 'ঠাকুরগাঁও সদর', en: 'Thakurgaon Sadar', district: 'thakurgaon' },
  { id: 'thakurgaon-pirganj', bn: 'পীরগঞ্জ', en: 'Pirganj', district: 'thakurgaon' },
  { id: 'thakurgaon-ranisankail', bn: 'রাণীশংকৈল', en: 'Ranisankail', district: 'thakurgaon' },
  { id: 'thakurgaon-haripur', bn: 'হরিপুর', en: 'Haripur', district: 'thakurgaon' },
  { id: 'thakurgaon-baliadangi', bn: 'বালিয়াডাঙ্গী', en: 'Baliadangi', district: 'thakurgaon' },

  // jamalpur, 7
  { id: 'jamalpur-jamalpur-sadar', bn: 'জামালপুর সদর', en: 'Jamalpur Sadar', district: 'jamalpur' },
  { id: 'jamalpur-melandah', bn: 'মেলান্দহ', en: 'Melandah', district: 'jamalpur' },
  { id: 'jamalpur-islampur', bn: 'ইসলামপুর', en: 'Islampur', district: 'jamalpur' },
  { id: 'jamalpur-dewangonj', bn: 'দেওয়ানগঞ্জ', en: 'Dewangonj', district: 'jamalpur' },
  { id: 'jamalpur-sarishabari', bn: 'সরিষাবাড়ী', en: 'Sarishabari', district: 'jamalpur' },
  { id: 'jamalpur-madarganj', bn: 'মাদারগঞ্জ', en: 'Madarganj', district: 'jamalpur' },
  { id: 'jamalpur-bokshiganj', bn: 'বকশীগঞ্জ', en: 'Bokshiganj', district: 'jamalpur' },

  // mymensingh, 13
  { id: 'mymensingh-fulbaria', bn: 'ফুলবাড়ীয়া', en: 'Fulbaria', district: 'mymensingh' },
  { id: 'mymensingh-trishal', bn: 'ত্রিশাল', en: 'Trishal', district: 'mymensingh' },
  { id: 'mymensingh-bhaluka', bn: 'ভালুকা', en: 'Bhaluka', district: 'mymensingh' },
  { id: 'mymensingh-muktagacha', bn: 'মুক্তাগাছা', en: 'Muktagacha', district: 'mymensingh' },
  { id: 'mymensingh-mymensingh-sadar', bn: 'ময়মনসিংহ সদর', en: 'Mymensingh Sadar', district: 'mymensingh' },
  { id: 'mymensingh-dhobaura', bn: 'ধোবাউড়া', en: 'Dhobaura', district: 'mymensingh' },
  { id: 'mymensingh-phulpur', bn: 'ফুলপুর', en: 'Phulpur', district: 'mymensingh' },
  { id: 'mymensingh-haluaghat', bn: 'হালুয়াঘাট', en: 'Haluaghat', district: 'mymensingh' },
  { id: 'mymensingh-gouripur', bn: 'গৌরীপুর', en: 'Gouripur', district: 'mymensingh' },
  { id: 'mymensingh-gafargaon', bn: 'গফরগাঁও', en: 'Gafargaon', district: 'mymensingh' },
  { id: 'mymensingh-iswarganj', bn: 'ঈশ্বরগঞ্জ', en: 'Iswarganj', district: 'mymensingh' },
  { id: 'mymensingh-nandail', bn: 'নান্দাইল', en: 'Nandail', district: 'mymensingh' },
  { id: 'mymensingh-tarakanda', bn: 'তারাকান্দা', en: 'Tarakanda', district: 'mymensingh' },

  // netrokona, 10
  { id: 'netrokona-barhatta', bn: 'বারহাট্টা', en: 'Barhatta', district: 'netrokona' },
  { id: 'netrokona-durgapur', bn: 'দুর্গাপুর', en: 'Durgapur', district: 'netrokona' },
  { id: 'netrokona-kendua', bn: 'কেন্দুয়া', en: 'Kendua', district: 'netrokona' },
  { id: 'netrokona-atpara', bn: 'আটপাড়া', en: 'Atpara', district: 'netrokona' },
  { id: 'netrokona-madan', bn: 'মদন', en: 'Madan', district: 'netrokona' },
  { id: 'netrokona-khaliajuri', bn: 'খালিয়াজুরী', en: 'Khaliajuri', district: 'netrokona' },
  { id: 'netrokona-kalmakanda', bn: 'কলমাকান্দা', en: 'Kalmakanda', district: 'netrokona' },
  { id: 'netrokona-mohongonj', bn: 'মোহনগঞ্জ', en: 'Mohongonj', district: 'netrokona' },
  { id: 'netrokona-purbadhala', bn: 'পূর্বধলা', en: 'Purbadhala', district: 'netrokona' },
  { id: 'netrokona-netrokona-sadar', bn: 'নেত্রকোণা সদর', en: 'Netrokona Sadar', district: 'netrokona' },

  // sherpur, 5
  { id: 'sherpur-sherpur-sadar', bn: 'শেরপুর সদর', en: 'Sherpur Sadar', district: 'sherpur' },
  { id: 'sherpur-nalitabari', bn: 'নালিতাবাড়ী', en: 'Nalitabari', district: 'sherpur' },
  { id: 'sherpur-sreebordi', bn: 'শ্রীবরদী', en: 'Sreebordi', district: 'sherpur' },
  { id: 'sherpur-nokla', bn: 'নকলা', en: 'Nokla', district: 'sherpur' },
  { id: 'sherpur-jhenaigati', bn: 'ঝিনাইগাতী', en: 'Jhenaigati', district: 'sherpur' },
]

const BY_ID: Map<string, Upazila> = new Map(UPAZILAS.map(u => [u.id, u]))
const BY_DISTRICT: Map<string, Upazila[]> = UPAZILAS.reduce((m, u) => {
  const list = m.get(u.district)
  if (list) list.push(u)
  else m.set(u.district, [u])
  return m
}, new Map<string, Upazila[]>())

/** Takes untrusted input (a form field, a URL segment), so no id is assumed valid. */
export const upazilaById = (id: string): Upazila | undefined => BY_ID.get(id)

export const upazilasIn = (districtId: string): Upazila[] => BY_DISTRICT.get(districtId) ?? []

export const UPAZILA_IDS: readonly string[] = UPAZILAS.map(u => u.id)

/**
 * What to print for a stored upazila value.
 *
 * Rows filed before this registry existed hold whatever the reporter typed, and
 * those must keep rendering: dropping them would silently blank the location on
 * every complaint filed up to now. An unknown value is shown as written.
 */
export function upazilaLabel(value: string | null | undefined, lang: 'bn' | 'en'): string | null {
  if (!value) return null
  const u = BY_ID.get(value)
  if (!u) return value
  return lang === 'bn' ? u.bn : u.en
}
