const Bundle = require('bare-bundle')
const { lookupPackageScope } = require('bare-module-resolve')
const lex = require('bare-module-lexer')
const MIME = require('bare-mime')
const hostParser = require('bare-host-parser')
const resolve = require('./lib/resolve')
const hostConditions = require('./lib/conditions')
const defaultHosts = require('./lib/hosts')
const errors = require('./lib/errors')

const constants = {
  SCRIPT: 1,
  MODULE: 2,
  JSON: 3,
  BUNDLE: 4,
  ADDON: 5,
  BINARY: 6,
  TEXT: 7
}

function defaultResolveModule(url) {
  return url
}

function defaultProbeModule() {
  return undefined
}

module.exports = exports = function traverse(
  entry,
  opts,
  readModule,
  listPrefix,
  probeModule,
  resolveModule
) {
  if (typeof opts === 'function') {
    resolveModule = probeModule
    probeModule = listPrefix
    listPrefix = readModule
    readModule = opts
    opts = {}
  }

  if (typeof resolveModule !== 'function') resolveModule = defaultResolveModule
  if (typeof probeModule !== 'function') probeModule = defaultProbeModule

  return {
    *[Symbol.iterator]() {
      const artifacts = opts.artifacts === false ? null : { addons: [], assets: [] }

      const visited = opts.visited || new Set()

      const queue = [exports.module(entry, null, {}, artifacts, visited, opts)]
      const deferred = []

      function* drive(generator) {
        let next = generator.next()

        while (next.done !== true) {
          const value = next.value

          if (value.module) {
            next = generator.next(readModule(value.module))
          } else if (value.probe) {
            next = generator.next(probeModule(value.probe))
          } else if (value.resolution) {
            next = generator.next(resolveModule(value.resolution))
          } else if (value.prefix) {
            const result = []

            if (typeof listPrefix === 'function') {
              const listed = listPrefix(value.prefix, value.expand)

              for (const url of listed) {
                result.push(url)
              }

              result.resolved = listed.resolved === true
            } else {
              if (readModule(value.prefix) !== null) {
                result.push(value.prefix)
              }
            }

            next = generator.next(result)
          } else if (value.links) {
            for (const link of value.links) yield* drive(link)

            next = generator.next()
          } else if (value.children) {
            if (value.deferred) deferred.push(value.children)
            else queue.push(value.children)

            next = generator.next()
          } else {
            yield value.dependency

            next = generator.next()
          }
        }
      }

      while (queue.length > 0 || deferred.length > 0) {
        yield* drive(queue.length > 0 ? queue.shift() : deferred.shift())
      }

      return artifacts
    },

    async *[Symbol.asyncIterator]() {
      const artifacts = opts.artifacts === false ? null : { addons: [], assets: [] }

      const visited = opts.visited || new Set()

      const queue = [exports.module(entry, null, {}, artifacts, visited, opts)]
      const deferred = []

      async function* drive(generator) {
        let next = generator.next()

        while (next.done !== true) {
          const value = next.value

          if (value.module) {
            next = generator.next(await readModule(value.module))
          } else if (value.probe) {
            next = generator.next(await probeModule(value.probe))
          } else if (value.resolution) {
            next = generator.next(await resolveModule(value.resolution))
          } else if (value.prefix) {
            const result = []

            if (typeof listPrefix === 'function') {
              const listed = listPrefix(value.prefix, value.expand)

              for await (const url of listed) {
                result.push(url)
              }

              result.resolved = listed.resolved === true
            } else {
              if ((await readModule(value.prefix)) !== null) {
                result.push(value.prefix)
              }
            }

            next = generator.next(result)
          } else if (value.links) {
            for (const link of value.links) yield* drive(link)

            next = generator.next()
          } else if (value.children) {
            if (value.deferred) deferred.push(value.children)
            else queue.push(value.children)

            next = generator.next()
          } else {
            yield value.dependency

            next = generator.next()
          }
        }
      }

      while (queue.length > 0 || deferred.length > 0) {
        yield* drive(queue.length > 0 ? queue.shift() : deferred.shift())
      }

      return artifacts
    }
  }
}

exports.constants = constants
exports.resolve = resolve

exports.alias = function alias(url, opts = {}) {
  const { aliases = null } = opts

  if (aliases === null) return url

  const match = url.pathname.match(/\.[a-z]+$/)

  if (match === null) return url

  const [extension] = match

  if (extension in aliases === false) return url

  url = new URL(url)

  url.pathname = url.pathname.slice(0, -extension.length) + aliases[extension]

  return url
}

