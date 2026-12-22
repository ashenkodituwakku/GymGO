/**
 * Expo's own Babel settings, with one difference on the web. Every animation's
 * code is also written into the app as text, which is how a phone app sends it
 * to its animation thread. A browser never reads that text, and it made the
 * first download 340 KB bigger (55 KB compressed), so there it's left out.
 */

// Expo brings the preset with it: found from there, as pnpm doesn't put it here.
const preset = require.resolve('babel-preset-expo', { paths: [require.resolve('expo/package.json')] });

module.exports = function (api) {
  const web = api.caller((caller) => caller?.platform === 'web');
  if (!web) return { presets: [preset] };
  return {
    presets: [[preset, { worklets: false, reanimated: false }]],
    plugins: [['react-native-worklets/plugin', { omitNativeOnlyData: true, disableSourceMaps: true }]],
  };
};
