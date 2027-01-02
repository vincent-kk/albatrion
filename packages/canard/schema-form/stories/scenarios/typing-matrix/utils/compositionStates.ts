/** Compatibility jamo as Korean keyboards display the 19 initial consonants. */
const initials = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';

/**
 * Compose each Hangul syllable incrementally inside one CDP preedit.
 * @param text - The final text, with Korean syllables in NFC.
 * @returns Cumulative drafts including each initial, open syllable and coda.
 */
export function compositionStates(text: string): readonly string[] {
  const drafts: string[] = [];
  let prefix = '';
  for (const character of text) {
    const syllableIndex = character.codePointAt(0)! - 0xac00;
    if (syllableIndex >= 0 && syllableIndex < 11172) {
      drafts.push(prefix + initials[Math.floor(syllableIndex / 588)]);
      const codaIndex = syllableIndex % 28;
      if (codaIndex)
        drafts.push(
          prefix + String.fromCodePoint(0xac00 + syllableIndex - codaIndex),
        );
    }
    prefix += character;
    drafts.push(prefix);
  }
  return drafts;
}
