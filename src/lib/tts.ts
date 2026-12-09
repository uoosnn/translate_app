export function speakJapanese(text: string, rate = 0.95): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ja-JP";
    utterance.rate = Math.min(1.4, Math.max(0.6, rate));

    const voices = window.speechSynthesis.getVoices();
    const jaVoices = voices.filter((v) =>
      v.lang.toLowerCase().startsWith("ja")
    );
    const preferred =
      jaVoices.find((v) => /kyoko|otoya|google|natural|enhanced/i.test(v.name)) ||
      jaVoices[0];

    if (preferred) {
      utterance.voice = preferred;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
