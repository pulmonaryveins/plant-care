const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite on web runs SQLite as WebAssembly.
if (!config.resolver.assetExts.includes('wasm')) config.resolver.assetExts.push('wasm');

// SQLite on web needs SharedArrayBuffer, which needs cross-origin isolation.
// `require-corp` (not `credentialless`) because Safari only supports require-corp.
// Production serves the same headers from vercel.json.
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const inner = enhance ? enhance(middleware, server) : middleware;
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return inner(req, res, next);
  };
};

module.exports = config;