exports.module = function* (url, source, attributes, artifacts, visited, opts = {}) {
  attributes = attributes || {}

  // The mount only applies to the module the traversal starts from.
  const { mount } = opts

  if (mount !== undefined) opts = { ...opts, mount: undefined }

  if (opts.contexts === undefined) opts = { ...opts, contexts: new Map() }
  if (opts.addonContexts === undefined) opts = { ...opts, addonContexts: new Map() }
  if (opts.resolvedImports === undefined) opts = { ...opts, resolvedImports: new Map() }
  if (opts.lexers === undefined) opts = { ...opts, lexers: new Map() }

  // The host and WASI attributes set the context that the addons of the module
  // and everything it imports load in. A graph is walked again for each context
  // it is imported under, even where it was visited before. The conditions of
  // the host are added to those that may be targeted, so that the order of the
  // conditions in a package still decides between them and the native ones.
  if (attributes.host !== undefined || attributes.wasi !== undefined) {
    const { addonHost = null, addonWASI = null } = opts

    const host = attributes.host === undefined ? addonHost : addonHostForAttribute(attributes.host)
    const wasi = attributes.wasi === undefined ? addonWASI : attributes.wasi

    if (host !== addonHost || wasi !== addonWASI) {
      opts = { ...opts, addonHost: host, addonWASI: wasi }

      if (host !== addonHost) {
        opts.conditions = withConditions(opts.conditions, hostParser.conditions(host))
      }

      visited = visitedFor(opts.contexts, host, wasi)
    }
  }

  const { resolutions = null, asset = false, probed, types } = opts

  if (visited.has(url.href)) {
    // An asset is only read for its bytes, so it doesn't care what type the
    // module is imported as elsewhere.
    if (asset === false && types !== undefined) {
      assertTypeAgrees(url, attributes, types.get(url.href), opts)
    }

    return false
  }

  visited.add(url.href)

  if (probed !== undefined) opts = { ...opts, probed: undefined }

  if (opts.packages === undefined) opts = { ...opts, packages: new Map() }
  if (opts.prefixes === undefined) opts = { ...opts, prefixes: new Map() }
  if (opts.types === undefined) opts = { ...opts, types: new Map() }

  const artifact =
    asset === true ||
    (moduleType(url, attributes, null, opts) === constants.ADDON && !isWebAssembly(url))

  if (source === null) {
    if (url.protocol === 'data:') {
      source = decodeDataURL(url)
    } else {
      const exists = probed !== undefined ? probed : artifact ? yield { probe: url } : undefined

      if (exists === false) {
        throw errors.MODULE_NOT_FOUND(`Cannot find module '${url.href}'`, url.href)
      }

      source = yield { module: url, artifact }

      if (exists !== true && source === null) {
        throw errors.MODULE_NOT_FOUND(`Cannot find module '${url.href}'`, url.href)
      }
    }
  }

  // A bundle declares its own artifacts, whether or not its imports have been
  // resolved before.
  if (
    asset === false &&
    artifacts !== null &&
    moduleType(url, attributes, null, opts) === constants.BUNDLE
  ) {
    addBundleArtifacts(source, mountFor(url, mount), artifacts)
  }

  // A module resolves its imports once, however many contexts it is loaded in,
  // so a context that reaches it after another walks what the other resolved.
  // The addons that are reached are then checked against the context.
  const resolved = opts.resolvedImports.get(url.href)

  const preresolved = resolved === undefined ? resolutions : { [url.href]: resolved }

  if (preresolved) {
    if (
      yield* exports.preresolved(url, source, attributes, preresolved, artifacts, visited, opts)
    ) {
      return true
    }
  }

  const imports = {}

  let info = null

  if (url.protocol !== 'data:') {
    const scope = yield* lookupPackage(url, opts)

    if (scope !== null) {
      info = scope.info

      imports['#package'] = scope.url.href

      yield {
        children: exports.package(scope.url, scope.source, artifacts, visited, opts),
        deferred: false
      }
    }
  }

  if (typeof attributes.imports === 'string') {
    const url = new URL(attributes.imports)

    const source = yield { module: url, artifact: false }

    if (source !== null) {
      opts = {
        ...opts,
        imports: mixinImports(opts.imports, JSON.parse(source), url)
      }
    }
  }

  const lexed =
    asset === false && isJavaScript(moduleType(url, attributes, info, opts)) ? lex(source) : null

  const moduleSyntax = lexed !== null && lexed.moduleSyntax

  const type = moduleType(url, attributes, info, opts, moduleSyntax)
  const naturalType = naturalModuleType(url, attributes, info, type, opts, moduleSyntax)

  if (asset === false) {
    opts.types.set(url.href, { type, asserted: attributes.type, info, moduleSyntax })
  }

  const lexer = { imports: [], exports: [] }

  if (asset === false) {
    if (lexed !== null) {
      yield* linkImports(url, lexed, imports, artifacts, lexer, visited, {
        ...opts,
        importType: 0
      })

      opts.lexers.set(url.href, lexed)
    } else if (type === constants.ADDON && artifacts !== null) {
      yield* exports.addons(url, artifacts, visited, opts)
    }
  }

  const compressed = compressImportsMap(imports)

  opts.resolvedImports.set(url.href, compressed)

  yield {
    dependency: withWASI(
      {
        url: exports.alias(url, opts),
        source,
        type,
        naturalType,
        imports: compressed,
        lexer
      },
      opts
    )
  }

  return true
}

exports.package = function* (url, source, artifacts, visited, opts = {}) {
  if (visited.has(url.href)) return false

  visited.add(url.href)

  if (source === null) {
    source = yield { module: url, artifact: false }

    if (source === null) return false
  }

  const info = JSON.parse(source)

  if (info) {
    yield {
      dependency: {
        url,
        source,
        type: constants.JSON,
        naturalType: constants.JSON,
        imports: {},
        lexer: { imports: [], exports: [] }
      }
    }

    if (info.assets && artifacts !== null) {
      yield {
        children: exports.assets(info.assets, url, artifacts, visited, opts),
        deferred: false
      }
    }

    return true
  }

  return false
}

