import type { ServiceItem } from '@/shared/types/domain';

const SYNONYM_MAP: Array<{ keywords: string[]; aliases: string[] }> = [
  { keywords: ['tea'], aliases: ['chai', 'chay', 'चाय', 'masala chai', 'garam chai'] },
  { keywords: ['green tea'], aliases: ['hari chai', 'ग्रीन टी', 'herbal tea'] },
  { keywords: ['coffee'], aliases: ['koffee', 'kafi', 'कॉफी', 'कॉफ़ी'] },
  { keywords: ['milk'], aliases: ['doodh', 'dudh', 'दूध', 'garam doodh'] },
  {
    keywords: ['water', 'drinking water', 'mineral water'],
    aliases: ['paani', 'pani', 'jal', 'bisleri', 'botal', 'bottle', 'पानी', 'पीने का पानी', 'बोतल'],
  },
  { keywords: ['hot water'], aliases: ['garam paani', 'garam pani', 'गर्म पानी', 'warm water'] },
  { keywords: ['ice'], aliases: ['baraf', 'barf', 'बर्फ', 'thanda'] },
  {
    keywords: ['towel'],
    aliases: ['tauliya', 'toliya', 'tawliya', 'gamcha', 'तौलिया', 'गमछा'],
  },
  { keywords: ['bathrobe'], aliases: ['robe', 'kapda', 'बाथरोब'] },
  { keywords: ['bedsheet'], aliases: ['chadar', 'chaddar', 'bed sheet', 'चादर'] },
  { keywords: ['pillow'], aliases: ['takiya', 'takia', 'sirhana', 'तकिया'] },
  { keywords: ['blanket'], aliases: ['kambal', 'razai', 'कंबल', 'रजाई'] },
  { keywords: ['mattress'], aliases: ['gadda', 'bistar', 'extra bed', 'गद्दा', 'बिस्तर'] },
  {
    keywords: ['cleaning', 'dusting', 'dustbin'],
    aliases: [
      'safai', 'saaf', 'jhadu', 'pocha', 'kachra', 'kuda', 'dhul', 'washroom', 'latrine',
      'सफाई', 'साफ', 'झाड़ू', 'पोंछा', 'कचरा', 'धूल',
    ],
  },
  { keywords: ['bed making'], aliases: ['bistar', 'bed', 'बिस्तर'] },
  { keywords: ['freshening'], aliases: ['khushbu', 'spray', 'perfume', 'freshener', 'खुशबू'] },
  { keywords: ['soap'], aliases: ['sabun', 'साबुन'] },
  { keywords: ['shampoo'], aliases: ['baal', 'शैम्पू'] },
  { keywords: ['dental'], aliases: ['brush', 'toothpaste', 'paste', 'manjan', 'दांत', 'ब्रश', 'पेस्ट'] },
  { keywords: ['shaving'], aliases: ['dadhi', 'razor', 'blade', 'दाढ़ी', 'शेविंग'] },
  { keywords: ['hair dryer'], aliases: ['dryer', 'baal sukhane', 'ड्रायर'] },
  { keywords: ['toilet paper'], aliases: ['tissue', 'paper', 'टिशू', 'पेपर'] },
  { keywords: ['slippers'], aliases: ['chappal', 'sandal', 'चप्पल'] },
  { keywords: ['hangers'], aliases: ['hanger', 'kapde tangne', 'हैंगर'] },
  { keywords: ['iron', 'ironing'], aliases: ['istri', 'press', 'kapde press', 'इस्त्री', 'प्रेस'] },
  { keywords: ['chair'], aliases: ['kursi', 'कुर्सी'] },
  { keywords: ['table'], aliases: ['mej', 'mez', 'मेज़', 'टेबल'] },
  { keywords: ['adapter', 'charger'], aliases: ['plug', 'charging', 'pin', 'चार्जर', 'एडाप्टर'] },
  { keywords: ['trash bag'], aliases: ['thaili', 'panni', 'polythene', 'kachra', 'थैली'] },
  { keywords: ['ac'], aliases: ['cooling', 'thanda', 'hawa', 'air conditioner', 'एसी', 'ठंडा'] },
  { keywords: ['tv'], aliases: ['television', 'remote', 'channel', 'टीवी', 'रिमोट'] },
  { keywords: ['wi-fi', 'wifi'], aliases: ['internet', 'net', 'network', 'password', 'वाईफाई', 'नेट'] },
  { keywords: ['light'], aliases: ['bulb', 'batti', 'roshni', 'bijli', 'लाइट', 'बत्ती', 'बल्ब'] },
  { keywords: ['fan'], aliases: ['pankha', 'पंखा'] },
  { keywords: ['plumbing'], aliases: ['nal', 'pipe', 'sink', 'leak', 'नल', 'पाइप'] },
  { keywords: ['door lock'], aliases: ['darwaza', 'tala', 'chabi', 'lock', 'दरवाजा', 'ताला', 'चाबी'] },
  { keywords: ['electrical'], aliases: ['bijli', 'switch', 'socket', 'current', 'बिजली', 'स्विच'] },
  { keywords: ['wake-up', 'wake up'], aliases: ['alarm', 'utha', 'jagana', 'subah', 'उठाना', 'अलार्म'] },
  { keywords: ['luggage'], aliases: ['saman', 'bag', 'suitcase', 'सामान', 'बैग'] },
  {
    keywords: ['decoration', 'birthday', 'anniversary'],
    aliases: ['sajawat', 'janamdin', 'shadi', 'phool', 'सजावट', 'जन्मदिन'],
  },
  { keywords: ['taxi', 'cab', 'travel'], aliases: ['gaadi', 'car', 'auto', 'टैक्सी', 'गाड़ी', 'कार'] },
  { keywords: ['laundry'], aliases: ['kapde dhone', 'dhulai', 'dhobi', 'कपड़े', 'लॉन्ड्री'] },
  { keywords: ['doctor'], aliases: ['dawai', 'tabiyat', 'bimar', 'medicine', 'डॉक्टर', 'दवाई'] },
  {
    keywords: ['reception', 'checkout', 'check-in', 'room change', 'manager'],
    aliases: ['front desk', 'counter', 'kamra badalna', 'late', 'रिसेप्शन', 'मैनेजर'],
  },
];

export function matchesServiceQuery(
  service: Pick<ServiceItem, 'name' | 'description'>,
  rawQuery: string,
  categoryName?: string
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const name = service.name.toLowerCase();
  const desc = service.description?.toLowerCase() ?? '';
  const cat = categoryName?.toLowerCase() ?? '';

  if (name.includes(q) || desc.includes(q) || cat.includes(q)) {
    return true;
  }

  for (const entry of SYNONYM_MAP) {
    const serviceMatchesKeyword = entry.keywords.some((kw) => name.includes(kw));
    if (!serviceMatchesKeyword) continue;

    if (entry.aliases.some((alias) => alias.includes(q) || q.includes(alias))) {
      return true;
    }
  }

  return false;
}
