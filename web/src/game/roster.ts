/** Teams, opponents and ranks. The players themselves are in players.ts. */
import { BADMINTON, FIELD } from './players'
import { save } from './save'
import type { Named, Rival, SportId } from './types'

/* team-mates and rival players: names shown in cricket and football */
const SQUAD: [bn: string, en: string][][] = [
  [
    ['বল হারানো বাবু', 'Bol Harano Babu'],
    ['চাপাবাজ রফিক', 'Chapabaj Rafiq'],
    ['ঘুম কাতুরে মন্টু', 'Ghum Kature Montu'],
    ['লুঙ্গি লতিফ', 'Lungi Latif'],
    ['ডাইভ মারা দুলাল', 'Dive Mara Dulal'],
    ['পান্তা পলাশ', 'Panta Polash'],
    ['ওভারটেক অপু', 'Overtake Opu'],
    ['চিকনা চঞ্চল', 'Chikna Chonchol'],
    ['সিঙ্গারা সেলিম', 'Singara Selim'],
    ['নেটওয়ার্ক নাই নয়ন', 'Network Nai Noyon'],
  ],
  [
    ['কোচিং ফাঁকি কামাল', 'Coaching Faki Kamal'],
    ['মুড়ি মাখা মিজান', 'Muri Makha Mizan'],
    ['বাকির খাতা বশির', 'Bakir Khata Boshir'],
    ['হুদাই চিল্লায় হাবিব', 'Hudai Chillay Habib'],
    ['জুতা ছেঁড়া জুয়েল', 'Juta Chera Jewel'],
    ['টেনশন টিটু', 'Tension Titu'],
    ['ফ্রি ফায়ার ফাহিম', 'Free Fire Fahim'],
    ['গ্যাস্ট্রিক গফুর', 'Gastric Gofur'],
    ['আম্পায়ার মানি না আলম', 'Umpire Mani Na Alam'],
    ['রিকশা রাজু', 'Rickshaw Raju'],
    ['বিস্কুট বাদল', 'Biscuit Badal'],
    ['ওয়াইফাই ওয়াসিম', 'Wifi Wasim'],
    ['পরোটা পারভেজ', 'Porota Parvez'],
    ['লেট লতিফুর', 'Late Latifur'],
    ['মশারি মনির', 'Moshari Monir'],
    ['হাফ টিকিট হাসান', 'Half Ticket Hasan'],
    ['ধার করা ধ্রুব', 'Dhar Kora Dhrubo'],
    ['রিচার্জ রুবেল', 'Recharge Rubel'],
    ['কাঁচা মরিচ কবির', 'Kacha Morich Kabir'],
    ['ছাতা মাথায় ছগির', 'Chata Mathay Sogir'],
    ['আলু ভর্তা আলমগীর', 'Alu Bhorta Alamgir'],
    ['ঢিলা ঢালা ঢালী', 'Dhila Dhala Dhali'],
    ['নাস্তা নাসিম', 'Nasta Nasim'],
  ],
]
/** `offset` is the rival team's number, so each team fields its own mix of names. */
export const squadName = (team: number, i: number, offset = 0) =>
  SQUAD[team][(i + offset * 7) % SQUAD[team].length][save.lang === 'bn' ? 0 : 1]

/** Rivals in order: the first is the easiest and the last is the hardest. */
const ladder = (list: Omit<Rival, 'no' | 'lvl'>[]): Rival[] =>
  list.map((rival, i) => ({ ...rival, no: i, lvl: 0.3 + (i / (list.length - 1)) * 0.68 }))