exports.preresolved = function* (
  url,
  source,
  attributes,
  resolutions,
  artifacts,
  visited,
  opts = {}
) {
  const {
    builtinProtocol = 'builtin:',
    linkedProtocol = 'linked:',
    deferredProtocol = 'deferred:'
  } = opts

  const imports = resolutions[url.href]

  if (typeof imports !== 'object' || imports === null) return false

  attributes = attributes || {}

  const parentURL = url

  const { lexers = null } = opts

  // The resolutions map leaves out the import attributes, so they are read
  // from the source instead, unless another context already lexed it.
  const lexed =
    opts.asset !== true && isJavaScript(moduleType(url, attributes, null, opts))
      ? (lexers !== null && lexers.get(url.href)) || lex(source)
      : null

  let info = null

  // Only the addons of the hosts that the graph is traversed for are followed,
  // so that a bundle whose addons for other hosts were left out still loads.
  const addonConditions = hostConditions(
    ['addon', 'bare', 'node'],
    opts.addonHost ? [opts.addonHost] : opts.hosts || defaultHosts(opts.host),
    opts.conditions || []
  )

  for (const [specifier, entry] of Object.entries(imports)) {
    const stack = [{ entry, addon: false, asset: false }]

    while (stack.length > 0) {
      const { entry, addon, asset } = stack.pop()

      if (typeof entry === 'string') {
        const url = new URL(entry)

        if (specifier === '#package') {
          const scope = yield* readPackage(url, opts)

          if (scope !== null && info === null) info = scope.info

          yield {
            children: exports.package(
              url,
              scope === null ? null : scope.source,
              artifacts,
              visited,
              opts
            ),
            deferred: false
          }
        } else if (url.protocol === deferredProtocol) {
          continue
        } else if (url.protocol === builtinProtocol || url.protocol === linkedProtocol) {
          if (addon) {
            assertImportedAddonContext(url, imports, parentURL, opts)

            if (artifacts !== null) addURL(artifacts.addons, url)
          }
        } else if (asset) {
          if (artifacts !== null) {
            const expanded = yield* expandAsset(url, artifacts, visited, { ...opts, importType: 0 })

            // Nothing to expand is left for the module itself to report.
            if (expanded === undefined) {
              addURL(artifacts.assets, url)

              yield {
                children: exports.module(url, null, {}, artifacts, visited, {
                  ...opts,
                  asset: true,
                  importType: 0
                }),
                deferred: true
              }
            }
          }
        } else {
          if (addon) {
            assertImportedAddonContext(url, imports, parentURL, opts)

            if (artifacts !== null) addURL(artifacts.addons, url)
          }

          yield {
            children: exports.module(
              url,
              null,
              addon ? { type: 'addon' } : importAttributes(lexed, specifier, imports),
              artifacts,
              visited,
              {
                ...opts,
                importType: 0
              }
            ),
            deferred: false
          }
        }
      } else {
        const children = addon ? taken(entry, addonConditions) : Object.entries(entry)

        for (const [condition, child] of children) {
          stack.push({
            entry: child,
            addon: addon || condition === 'addon',
            asset: asset || condition === 'asset'
          })
        }
      }
    }
  }

  const moduleSyntax = lexed !== null && lexed.moduleSyntax

  const type = moduleType(url, attributes, info, opts, moduleSyntax)

  const lexer = { imports: [], exports: [] }

  if (lexed !== null && isJavaScript(type)) {
    lexer.imports = lexed.imports
    lexer.exports = lexed.exports
  }

  yield {
    dependency: withWASI(
      {
        url: exports.alias(url, opts),
        source,
        type,
        naturalType: naturalModuleType(url, attributes, info, type, opts, moduleSyntax),
        imports: compressImportsMap(imports),
        lexer
      },
      opts
    )
  }

  return true
}

exports.imports = function* (parentURL, source, imports, artifacts, lexer, visited, opts = {}) {
  yield* linkImports(parentURL, lex(source), imports, artifacts, lexer, visited, opts)
}

function* linkImports(parentURL, lexed, imports, artifacts, lexer, visited, opts) {
  lexer.exports = lexed.exports

  const links = []

  for (const entry of lexed.imports) {
    let specifier = entry.specifier
    let condition = 'default'

    if (entry.type & lex.constants.ADDON) {
      specifier = specifier || '.'
      condition = 'addon'
    } else if (entry.type & lex.constants.ASSET) {
      condition = 'asset'
    } else if (entry.type & lex.constants.REQUIRE) {
      condition = 'require'
    } else if (entry.type & lex.constants.IMPORT) {
      condition = 'import'
    }

    lexer.imports.push(entry)

    links.push(
      exports.link(entry, specifier, condition, parentURL, imports, artifacts, visited, opts)
    )
  }

  yield { links }
}

exports.link = function* (
  entry,
  specifier,
  condition,
  parentURL,
  imports,
  artifacts,
  visited,
  opts = {}
) {
  for (const name of ['imports', 'wasi']) {
    const specifier = entry.attributes[name]

    if (!specifier) continue

    yield* resolveImport(
      { type: 0, specifier, names: [], attributes: {}, position: [0, 0, 0] },
      specifier,
      'default',
      parentURL,
      imports,
      artifacts,
      visited,
      opts
    )
  }

  yield* resolveImport(entry, specifier, condition, parentURL, imports, artifacts, visited, opts)
}

