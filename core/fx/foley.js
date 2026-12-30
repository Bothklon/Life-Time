// PaperCut Core fx: foley desk. The scene only says what happened ("paper.unfold"); a JSON map decides which sound that is. Throttled so a busy turn is not noise. An event with no entry in the map uses the fallback event, so "done.<action>" only needs entries where the sound differs.
export function createFoley({ play, map = {}, gap = 90, now = () => performance.now() }) {
  const last = new Map();
  return {
    emit(event, fallback = null) {
      const key = !Object.hasOwn(map, event) && fallback ? fallback : event;
      const cue = Object.hasOwn(map, key) ? map[key] : key;
      if (!cue) return false;
      const { sound, wait } = typeof cue === 'string' ? { sound: cue, wait: gap } : { wait: gap, ...cue }, t = now();
      if (t - (last.get(sound) ?? -Infinity) < wait) return false;
      last.set(sound, t);
      play(sound);
      return true;
    },
  };
}
