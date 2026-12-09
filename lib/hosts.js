const runtime = require('./runtime')

// The hosts that addons are resolved for when none are given.
module.exports = function defaultHosts(host = runtime.host) {
  if (host.startsWith('freertos-')) return [host]

  return [host, 'wasi-wasm32']
}
