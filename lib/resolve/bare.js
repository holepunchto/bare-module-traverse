const lex = require('bare-module-lexer')
const resolve = require('../resolve')
const runtime = require('../runtime')
const hostConditions = require('../conditions')

module.exports = function (entry, parentURL, opts = {}) {
  const {
    linked = false,
    host = runtime.host,
    hosts = defaultHosts(host),
    conditions: targets = []
  } = opts

  let directories = false
  let extensions
  let conditions = hostConditions(['bare', 'node'], hosts, targets)

  if (entry.type & lex.constants.ADDON) {
    extensions = linked ? [] : ['.bare', '.node']
    conditions = conditions.map((conditions) => ['addon', ...conditions])

    return resolve.addon(entry.specifier || '.', parentURL, {
      ...opts,
      extensions,
      conditions,
      hosts,
      linked
    })
  }

  if (entry.type & lex.constants.ASSET) {
    conditions = conditions.map((conditions) => ['asset', ...conditions])
    directories = true
  } else {
    extensions = [
      '.js',
      '.cjs',
      '.mjs',
      '.jsx',
      '.ts',
      '.cts',
      '.mts',
      '.tsx',
      '.json',
      '.bare',
      '.node'
    ]

    if (entry.type & lex.constants.REQUIRE) {
      conditions = conditions.map((conditions) => ['require', ...conditions])
    } else if (entry.type & lex.constants.IMPORT) {
      conditions = conditions.map((conditions) => ['import', ...conditions])
    }
  }

  return resolve.module(entry.specifier, parentURL, {
    ...opts,
    extensions,
    conditions,
    directories
  })
}

function defaultHosts(host) {
  if (host.startsWith('freertos-')) return [host]

  return [host, 'wasi-wasm32']
}
