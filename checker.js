const ANSWER_STOP_WORDS = new Set([
  'и',
  'а',
  'но',
  'или',
  'то',
  'же',
  'ли',
  'бы',
  'тоже',
  'также',
  'еще',
  'уже',
  'как',
  'что',
  'это',
  'этот',
  'эта',
  'этого',
  'этой',
  'этим',
  'этом',
  'для',
  'при',
  'если',
  'тогда',
  'когда',
  'где',
  'какой',
  'какая',
  'какое',
  'какие',
  'который',
  'которая',
  'которое',
  'которые',
  'с',
  'по',
  'от',
  'до',
  'через',
  'между',
  'над',
  'под',
  'за',
  'без',
  'о',
  'об',
  'во',
  'в',
  'на',
  'из',
  'к',
  'у',
  'относительно',
  'согласно',
  'соответственно',
  'имеет',
  'иметь',
  'быть',
  'есть',
  'является',
  'являются',
  'может',
  'можно',
  'нужно',
  'должен',
  'должна',
  'должны',
  'его',
  'ее',
  'их',
  'него',
  'нее',
  'нему',
  'ним',
  'них',
  'ему',
  'ей',
  'либо',
]);
const RUSSIAN_ENDINGS = [
  'ами',
  'ями',
  'иями',
  'иям',
  'ого',
  'его',
  'ому',
  'ему',
  'ией',
  'ая',
  'яя',
  'ое',
  'ее',
  'ые',
  'ие',
  'ых',
  'их',
  'ый',
  'ий',
  'ой',
  'ей',
  'ах',
  'ях',
  'ов',
  'ев',
  'ам',
  'ям',
  'ом',
  'ем',
  'им',
  'ым',
  'ими',
  'ыми',
  'ия',
  'ию',
  'ием',
  'ии',
  'ий',
  'а',
  'я',
  'у',
  'ю',
  'ы',
  'и',
  'о',
  'е',
  'ь',
  'ет',
  'ют',
  'ешь',
  'ете',
  'ли',
  'ла',
  'ло',
  'ть',
  'ти',
  'чь',
].sort((a, b) => b.length - a.length);
function russianStem(word) {
  for (const ending of RUSSIAN_ENDINGS) {
    if (word.endsWith(ending) && word.length - ending.length >= 4) {
      return word.slice(0, -ending.length).replace(/нн$/u, 'н');
    }
  }
  return word.replace(/нн$/u, 'н');
}
const ANSWER_SYNONYM_GROUPS = [
  ['определитель', 'детерминант'],
  ['нуль', 'ноль', 'нулевой', 'нуля', 'нолю', 'нолем'],
  ['равный', 'равны', 'равные', 'равенство'],
  ['сонаправлен', 'сонаправлены', 'сонаправленный'],
  ['противоположный', 'противоположны', 'противоположно'],
  ['начало', 'начальная', 'начальной'],
  ['конец', 'конечная', 'конечной'],
  ['ортогональный', 'ортогональность', 'ортогональны'],
];
const ANSWER_SYNONYMS = new Map();
for (const group of ANSWER_SYNONYM_GROUPS) {
  for (const form of group) {
    ANSWER_SYNONYMS.set(form, group[0]);
    ANSWER_SYNONYMS.set(russianStem(form), group[0]);
  }
}
const ANSWER_PHRASE_REPLACEMENTS = [
  [
    /(^|[\s(,.;:!?])одинаково\s+направлен[a-zа-я]*(?=$|[\s(,.;:!?])/giu,
    '$1сонаправлен направление',
  ],
  [
    /(^|[\s(,.;:!?])противоположно\s+направлен[a-zа-я]*(?=$|[\s(,.;:!?])/giu,
    '$1противоположный направление',
  ],
];
function normalizeAnswerPhrases(value) {
  let text = String(value).toLowerCase().replace(/ё/g, 'е');
  for (const [pattern, replacement] of ANSWER_PHRASE_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }
  return text;
}
function canonicalAnswerTerm(word) {
  const direct = ANSWER_SYNONYMS.get(word);
  if (direct) return direct;
  const stem = russianStem(word);
  return ANSWER_SYNONYMS.get(stem) || stem;
}
function answerTerms(value) {
  const words = normalizeAnswerPhrases(value).match(/[a-zа-я0-9]+/giu) || [];
  const terms = [];
  const seen = new Set();
  for (const word of words) {
    if (ANSWER_STOP_WORDS.has(word) || (word.length < 3 && !/^[a-z]$/i.test(word))) continue;
    const canonical = canonicalAnswerTerm(word);
    if (seen.has(canonical)) continue;
    seen.add(canonical);
    terms.push(word);
  }
  return terms;
}
function answerTermFound(answerWords, term) {
  const canonical = canonicalAnswerTerm(term);
  return answerWords.some((word) => canonicalAnswerTerm(word) === canonical);
}
function compareAnswerWithNotes(answer, q) {
  const referenceTerms = answerTerms(q.note || q.plan || q.theory || '');
  const answerWords = answerTerms(answer);
  const matched = referenceTerms.filter((term) => answerTermFound(answerWords, term));
  const missing = referenceTerms.filter((term) => !answerTermFound(answerWords, term));
  return {
    matched,
    missing,
    total: referenceTerms.length,
    coverage: referenceTerms.length
      ? Math.round((matched.length / referenceTerms.length) * 100)
      : 0,
  };
}