function* resolveImport(entry, specifier, condition, parentURL, imports, artifacts, visited, opts) {
  const {
    resolve = exports.resolve.default,
    builtinProtocol = 'builtin:',
    linkedProtocol = 'linked:',
    deferredProtocol = 'deferred:',
    deferUnresolved = false,
    loadable = null
  } = opts

  const matchedConditions = []

  opts = { ...opts, matchedConditions }

  matchedConditions.push(condition)

  const resolver = resolve(
    entry,
    parentURL,
    condition === 'addon' && opts.addonHost ? { ...opts, hosts: [opts.addonHost] } : opts
  )
  const candidates = []

  // An addon resolved for several native hosts must resolve for each of them.
  // The conditions of a native resolution say which of them it covers.
  const native =
    condition === 'addon' && !opts.addonHost && Array.isArray(opts.hosts)
      ? opts.hosts.filter((host) => !isWebAssemblyHost(host))
      : []
  const covered = new Set()
  const missed = []
  const prefix = matchedConditions.length

  let fallback = null

  let next = resolver.next()
  let resolutions = 0

  while (next.done !== true) {
    const value = next.value

    if (value.package) {
      next = resolver.next(JSON.parse(yield { module: value.package, artifact: false }))
    } else {
      const url = value.resolution

      candidates.push(url)

      let resolved = false
      let resolution = url

      if (
        url.protocol === builtinProtocol ||
        url.protocol === linkedProtocol ||
        url.protocol === deferredProtocol
      ) {
        if (condition === 'addon') assertImportedAddonContext(url, imports, parentURL, opts)

        addResolution(imports, specifier, matchedConditions, url)

        resolved = true
      } else if (condition === 'asset') {
        const expanded = yield* expandAsset(url, artifacts, visited, opts)

        if (expanded !== undefined) {
          resolution = expanded.resolution

          addResolution(imports, specifier, matchedConditions, resolution)

          resolved = true
        }
      } else if (
        condition === 'addon' ||
        moduleType(url, entry.attributes, null, opts) === constants.ADDON
      ) {
        let exists = isWebAssembly(url) ? undefined : yield { probe: url }
        let source = null

        if (exists === undefined) {
          source = yield { module: url, artifact: false }
          exists = source !== null
        }

        if (exists) resolution = yield* postresolve(url)

        if (exists && (loadable === null || loadable(resolution))) {
          assertImportedAddonContext(resolution, imports, parentURL, opts)

          addResolution(imports, specifier, matchedConditions, exports.alias(resolution, opts))

          yield {
            children: exports.module(resolution, source, { type: 'addon' }, artifacts, visited, {
              ...opts,
              probed: true
            }),
            deferred: false
          }

          resolved = true
        }
      } else {
        let source

        if (url.protocol === 'data:') {
          source = decodeDataURL(url)
        } else {
          source = yield { module: url, artifact: false }
        }

        if (source !== null) {
          resolution = yield* postresolve(url)

          addResolution(imports, specifier, matchedConditions, exports.alias(resolution, opts))

          let attributes = entry.attributes

          if (attributes.imports) {
            attributes = { ...attributes, imports: imports[attributes.imports].default }
          }

          if (attributes.wasi) {
            attributes = { ...attributes, wasi: imports[attributes.wasi].default }
          }

          yield {
            children: exports.module(resolution, source, attributes, artifacts, visited, {
              ...opts,
              importType: entry.type
            }),
            deferred: false
          }

          resolved = true
        }
      }

      if (resolved) {
        if (condition === 'addon' && artifacts !== null) addURL(artifacts.addons, resolution)

        if (isWebAssembly(resolution)) fallback = resolution
        else cover(native, matchedConditions.slice(prefix), covered)

        resolutions++
      } else {
        missed.push(url)
      }

      next = resolver.next(resolved)
    }
  }

  if (resolutions === 0 && deferUnresolved) {
    addResolution(imports, specifier, matchedConditions, new URL(deferredProtocol + specifier))

    resolutions++
  }

  const uncovered =
    native.length > 1 && resolutions > 0 ? native.filter((host) => !covered.has(host)) : []

  // The WebAssembly fallback is resolved for the WebAssembly host, so it is
  // also recorded for each native host that falls back to it, which would
  // otherwise match the addon of another native host. Without one, those hosts
  // are deferred or fail.
  const substitute =
    fallback !== null
      ? exports.alias(fallback, opts)
      : deferUnresolved
        ? new URL(deferredProtocol + specifier)
        : null

  if (substitute !== null) {
    for (const host of uncovered) {
      addResolution(
        imports,
        specifier,
        [...matchedConditions, ...hostParser.conditions(host)],
        substitute
      )
    }
  } else if (uncovered.length > 0) {
    const hosts = uncovered.map((host) => `'${host}'`).join(', ')

    let message = `Cannot find addon '${specifier}' imported from '${parentURL.href}' for ${uncovered.length === 1 ? 'host' : 'hosts'} ${hosts}`

    message += '\nCandidates:'
    message += '\n' + missed.map((url) => '- ' + url.href).join('\n')

    throw errors.ADDON_NOT_FOUND(message, specifier, parentURL, missed)
  }

  matchedConditions.pop()

  if (resolutions === 0) {
    let message = `Cannot find ${condition === 'addon' || condition === 'asset' ? condition : 'module'} '${specifier}' imported from '${parentURL.href}'`

    if (candidates.length > 0) {
      message += '\nCandidates:'
      message += '\n' + candidates.map((url) => '- ' + url.href).join('\n')
    }

    switch (condition) {
      case 'addon':
        throw errors.ADDON_NOT_FOUND(message, specifier, parentURL, candidates)
      case 'asset':
        throw errors.ASSET_NOT_FOUND(message, specifier, parentURL, candidates)
      default:
        throw errors.MODULE_NOT_FOUND(message, specifier, parentURL, candidates)
    }
  }
}

