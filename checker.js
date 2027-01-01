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
]);
function answerTerms(value) {
  const words =
    String(value)
      .toLowerCase()
      .replace(/ё/g, 'е')
      .match(/[a-zа-я0-9]+/giu) || [];
  return [
    ...new Set(
      words.filter(
        (word) => !ANSWER_STOP_WORDS.has(word) && (word.length >= 3 || /^[a-z]$/i.test(word)),
      ),
    ),
  ];
}
function answerTermFound(answerWords, term) {
  if (answerWords.includes(term)) return true;
  if (term.length < 5) return false;
  const stem = term.slice(0, 4);
  return answerWords.some((word) => word.length >= 4 && word.slice(0, 4) === stem);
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
