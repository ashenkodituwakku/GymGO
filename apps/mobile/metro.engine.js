/**
 * Expo's own transformer, with two files of the rep counter's engine
 * (@mediapipe/tasks-vision) seen to first. One has `import(address)` in it,
 * for loading itself from an address given as it runs: Metro refuses to
 * bundle that, and GymGO never uses it (src/components/repEyes.ts hands the
 * engine its parts), so it's taken out. The other is an old-style script that
 * breaks as a module, so it's carried as text and run as the script it is.
 */

// Expo's, found from Expo: this app doesn't depend on it by name.
const expo = require(require.resolve('@expo/metro-config/build/babel-transformer', { paths: [require.resolve('expo/metro-config')] }));

const LOADS_ITSELF = 'import(t.toString())';

module.exports = {
  ...expo,
  transform(given) {
    if (/tasks-vision[\\/]wasm[\\/]vision_wasm_internal\.js$/.test(given.filename)) return expo.transform({ ...given, src: `module.exports = ${JSON.stringify(given.src)};` });
    if (!/tasks-vision[\\/]vision_bundle\.[cm]js$/.test(given.filename)) return expo.transform(given);
    if (!given.src.includes(LOADS_ITSELF)) throw new Error('The rep counter’s engine has changed: look for its import() again (metro.engine.js).');
    return expo.transform({ ...given, src: given.src.replace(LOADS_ITSELF, 'Promise.reject(new Error("Not in GymGO"))') });
  },
};