// The conditions of an entry that a resolver takes for any of the sets of
// conditions, which is the first of them that matches each set.
function taken(entry, conditions) {
  const keys = new Set()

  for (const set of conditions) {
    for (const key of Object.keys(entry)) {
      if (key === 'default' || set.includes(key)) {
        keys.add(key)
        break
      }
    }
  }

  return Object.entries(entry).filter(([key]) => keys.has(key))
}

// A resolution covers the native hosts whose conditions start with its own,
// such as both architectures of a platform for a linked addon.
function cover(hosts, conditions, covered) {
  for (const host of hosts) {
    const parts = hostParser.conditions(host)

    if (conditions.every((condition, i) => parts[i] === condition)) covered.add(host)
  }
}

function isWebAssemblyHost(host) {
  return host.startsWith('wasi-')
}

const ADDON_EXTENSION = /\.(bare|node|wasm)$/

function importAttributes(lexed, specifier, imports) {
  const attributes = {}

  if (lexed === null) return attributes

  for (const entry of lexed.imports) {
    if (entry.specifier !== specifier) continue

    for (const name of ['type', 'host', 'wasi']) {
      if (typeof entry.attributes[name] === 'string') attributes[name] = entry.attributes[name]
    }
  }

  if (attributes.wasi !== undefined) attributes.wasi = defaultResolution(imports[attributes.wasi])

  return attributes
}

function defaultResolution(entry) {
  return typeof entry === 'string' ? entry : entry.default
}

// Only hosts that load on any platform may be asked for, so that an import
// can't pick the native addons of another platform.
const portableHosts = ['wasi-wasm32']

function addonHostForAttribute(host) {
  if (portableHosts.includes(host)) return host

  throw errors.UNKNOWN_ADDON_HOST(`Addon host '${host}' is not supported`)
}

function withConditions(conditions = [], added) {
  if (conditions.every((condition) => typeof condition === 'string')) {
    return [...conditions, ...added]
  }

  return conditions.map((subset) => withConditions(subset, added))
}

function visitedFor(contexts, host, wasi) {
  const key = JSON.stringify([host, wasi])

  let context = contexts.get(key)

  if (context === undefined) contexts.set(key, (context = { host, wasi, visited: new Set() }))

  return context.visited
}

function withWASI(dependency, opts) {
  const { addonWASI = null } = opts

  if (addonWASI !== null && dependency.type === constants.ADDON && isWebAssembly(dependency.url)) {
    dependency.wasi = addonWASI
  }

  return dependency
}

function assertImportedAddonContext(url, imports, parentURL, opts) {
  const { addonHost = null, addonWASI = null, addonContexts } = opts

  exports.assertAddonContext(
    url,
    imports['#package'] || parentURL.href,
    { host: addonHost, wasi: addonWASI },
    addonContexts
  )
}

exports.assertAddonContext = function assertAddonContext(url, scope, context, addonContexts) {
  if (url.protocol === 'builtin:') return

  const { host = null } = context

  if (host !== null && !isWebAssembly(url)) {
    throw errors.ADDON_HOST_INCOMPATIBLE(
      `Addon '${url.href}' is not a WebAssembly addon, but '${host}' was asked for`
    )
  }

  // Only WebAssembly addons are given WASI capabilities.
  const wasi = isWebAssembly(url) ? context.wasi || null : null

  const recorded = addonContexts.get(scope)

  if (recorded === undefined) {
    addonContexts.set(scope, { host, wasi })
  } else if (recorded.host !== host) {
    throw errors.ADDON_HOST_INCOMPATIBLE(
      `Addons of '${scope}' are already resolved for ${recorded.host === null ? 'the default hosts' : `'${recorded.host}'`}`
    )
  } else if (recorded.wasi !== wasi) {
    throw errors.ADDON_WASI_INCOMPATIBLE(
      `Addons of '${scope}' are already given ${recorded.wasi === null ? 'the default WASI capabilities' : `the WASI capabilities of '${recorded.wasi}'`}`
    )
  }
}

function addBundleArtifacts(source, mount, artifacts) {
  const bundle = Bundle.from(source).mount(mount)

  for (const href of bundle.addons) addURL(artifacts.addons, new URL(href))
  for (const href of bundle.assets) addURL(artifacts.assets, new URL(href))
}

function mountFor(url, mount) {
  const href = mount === undefined ? url.href : new URL(mount).href

  return href.endsWith('/') ? href : href + '/'
}