const RIVALS = {
  badminton: ladder(BADMINTON),
  team: ladder([
    { bn: 'কোট্টাপাড়া একাদশ', en: 'Kottapara Ekadosh', tagBn: 'নতুন দল', tagEn: 'A brand-new team', kit: 0x4d88c4 },
    { bn: 'সুনামি বয়েজ', en: 'Tsunami Boyez', tagBn: 'ঢেউয়ের মতো আসে', tagEn: 'They come in waves', kit: 0x1fa3b8 },
    {
      bn: 'লেট লতিফ স্পোর্টিং',
      en: 'Late Latif Sporting',
      tagBn: 'মাঠে আসে দেরিতে',
      tagEn: 'Never on time',
      kit: 0x9aa04a,
    },
    {
      bn: 'বিরিয়ানি ব্রাদার্স',
      en: 'Biriyani Brothers',
      tagBn: 'খেলা শেষে দাওয়াত',
      tagEn: 'Here for the feast',
      kit: 0xf07b2c,
    },
    {
      bn: 'মশার কামড় ইউনাইটেড',
      en: 'Moshar Kamor United',
      tagBn: 'ছোট কিন্তু জ্বালায়',
      tagEn: 'Small but annoying',
      kit: 0x6d7480,
    },
    {
      bn: 'হুদাই লাফাই একাদশ',
      en: 'Hudai Lafai Ekadosh',
      tagBn: 'লাফায় বেশি, খেলেও ভালো',
      tagEn: 'Jump first, think later',
      kit: 0x7a55c8,
    },
    {
      bn: 'টং দোকান টাইগার্স',
      en: 'Tong Dokan Tigers',
      tagBn: 'চা খেয়ে মাঠে নামে',
      tagEn: 'Powered by tea',
      kit: 0xe0a21a,
    },
    {
      bn: 'ফাঁকিবাজ ফাইটার্স',
      en: 'Fakibaj Fighters',
      tagBn: 'পড়ায় ফাঁকি, খেলায় না',
      tagEn: 'Skip class, not matches',
      kit: 0xd8568f,
    },
    {
      bn: 'লোডশেডিং ওয়ারিয়র্স',
      en: 'Loadshedding Warriors',
      tagBn: 'অন্ধকারেও দেখে',
      tagEn: 'They see in the dark',
      kit: 0x2b2f3a,
    },
    {
      bn: 'বয়স কম রক্ত গরম একাদশ',
      en: 'Boyosh Kom Rokto Gorom Ekadosh',
      tagBn: 'গতবারের চ্যাম্পিয়ন',
      tagEn: 'Defending champions',
      kit: 0xf2ead6,
    },
  ]),
}
export const rivalsFor = (sport: SportId) => (sport === 'badminton' ? RIVALS.badminton : RIVALS.team)
/** Skill Dash Luppu comes first; the others follow in badminton order. */
const SHUTTLERS = [...BADMINTON].sort((a, b) => Number(b === FIELD[0]) - Number(a === FIELD[0]))
export const heroesFor = (sport: SportId) => (sport === 'badminton' ? SHUTTLERS : FIELD)
export const currentHero = (sport: SportId) => heroesFor(sport).find((h) => h.id === save.hero) ?? FIELD[0]

/** When both sides pick the same person, the opponent wears another colour. */
export const rivalLook = (rival: Rival) =>
  rival.look && rival.id === currentHero('badminton').id
    ? { ...rival.look, shirt: 0xf4e3c0, stripe: 0xe8304f, muffler: 0x24303a }
    : rival.look

/** The difficulty you chose for this opponent, or the opponent's own level. */
export const levelOf = (sport: SportId, rival: Rival) => save.level[sport][rival.no] ?? rival.lvl
/** Beating an opponent opens the next one. This also covers progress from before the list grew. */
export const openCount = (sport: SportId) =>
  Math.min(rivalsFor(sport).length, Math.max(save.open[sport], save.beat[sport] + 1))
export const nameOf = (who: Named) => who[save.lang]
export const tagOf = (who: Named) => (save.lang === 'bn' ? who.tagBn : who.tagEn)

export const RANKS = [
  { from: 0, bn: 'নতুন মুখ', en: 'New face' },
  { from: 150, bn: 'গলির খেলোয়াড়', en: 'Lane player' },
  { from: 400, bn: 'পাড়ার তারকা', en: 'Para star' },
  { from: 800, bn: 'ওস্তাদ', en: 'Ustad' },
  { from: 1400, bn: 'পাড়ার চ্যাম্প', en: 'Para champ' },
]