function isJavaScript(type) {
  return type === constants.SCRIPT || type === constants.MODULE
}

function isWebAssembly(url) {
  return url.pathname.endsWith('.wasm')
}

exports.addons = function* (parentURL, artifacts, visited, opts = {}) {
  let yielded = false

  if (ADDON_EXTENSION.test(parentURL.pathname)) {
    const prefix = new URL(parentURL)

    prefix.pathname = prefix.pathname.replace(ADDON_EXTENSION, '') + '/'

    const listed = yield { prefix, expand: true }

    for (const url of listed) {
      const resolution = listed.resolved === true ? url : yield* postresolve(url)

      yield {
        children: exports.module(resolution, null, {}, artifacts, visited, opts),
        deferred: false
      }

      addURL(artifacts.addons, resolution)

      yielded = true
    }
  }

  return yielded
}

exports.assets = function* (patterns, parentURL, artifacts, visited, opts = {}) {
  const matches = []
  const resolved = new Set()

  yield* matchPattern(patterns, parentURL, matches, resolved, opts)

  let yielded = false

  for (const url of matches) {
    const resolution = resolved.has(url.href) ? url : yield* postresolve(url)

    addURL(artifacts.assets, resolution)

    yield {
      children: exports.module(resolution, null, {}, artifacts, visited, {
        ...opts,
        asset: true
      }),
      deferred: true
    }

    yielded = true
  }

  return yielded
}

exports.patternMatches = function* patternMatches(pattern, parentURL, matches, opts = {}) {
  yield* matchPattern(pattern, parentURL, matches, new Set(), opts)

  return matches
}

// Returns whether a path pattern was reached, which decides if a condition
// falls through to the next one, as with conditional exports.
function* matchPattern(pattern, parentURL, matches, resolved, opts) {
  const { conditions = [] } = opts

  if (typeof pattern === 'string') {
    const negate = pattern[0] === '!'

    if (negate) pattern = pattern.substring(1)

    const index = pattern.indexOf('*')

    const base = index === -1 ? pattern : pattern.substring(0, index)
    const trailer = index === -1 ? '' : pattern.substring(index + 1)

    const listed = yield { prefix: new URL(base, parentURL), expand: true }

    for (const url of listed) {
      if (!url.href.endsWith(trailer)) continue

      if (negate) {
        removeURL(matches, url)
      } else {
        addURL(matches, url)

        if (listed.resolved === true) resolved.add(url.href)
      }
    }

    return true
  }

  let reached = false

  if (Array.isArray(pattern)) {
    for (const patternValue of pattern) {
      if (yield* matchPattern(patternValue, parentURL, matches, resolved, opts)) reached = true
    }
  } else if (typeof pattern === 'object' && pattern !== null) {
    if (conditions.every((condition) => typeof condition === 'string')) {
      for (const [condition, patternValue] of Object.entries(pattern)) {
        if (condition !== 'default' && !conditions.includes(condition)) continue

        if (yield* matchPattern(patternValue, parentURL, matches, resolved, opts)) return true
      }
    } else {
      for (const subset of conditions) {
        if (
          yield* matchPattern(pattern, parentURL, matches, resolved, {
            ...opts,
            conditions: subset
          })
        ) {
          reached = true
        }
      }
    }
  }

  return reached
}

function* readPackage(url, opts) {
  const { packages = new Map() } = opts

  const cached = packages.get(url.href)

  if (cached !== undefined) return cached

  const source = yield { module: url, artifact: false }

  const scope = source === null ? null : { url, source, info: JSON.parse(source) }

  packages.set(url.href, scope)

  return scope
}

function* lookupPackage(url, opts) {
  const { packages = new Map() } = opts

  const pending = []

  for (const packageURL of lookupPackageScope(url, opts)) {
    const scope = packages.get(packageURL.href)

    if (scope !== undefined) {
      for (const href of pending) packages.set(href, scope)

      return scope
    }

    pending.push(packageURL.href)

    const source = yield { module: packageURL, artifact: false }

    if (source !== null) {
      const scope = { url: packageURL, source, info: JSON.parse(source) }

      for (const href of pending) packages.set(href, scope)

      return scope
    }
  }

  for (const href of pending) packages.set(href, null)

  return null
}

function* expandAsset(prefix, artifacts, visited, opts) {
  const { prefixes = new Map() } = opts

  const expand = artifacts !== null

  let expanded = prefixes.get(prefix.href)

  if (expanded === undefined) {
    const listed = yield { prefix, expand }

    const urls = []

    let prefixResolution = null
    let found = false

    for (const url of listed) {
      found = true

      if (expand === false) break

      const resolution = listed.resolved === true ? url : yield* postresolve(url)

      if (url.href === prefix.href) prefixResolution = resolution

      yield {
        children: exports.module(resolution, null, {}, artifacts, visited, {
          ...opts,
          asset: true
        }),
        deferred: true
      }

      urls.push(resolution)
    }

    if (found) {
      expanded = { resolution: prefixResolution || (yield* postresolve(prefix)), urls }

      prefixes.set(prefix.href, expanded)
    }
  }

  if (expanded !== undefined && expand) {
    for (const url of expanded.urls) addURL(artifacts.assets, url)
  }

  return expanded
}

function* postresolve(url) {
  return (yield { resolution: url }) || url
}

// The type a module has on its own, ignoring import attributes. A JavaScript
// data: URL has no type of its own, so this returns 0; its type depends on how
// it is imported.
function naturalModuleType(url, attributes, info, type, opts, moduleSyntax) {
  if (attributes.type === undefined) return type

  if (url.protocol === 'data:') return 0

  return moduleType(url, {}, info, opts, moduleSyntax)
}

function moduleType(url, attributes, info, opts = {}, moduleSyntax = false) {
  const { defaultType = constants.SCRIPT, aliases = null, typeFor = null } = opts

  if (url.protocol === 'data:') {
    return dataURLModuleType(url, attributes, opts)
  }

  if (typeof attributes.type === 'string') {
    return typeForAttribute(attributes.type)
  }

  if (typeFor !== null) {
    const type = typeFor(url)

    if (type !== undefined && type !== 0) return type
  }

  const match = url.pathname.match(/\.[a-z]+$/)

  let extension = match === null ? '.js' : match[0]

  if (aliases !== null && extension in aliases) extension = aliases[extension]

  switch (extension) {
    case '.js':
    case '.jsx':
    case '.ts':
    case '.tsx':
      if (defaultType === constants.MODULE) return constants.MODULE

      if (info !== null && info.type !== undefined) {
        return info.type === 'module' ? constants.MODULE : constants.SCRIPT
      }

      // As in Node.js, a module whose package doesn't declare a type is an ES
      // module if it has syntax that only an ES module may have.
      return moduleSyntax ? constants.MODULE : constants.SCRIPT
    case '.cjs':
    case '.cts':
      return constants.SCRIPT
    case '.mjs':
    case '.mts':
      return constants.MODULE
    case '.json':
      return constants.JSON
    case '.bundle':
      return constants.BUNDLE
    case '.bare':
    case '.node':
      return constants.ADDON
    case '.bin':
      return constants.BINARY
    case '.txt':
      return constants.TEXT
  }

  return defaultType
}

// A URL has a single type within a graph, and the first import to reach it
// decides what that is. Later imports have to agree, so an attribute on one
// import cannot quietly change the type another import sees.
function assertTypeAgrees(url, attributes, recorded, opts) {
  if (recorded === undefined) return
  if (attributes.type === recorded.asserted) return

  const expected =
    typeof attributes.type === 'string'
      ? typeForAttribute(attributes.type)
      : moduleType(url, {}, recorded.info, opts, recorded.moduleSyntax)

  if (expected === recorded.type) return

  throw errors.TYPE_INCOMPATIBLE(
    `Module '${url.href}' is already of type '${attributeForType(recorded.type)}' in the graph`
  )
}

function attributeForType(type) {
  switch (type) {
    case constants.SCRIPT:
      return 'script'
    case constants.MODULE:
      return 'module'
    case constants.JSON:
      return 'json'
    case constants.BUNDLE:
      return 'bundle'
    case constants.ADDON:
      return 'addon'
    case constants.BINARY:
      return 'binary'
    case constants.TEXT:
      return 'text'
  }

  return 'unknown'
}

function typeForAttribute(type) {
  switch (type) {
    case 'script':
      return constants.SCRIPT
    case 'module':
      return constants.MODULE
    case 'json':
      return constants.JSON
    case 'bundle':
      return constants.BUNDLE
    case 'addon':
      return constants.ADDON
    case 'binary':
      return constants.BINARY
    case 'text':
      return constants.TEXT
  }

  return 0
}

function dataURLModuleType(url, attributes, opts = {}) {
  const { mime } = parseDataURL(url)

  if (mime === null) {
    throw errors.UNKNOWN_DATA_URL_MEDIA_TYPE(`Data URL '${url.href}' does not declare a media type`)
  }

  const asserted = typeof attributes.type === 'string' ? typeForAttribute(attributes.type) : null

  if (mime.subtype === 'javascript') {
    if (asserted === constants.SCRIPT || asserted === constants.MODULE) return asserted

    if (asserted !== null) {
      throw errors.TYPE_INCOMPATIBLE(`Module '${url.href}' is not of type '${attributes.type}'`)
    }

    return javaScriptDataURLModuleType(url, opts)
  }

  let type

  if (mime.subtype === 'json') {
    type = constants.JSON
  } else if (mime.type === 'text') {
    type = constants.TEXT
  } else if (mime.subtype === 'octet-stream') {
    type = constants.BINARY
  } else {
    throw errors.TYPE_INCOMPATIBLE(
      `Media type '${mime.type}/${mime.subtype}' of '${url.href}' is not supported`
    )
  }

  if (asserted !== null && asserted !== type) {
    throw errors.TYPE_INCOMPATIBLE(`Module '${url.href}' is not of type '${attributes.type}'`)
  }

  return type
}

// A data URL has no extension, and 'text/javascript' covers both module
// systems, so the type follows how the module was imported: `require()` means a
// script and `import` a module. A dynamic `import()` could mean either, so it
// has to say which. When there is no import to read at all, `defaultType`
// decides.
function javaScriptDataURLModuleType(url, opts) {
  const { defaultType = constants.SCRIPT, importType = 0 } = opts

  if (importType & lex.constants.REQUIRE) return constants.SCRIPT

  if (importType & lex.constants.IMPORT) {
    if ((importType & lex.constants.DYNAMIC) === 0) return constants.MODULE

    throw errors.AMBIGUOUS_MODULE_TYPE(
      `Module '${url.href}' must declare whether it is of type 'script' or 'module'`
    )
  }

  return defaultType === constants.MODULE ? constants.MODULE : constants.SCRIPT
}

function parseDataURL(url) {
  const { pathname } = url

  const comma = pathname.indexOf(',')

  const meta = comma === -1 ? pathname : pathname.slice(0, comma)
  const data = comma === -1 ? '' : pathname.slice(comma + 1)

  const base64 = /;base64$/i.test(meta)

  return { mime: MIME.parse(meta), base64, data }
}

function decodeDataURL(url) {
  const { mime, base64, data } = parseDataURL(url)

  const charset = mime === null ? undefined : mime.parameters.get('charset')

  if (charset !== undefined && !/^utf-?8$/i.test(charset)) {
    throw errors.UNKNOWN_DATA_URL_CHARSET(
      `Unsupported charset '${charset}' in data URL '${url.href}'`,
      charset
    )
  }

  if (base64) return Buffer.from(data, 'base64')

  return decodeURIComponent(data)
}

function addURL(collection, url) {
  if (Array.isArray(collection)) {
    let lo = 0
    let hi = collection.length - 1

    while (lo <= hi) {
      const mid = lo + ((hi - lo) >> 1)
      const found = collection[mid]

      if (found.href === url.href) return

      if (found.href < url.href) {
        lo = mid + 1
      } else {
        hi = mid - 1
      }
    }

    collection.splice(lo, 0, url)
  } else {
    collection.add(url.href)
  }
}

function removeURL(array, url) {
  let lo = 0
  let hi = array.length - 1

  while (lo <= hi) {
    const mid = lo + ((hi - lo) >> 1)
    const found = array[mid]

    if (found.href === url.href) {
      array.splice(mid, 1)
      return
    }

    if (found.href < url.href) {
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
}

function addResolution(imports, specifier, conditions, url) {
  imports[specifier] = imports[specifier] || {}

  let current = imports[specifier]

  for (let i = 0, n = conditions.length - 1; i < n; i++) {
    const key = conditions[i]

    if (key in current === false) {
      current[key] = {}
    } else if (typeof current[key] !== 'object') {
      current[key] = { default: current[key] }
    }

    current = current[key]
  }

  const last = conditions[conditions.length - 1]

  // A resolution for fewer conditions than one already recorded, such as a
  // linked module for the platform of a host that another host has a prebuild
  // for, must not replace it.
  if (typeof current[last] === 'object') current[last].default = url.href
  else current[last] = url.href

  if ('default' in current) {
    const value = current.default

    delete current.default

    current.default = value
  }
}

function compressImportsMap(imports) {
  const entries = []

  for (const entry of Object.entries(imports)) {
    entry[1] = compressImportsMapEntry(entry[1])

    entries.push(entry)
  }

  return Object.fromEntries(entries)
}

function compressImportsMapEntry(resolved) {
  if (typeof resolved === 'string') return resolved

  if (artifactConditions.some((condition) => condition in resolved)) {
    return compressArtifactImportsMapEntry(resolved)
  }

  return compressConditions(resolved)
}

// Only the condition an addon or asset was resolved for tells it apart from a
// module, so those conditions must survive compression. Below them, nothing
// more needs telling apart.
const artifactConditions = ['addon', 'asset']

function compressArtifactImportsMapEntry(resolved) {
  const artifacts = {}
  const rest = {}

  for (const [condition, entry] of Object.entries(resolved)) {
    if (artifactConditions.includes(condition)) {
      artifacts[condition] = compressConditions(entry)
    } else {
      rest[condition] = entry
    }
  }

  const conditions = Object.keys(rest)

  if (conditions.length === 0) return artifacts

  let compressed = compressConditions(rest)

  if (typeof compressed === 'string') {
    compressed = { [conditions.length === 1 ? conditions[0] : 'default']: compressed }
  }

  const { default: fallback, ...matched } = compressed

  // A `default` ahead of an artifact would be matched for it instead.
  const entry = { ...matched, ...artifacts }

  if (fallback !== undefined) entry.default = fallback

  return entry
}

function compressConditions(resolved) {
  if (typeof resolved === 'string') return resolved

  let entries = []
  let primary = null

  for (const entry of Object.entries(resolved)) {
    entry[1] = compressConditions(entry[1])

    entries.push(entry)

    if (entry[0] === 'default') primary = entry[1]
  }

  if (entries.length === 0) return resolved

  const [, first] = entries[0]

  if (entries.every(([, resolved]) => resolved === first)) return first

  entries = entries.filter(
    ([condition, resolved]) => condition === 'default' || resolved !== primary
  )

  if (entries.length === 1) return entries[0][1]

  return Object.fromEntries(entries)
}

function mixinImports(target, imports, url) {
  if (typeof imports === 'object' && imports !== null && 'imports' in imports) {
    imports = imports.imports
  }

  if (typeof imports !== 'object' || imports === null) {
    throw errors.INVALID_IMPORTS_MAP(`Imports map at '${url.href}' is not valid`)
  }

  return { ...target, ...imports }
}
