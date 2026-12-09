const test = require('brittle')
const Bundle = require('bare-bundle')
const lex = require('bare-module-lexer')
const traverse = require('.')
const constants = traverse.constants

const { REQUIRE, IMPORT, ADDON, ASSET, REEXPORT } = lex.constants

const host = 'host'

test('require', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return "const baz = require('./baz.js')"
    }

    if (url.href === 'file:///baz.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require('./bar.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.js': 'file:///bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 29]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: "const baz = require('./baz.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './baz.js': 'file:///baz.js'
      },
      lexer: {
        imports: [
          {
            specifier: './baz.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 29]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///baz.js'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('import', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "import './bar.js'"
    }

    if (url.href === 'file:///bar.js') {
      return "import './baz.js'"
    }

    if (url.href === 'file:///baz.js') {
      return 'export default 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "import './bar.js'",
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {
        './bar.js': 'file:///bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: IMPORT,
            names: [],
            attributes: {},
            position: [0, 8, 16]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: "import './baz.js'",
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {
        './baz.js': 'file:///baz.js'
      },
      lexer: {
        imports: [
          {
            specifier: './baz.js',
            type: IMPORT,
            names: [],
            attributes: {},
            position: [0, 8, 16]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///baz.js'),
      source: 'export default 42',
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {},
      lexer: {
        imports: [],
        exports: [{ name: 'default', position: [0, 7, 14] }]
      }
    }
  ])
})

test('cyclic require', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return "require('./foo.js')"
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "require('./bar.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.js': 'file:///bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [0, 9, 17]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: "require('./foo.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './foo.js': 'file:///foo.js'
      },
      lexer: {
        imports: [
          {
            specifier: './foo.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [0, 9, 17]
          }
        ],
        exports: []
      }
    }
  ])
})

test('cyclic import', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "import './bar.js'"
    }

    if (url.href === 'file:///bar.js') {
      return "import './foo.js'"
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "import './bar.js'",
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {
        './bar.js': 'file:///bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: IMPORT,
            names: [],
            attributes: {},
            position: [0, 8, 16]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: "import './foo.js'",
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {
        './foo.js': 'file:///foo.js'
      },
      lexer: {
        imports: [
          {
            specifier: './foo.js',
            type: IMPORT,
            names: [],
            attributes: {},
            position: [0, 8, 16]
          }
        ],
        exports: []
      }
    }
  ])
})

test('require, module missing', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js')"
    }

    return null
  }

  t.exception(() => expandSync(traverse(new URL('file:///foo.js'), readModule)), {
    code: 'MODULE_NOT_FOUND'
  })
})

test('require, module missing, deferred', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js')"
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { deferUnresolved: true }, readModule)
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require('./bar.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.js': 'deferred:./bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 29]
          }
        ],
        exports: []
      }
    }
  ])
})

test('import, module missing', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return "import bar from './bar.mjs'"
    }

    return null
  }

  t.exception(() => expandSync(traverse(new URL('file:///foo.mjs'), readModule)), {
    code: 'MODULE_NOT_FOUND'
  })
})

test('import, module missing, deferred', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return "import bar from './bar.mjs'"
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.mjs'), { deferUnresolved: true }, readModule)
  )

  t.is(result.values.length, 1)
  t.alike(result.values[0].imports, { './bar.mjs': 'deferred:./bar.mjs' })
})

test('dynamic import, module missing', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return "const bar = await import('./bar.mjs')"
    }

    return null
  }

  t.exception(() => expandSync(traverse(new URL('file:///foo.mjs'), readModule)), {
    code: 'MODULE_NOT_FOUND'
  })
})

test('dynamic import, module missing, deferred', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return "const bar = await import('./bar.mjs')"
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.mjs'), { deferUnresolved: true }, readModule)
  )

  t.is(result.values.length, 1)
  t.alike(result.values[0].imports, { './bar.mjs': 'deferred:./bar.mjs' })
})

test('addon missing, deferred', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('./bar')"
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { deferUnresolved: true }, readModule)
  )

  t.is(result.values.length, 1)
  t.alike(result.values[0].imports, { './bar': { addon: 'deferred:./bar' } })
})

test('asset missing, deferred', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.asset('./bar.txt')"
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { deferUnresolved: true }, readModule)
  )

  t.is(result.values.length, 1)
  t.alike(result.values[0].imports, { './bar.txt': { asset: 'deferred:./bar.txt' } })
})

test('module entry missing', (t) => {
  t.exception(() => expandSync(traverse(new URL('file:///foo.js'), () => null)), {
    code: 'MODULE_NOT_FOUND'
  })
})

test('require, same module twice', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.js'), require('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "require('./bar.js'), require('./bar.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.js': 'file:///bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [0, 9, 17]
          },
          {
            specifier: './bar.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [21, 30, 38]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('opts.visited, pre-seeded set skips modules', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const visited = new Set(['file:///bar.js'])

  const result = expandSync(traverse(new URL('file:///foo.js'), { visited }, readModule))

  const urls = result.values.map((value) => value.url.href)

  t.ok(urls.includes('file:///foo.js'))
  t.absent(urls.includes('file:///bar.js'))
})

test('require.addon', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host/foo.bare') {
      return '<native code>'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { host, extensions: ['.bare'] }, readModule)
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require.addon('.')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json',
        '.': { addon: 'file:///prebuilds/host/foo.bare' }
      },
      lexer: {
        imports: [
          {
            specifier: '.',
            type: REQUIRE | ADDON,
            names: [],
            attributes: {},
            position: [12, 27, 28]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///prebuilds/host/foo.bare'),
      source: '<native code>',
      type: constants.ADDON,
      naturalType: constants.ADDON,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.addons, [new URL('file:///prebuilds/host/foo.bare')])
})

test('require.addon, referrer', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.', __filename)"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host/foo.bare') {
      return '<native code>'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { host, extensions: ['.bare'] }, readModule)
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require.addon('.', __filename)",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json',
        '.': { addon: 'file:///prebuilds/host/foo.bare' }
      },
      lexer: {
        imports: [
          {
            specifier: '.',
            type: REQUIRE | ADDON,
            names: [],
            attributes: {},
            position: [12, 27, 28]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///prebuilds/host/foo.bare'),
      source: '<native code>',
      type: constants.ADDON,
      naturalType: constants.ADDON,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.addons, [new URL('file:///prebuilds/host/foo.bare')])
})

test('require.addon, addon missing', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    return null
  }

  t.exception(
    () =>
      expandSync(traverse(new URL('file:///foo.js'), { host, extensions: ['.bare'] }, readModule)),
    { code: 'ADDON_NOT_FOUND' }
  )
})

test('require.addon, addon missing, error code', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    return null
  }

  t.exception(
    () =>
      expandSync(traverse(new URL('file:///foo.js'), { host, extensions: ['.bare'] }, readModule)),
    { code: 'ADDON_NOT_FOUND' }
  )
})

test('require.addon, default specifier', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return 'const bar = require.addon()'
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host/foo.bare') {
      return '<native code>'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { host, extensions: ['.bare'] }, readModule)
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: 'const bar = require.addon()',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json',
        '.': { addon: 'file:///prebuilds/host/foo.bare' }
      },
      lexer: {
        imports: [
          {
            specifier: '',
            type: REQUIRE | ADDON,
            names: [],
            attributes: {},
            position: [12, 26, 26]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///prebuilds/host/foo.bare'),
      source: '<native code>',
      type: constants.ADDON,
      naturalType: constants.ADDON,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.addons, [new URL('file:///prebuilds/host/foo.bare')])
})

test('require.addon, builtin', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      { host, extensions: ['.bare'], builtins: ['foo'] },
      readModule
    )
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require.addon('.')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json',
        '.': { addon: 'builtin:foo' }
      },
      lexer: {
        imports: [
          {
            specifier: '.',
            type: REQUIRE | ADDON,
            names: [],
            attributes: {},
            position: [12, 27, 28]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.addons, [new URL('builtin:foo')])
})

test('require.addon, linked', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { host: 'darwin-arm64', extensions: ['.bare'] }, readModule)
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require.addon('.')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json',
        '.': { addon: 'linked:foo.framework/foo' }
      },
      lexer: {
        imports: [
          {
            specifier: '.',
            type: REQUIRE | ADDON,
            names: [],
            attributes: {},
            position: [12, 27, 28]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.addons, [new URL('linked:foo.framework/foo')])
})

test('require.addon, hosts list', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "module.exports = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host-a/foo.bare') {
      return '<native code a>'
    }

    if (url.href === 'file:///prebuilds/host-b/foo.bare') {
      return '<native code b>'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      { hosts: ['host-a', 'host-b'], extensions: ['.bare'] },
      readModule
    )
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "module.exports = require.addon('.')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json',
        '.': {
          addon: {
            a: 'file:///prebuilds/host-a/foo.bare',
            b: 'file:///prebuilds/host-b/foo.bare'
          }
        }
      },
      lexer: {
        imports: [
          {
            specifier: '.',
            type: REQUIRE | ADDON | REEXPORT,
            names: [],
            attributes: {},
            position: [17, 32, 33]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///prebuilds/host-a/foo.bare'),
      source: '<native code a>',
      type: constants.ADDON,
      naturalType: constants.ADDON,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///prebuilds/host-b/foo.bare'),
      source: '<native code b>',
      type: constants.ADDON,
      naturalType: constants.ADDON,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.addons, [
    new URL('file:///prebuilds/host-a/foo.bare'),
    new URL('file:///prebuilds/host-b/foo.bare')
  ])
})

test('require.addon, webassembly fallback', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/wasi-wasm32/foo.wasm') {
      return '<webassembly>'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { resolve: traverse.resolve.bare }, readModule)
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require.addon('.')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json',
        '.': { addon: 'file:///prebuilds/wasi-wasm32/foo.wasm' }
      },
      lexer: {
        imports: [
          {
            specifier: '.',
            type: REQUIRE | ADDON,
            names: [],
            attributes: {},
            position: [12, 27, 28]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///prebuilds/wasi-wasm32/foo.wasm'),
      source: '<webassembly>',
      type: constants.ADDON,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.addons, [new URL('file:///prebuilds/wasi-wasm32/foo.wasm')])
})

test('require.addon, no webassembly fallback on freertos', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/wasi-wasm32/foo.wasm') {
      return '<webassembly>'
    }

    return null
  }

  t.exception(
    () =>
      expandSync(
        traverse(
          new URL('file:///foo.js'),
          { resolve: traverse.resolve.bare, host: 'freertos-riscv32' },
          readModule
        )
      ),
    { code: 'ADDON_NOT_FOUND' }
  )
})

test('require.addon, addon not loadable', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host/foo.bare') {
      return '<native code>'
    }

    if (url.href === 'file:///prebuilds/wasi-wasm32/foo.wasm') {
      return '<webassembly>'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      {
        hosts: [host, 'wasi-wasm32'],
        extensions: ['.bare'],
        loadable: (url) => url.pathname.endsWith('.wasm')
      },
      readModule
    )
  )

  t.alike(result.values[0].imports['.'], { addon: 'file:///prebuilds/wasi-wasm32/foo.wasm' })
  t.alike(result.return.addons, [new URL('file:///prebuilds/wasi-wasm32/foo.wasm')])
})

test('require.addon, hosts list, host variants', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "module.exports = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host/foo.bare') {
      return '<native code>'
    }

    if (url.href === 'file:///prebuilds/host-a/foo.bare') {
      return '<native code a>'
    }

    if (url.href === 'file:///prebuilds/host-a-b/foo.bare') {
      return '<native code a b>'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      { hosts: ['host', 'host-a', 'host-a-b'], extensions: ['.bare'] },
      readModule
    )
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "module.exports = require.addon('.')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json',
        '.': {
          addon: {
            a: {
              b: 'file:///prebuilds/host-a-b/foo.bare',
              default: 'file:///prebuilds/host-a/foo.bare'
            },
            default: 'file:///prebuilds/host/foo.bare'
          }
        }
      },
      lexer: {
        imports: [
          {
            specifier: '.',
            type: REQUIRE | ADDON | REEXPORT,
            names: [],
            attributes: {},
            position: [17, 32, 33]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///prebuilds/host/foo.bare'),
      source: '<native code>',
      type: constants.ADDON,
      naturalType: constants.ADDON,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///prebuilds/host-a/foo.bare'),
      source: '<native code a>',
      type: constants.ADDON,
      naturalType: constants.ADDON,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///prebuilds/host-a-b/foo.bare'),
      source: '<native code a b>',
      type: constants.ADDON,
      naturalType: constants.ADDON,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.addons, [
    new URL('file:///prebuilds/host-a-b/foo.bare'),
    new URL('file:///prebuilds/host-a/foo.bare'),
    new URL('file:///prebuilds/host/foo.bare')
  ])
})

test('require.addon, hosts list, linked', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "module.exports = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      {
        hosts: ['darwin-arm64', 'darwin-x64', 'linux-arm64', 'linux-x64'],
        extensions: ['.bare']
      },
      readModule
    )
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "module.exports = require.addon('.')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json',
        '.': {
          addon: {
            darwin: 'linked:foo.framework/foo',
            linux: 'linked:libfoo.so'
          }
        }
      },
      lexer: {
        imports: [
          {
            specifier: '.',
            type: REQUIRE | ADDON | REEXPORT,
            names: [],
            attributes: {},
            position: [17, 32, 33]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.addons, [new URL('linked:foo.framework/foo'), new URL('linked:libfoo.so')])
})

test('require.addon, hosts list, addon missing for one host', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "module.exports = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host-a/foo.bare') {
      return '<native code a>'
    }

    return null
  }

  try {
    expandSync(
      traverse(
        new URL('file:///foo.js'),
        { hosts: ['host-a', 'host-b'], extensions: ['.bare'] },
        readModule
      )
    )

    t.fail('should have thrown')
  } catch (err) {
    t.is(err.code, 'ADDON_NOT_FOUND')
    t.is(
      err.message,
      "ADDON_NOT_FOUND: Cannot find addon '.' imported from 'file:///foo.js' for host 'host-b'\n" +
        'Candidates:\n' +
        '- file:///prebuilds/host-b/foo.bare'
    )
  }
})

test('require.addon, hosts list, addon missing for host with a hyphenated architecture', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "module.exports = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/watchos-arm64/foo.bare') {
      return '<native code arm64>'
    }

    return null
  }

  try {
    expandSync(
      traverse(
        new URL('file:///foo.js'),
        { hosts: ['watchos-arm64', 'watchos-arm64-32'], extensions: ['.bare'], linked: false },
        readModule
      )
    )

    t.fail('should have thrown')
  } catch (err) {
    t.is(err.code, 'ADDON_NOT_FOUND')
  }
})

test('require.addon, hosts list, addon missing for one host, deferred', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "module.exports = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host-a/foo.bare') {
      return '<native code a>'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      { hosts: ['host-a', 'host-b'], extensions: ['.bare'], deferUnresolved: true },
      readModule
    )
  )

  t.alike(result.values[0].imports, {
    '#package': 'file:///package.json',
    '.': {
      addon: {
        a: 'file:///prebuilds/host-a/foo.bare',
        b: 'deferred:.'
      }
    }
  })

  t.alike(result.return.addons, [new URL('file:///prebuilds/host-a/foo.bare')])
})

test('require.addon, hosts list, addon missing for a host that prefixes another, deferred', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "module.exports = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host-a/foo.bare') {
      return '<native code a>'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      { hosts: ['host', 'host-a'], extensions: ['.bare'], deferUnresolved: true },
      readModule
    )
  )

  t.alike(result.values[0].imports['.'], {
    addon: {
      a: 'file:///prebuilds/host-a/foo.bare',
      default: 'deferred:.'
    }
  })
})

test('require.addon, hosts list, no webassembly addon', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "module.exports = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host-a/foo.bare') {
      return '<native code a>'
    }

    if (url.href === 'file:///prebuilds/host-b/foo.bare') {
      return '<native code b>'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      { hosts: ['host-a', 'host-b', 'wasi-wasm32'], extensions: ['.bare'] },
      readModule
    )
  )

  t.alike(result.return.addons, [
    new URL('file:///prebuilds/host-a/foo.bare'),
    new URL('file:///prebuilds/host-b/foo.bare')
  ])
})

test('require.addon, hosts list, webassembly fallback for one host', (t) => {
  const result = roundTrip(
    {
      'file:///foo.js': "require.addon('.')",
      'file:///package.json': '{ "name": "foo" }',
      'file:///prebuilds/host-a/foo.bare': '<native code a>',
      'file:///prebuilds/wasi-wasm32/foo.wasm': '<webassembly>'
    },
    { hosts: ['host-a', 'host-b', 'wasi-wasm32'], extensions: ['.bare'] }
  )

  t.alike(result.imports['.'], {
    addon: {
      host: {
        a: 'file:///prebuilds/host-a/foo.bare',
        b: 'file:///prebuilds/wasi-wasm32/foo.wasm'
      },
      wasi: 'file:///prebuilds/wasi-wasm32/foo.wasm'
    }
  })
  t.alike(result.recorded.return.addons, [
    new URL('file:///prebuilds/host-a/foo.bare'),
    new URL('file:///prebuilds/wasi-wasm32/foo.wasm')
  ])
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('require.addon, hosts list, webassembly fallback missing for one host', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "module.exports = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host-a/foo.bare') {
      return '<native code a>'
    }

    return null
  }

  try {
    expandSync(
      traverse(
        new URL('file:///foo.js'),
        { hosts: ['host-a', 'host-b', 'wasi-wasm32'], extensions: ['.bare'] },
        readModule
      )
    )

    t.fail('should have thrown')
  } catch (err) {
    t.is(err.code, 'ADDON_NOT_FOUND')
    t.is(
      err.message,
      "ADDON_NOT_FOUND: Cannot find addon '.' imported from 'file:///foo.js' for host 'host-b'\n" +
        'Candidates:\n' +
        '- file:///prebuilds/host-b/foo.bare\n' +
        '- file:///prebuilds/wasi-wasm32/foo.wasm'
    )
  }
})

test('require.addon, hosts list, linked for one host', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "module.exports = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/darwin-arm64/foo.bare') {
      return '<native code>'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      { hosts: ['darwin-arm64', 'darwin-x64'], extensions: ['.bare'] },
      readModule
    )
  )

  t.alike(result.values[0].imports['.'], {
    addon: {
      arm64: 'file:///prebuilds/darwin-arm64/foo.bare',
      default: 'linked:foo.framework/foo'
    }
  })
})

test('require.addon, sibling addons', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host/foo.bare') {
      return '<native code>'
    }

    if (url.href === 'file:///prebuilds/host/foo/child.bare') {
      return '<child native code>'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///prebuilds/host/foo/') {
      return [new URL('file:///prebuilds/host/foo/child.bare')]
    }

    return []
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { host, extensions: ['.bare'] }, readModule, listPrefix)
  )

  const urls = result.values.map((value) => value.url.href)

  t.ok(urls.includes('file:///prebuilds/host/foo/child.bare'))

  t.ok(result.return.addons.some((url) => url.href === 'file:///prebuilds/host/foo/child.bare'))
})

test('require.asset', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.asset('./bar.txt')"
    }

    if (url.href === 'file:///bar.txt') {
      return 'hello world'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require.asset('./bar.txt')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.txt': { asset: 'file:///bar.txt' }
      },
      lexer: {
        imports: [
          {
            specifier: './bar.txt',
            type: REQUIRE | ASSET,
            names: [],
            attributes: {},
            position: [12, 27, 36]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.txt'),
      source: 'hello world',
      type: constants.TEXT,
      naturalType: constants.TEXT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.assets, [new URL('file:///bar.txt')])
})

test('require.asset, referrer', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.asset('./bar.txt', __filename)"
    }

    if (url.href === 'file:///bar.txt') {
      return 'hello world'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require.asset('./bar.txt', __filename)",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.txt': { asset: 'file:///bar.txt' }
      },
      lexer: {
        imports: [
          {
            specifier: './bar.txt',
            type: REQUIRE | ASSET,
            names: [],
            attributes: {},
            position: [12, 27, 36]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.txt'),
      source: 'hello world',
      type: constants.TEXT,
      naturalType: constants.TEXT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.assets, [new URL('file:///bar.txt')])
})

test('require + require.asset', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.js'), require.asset('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "require('./bar.js'), require.asset('./bar.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.js': { require: 'file:///bar.js', asset: 'file:///bar.js' }
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [0, 9, 17]
          },
          {
            specifier: './bar.js',
            type: REQUIRE | ASSET,
            names: [],
            attributes: {},
            position: [21, 36, 44]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.assets, [new URL('file:///bar.js')])
})

test('require then require with conflicting type attribute', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.js'); require('./bar.js', { with: { type: 'binary' } })"
    }

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    return null
  }

  t.exception(() => expandSync(traverse(new URL('file:///foo.js'), readModule)), {
    code: 'TYPE_INCOMPATIBLE'
  })
})

test('require with type attribute then require without', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.js', { with: { type: 'binary' } }); require('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    return null
  }

  // Whichever order they appear in, the plain require must not end up with the
  // type the other import asked for.
  t.exception(() => expandSync(traverse(new URL('file:///foo.js'), readModule)), {
    code: 'TYPE_INCOMPATIBLE'
  })
})

test('require then require with redundant type attribute', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.json'); require('./bar.json', { with: { type: 'json' } })"
    }

    if (url.href === 'file:///bar.json') {
      return '{ "foo": 42 }'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  const dependency = result.values.find((d) => d.url.href === 'file:///bar.json')

  t.is(dependency.type, constants.JSON)
})

test('require with the same type attribute twice', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return `
        require('./bar', { with: { type: 'text' } })
        require('./bar', { with: { type: 'text' } })
      `
    }

    if (url.href === 'file:///bar') {
      return 'hello'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  const dependency = result.values.find((d) => d.url.href === 'file:///bar')

  t.is(dependency.type, constants.TEXT)
})

test('require.asset then require with type attribute', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require.asset('./bar.js'); require('./bar.js', { with: { type: 'text' } })"
    }

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "require.asset('./bar.js'); require('./bar.js', { with: { type: 'text' } })",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.js': { require: 'file:///bar.js', asset: 'file:///bar.js' }
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: REQUIRE | ASSET,
            names: [],
            attributes: {},
            position: [0, 15, 23]
          },
          {
            specifier: './bar.js',
            type: REQUIRE,
            names: [],
            attributes: { type: 'text' },
            position: [27, 36, 44]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: 'module.exports = 42',
      type: constants.TEXT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.assets, [new URL('file:///bar.js')])
})

test('require with type attribute then require.asset', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.js', { with: { type: 'text' } }); require.asset('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "require('./bar.js', { with: { type: 'text' } }); require.asset('./bar.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.js': { require: 'file:///bar.js', asset: 'file:///bar.js' }
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: REQUIRE,
            names: [],
            attributes: { type: 'text' },
            position: [0, 9, 17]
          },
          {
            specifier: './bar.js',
            type: REQUIRE | ASSET,
            names: [],
            attributes: {},
            position: [49, 64, 72]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: 'module.exports = 42',
      type: constants.TEXT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.assets, [new URL('file:///bar.js')])
})

test('require.asset does not follow the imports of a module asset', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require.asset('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return "require('./baz.js')"
    }

    if (url.href === 'file:///baz.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "require.asset('./bar.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.js': { asset: 'file:///bar.js' }
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: REQUIRE | ASSET,
            names: [],
            attributes: {},
            position: [0, 15, 23]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: "require('./baz.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.assets, [new URL('file:///bar.js')])
})

test('require.asset, directory', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.asset('./bar')"
    }

    if (url.href === 'file:///bar/a.txt') {
      return 'hello a'
    }

    if (url.href === 'file:///bar/b.txt') {
      return 'hello b'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///bar') {
      return [new URL('file:///bar/a.txt'), new URL('file:///bar/b.txt')]
    }

    return []
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule, listPrefix))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require.asset('./bar')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar': { asset: 'file:///bar' }
      },
      lexer: {
        imports: [
          {
            specifier: './bar',
            type: REQUIRE | ASSET,
            names: [],
            attributes: {},
            position: [12, 27, 32]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar/a.txt'),
      source: 'hello a',
      type: constants.TEXT,
      naturalType: constants.TEXT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///bar/b.txt'),
      source: 'hello b',
      type: constants.TEXT,
      naturalType: constants.TEXT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.assets, [new URL('file:///bar/a.txt'), new URL('file:///bar/b.txt')])
})

test('require.asset, directory with trailing slash', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.asset('./bar/')"
    }

    if (url.href === 'file:///bar/a.txt') {
      return 'hello a'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///bar/') {
      return [new URL('file:///bar/a.txt')]
    }

    return []
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { resolve: traverse.resolve.bare }, readModule, listPrefix)
  )

  const foo = result.values.find((value) => value.url.href === 'file:///foo.js')

  t.alike(foo.imports['./bar/'], { asset: 'file:///bar/' })

  t.alike(result.return.assets, [new URL('file:///bar/a.txt')])
})

test('require.asset, parent directory', (t) => {
  function readModule(url) {
    if (url.href === 'file:///a/foo.js') {
      return "const bar = require.asset('..')"
    }

    if (url.href === 'file:///a/bar.txt') {
      return 'hello'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///') {
      return [new URL('file:///a/bar.txt')]
    }

    return []
  }

  const result = expandSync(
    traverse(
      new URL('file:///a/foo.js'),
      { resolve: traverse.resolve.bare },
      readModule,
      listPrefix
    )
  )

  const foo = result.values.find((value) => value.url.href === 'file:///a/foo.js')

  t.alike(foo.imports['..'], { asset: 'file:///' })

  t.alike(result.return.assets, [new URL('file:///a/bar.txt')])
})

test('package scope is read once per directory', (t) => {
  const reads = []

  function readModule(url) {
    reads.push(url.href)

    if (url.href === 'file:///foo.js') {
      return "require.asset('./bar')"
    }

    if (url.href === 'file:///bar/package.json') {
      return '{ "name": "bar" }'
    }

    if (url.href === 'file:///bar/a.txt' || url.href === 'file:///bar/b.txt') {
      return 'hello'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///bar') {
      return [new URL('file:///bar/a.txt'), new URL('file:///bar/b.txt')]
    }

    return []
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule, listPrefix))

  t.is(
    reads.filter((href) => href === 'file:///bar/package.json').length,
    1,
    'read once for both assets'
  )

  for (const href of ['file:///bar/a.txt', 'file:///bar/b.txt']) {
    const asset = result.values.find((value) => value.url.href === href)

    t.is(asset.imports['#package'], 'file:///bar/package.json')
  }
})

test('missing package scope is probed once per directory', (t) => {
  const reads = []

  function readModule(url) {
    reads.push(url.href)

    if (url.href === 'file:///foo.js') {
      return "require.asset('./bar')"
    }

    if (url.href === 'file:///bar/a.txt' || url.href === 'file:///bar/b.txt') {
      return 'hello'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///bar') {
      return [new URL('file:///bar/a.txt'), new URL('file:///bar/b.txt')]
    }

    return []
  }

  expandSync(traverse(new URL('file:///foo.js'), readModule, listPrefix))

  t.is(
    reads.filter((href) => href === 'file:///bar/package.json').length,
    1,
    'probed once for both assets'
  )
})

test('asset prefix is expanded once', (t) => {
  const prefixes = []

  function readModule(url) {
    if (url.href === 'file:///a/foo.js') {
      return "require.asset('..'), require.asset('../.')"
    }

    if (url.href === 'file:///a/bar.txt') {
      return 'hello'
    }

    return null
  }

  function listPrefix(url) {
    prefixes.push(url.href)

    if (url.href === 'file:///') {
      return [new URL('file:///a/bar.txt')]
    }

    return []
  }

  const result = expandSync(
    traverse(
      new URL('file:///a/foo.js'),
      { resolve: traverse.resolve.bare },
      readModule,
      listPrefix
    )
  )

  const foo = result.values.find((value) => value.url.href === 'file:///a/foo.js')

  t.alike(foo.imports['..'], { asset: 'file:///' })
  t.alike(foo.imports['../.'], { asset: 'file:///' })

  t.alike(prefixes, ['file:///'])

  t.alike(result.return.assets, [new URL('file:///a/bar.txt')])
})

test('require.asset, directory listed as resolved', (t) => {
  const resolutions = []

  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.asset('./bar')"
    }

    if (url.href === 'file:///bar/a.txt') {
      return 'hello a'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href !== 'file:///bar') return []

    const urls = [new URL('file:///bar/a.txt')]

    urls.resolved = true

    return urls
  }

  function resolveModule(url) {
    resolutions.push(url.href)

    return url
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), readModule, listPrefix, null, resolveModule)
  )

  const foo = result.values.find((value) => value.url.href === 'file:///foo.js')

  t.alike(foo.imports['./bar'], { asset: 'file:///bar' })

  t.alike(result.return.assets, [new URL('file:///bar/a.txt')])

  t.alike(resolutions, ['file:///bar'], 'only the prefix is postresolved')
})

test('require.asset, directory without artifacts', (t) => {
  const prefixes = []

  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.asset('./bar')"
    }

    if (url.href === 'file:///bar/a.txt') {
      return 'hello a'
    }

    if (url.href === 'file:///bar/b.txt') {
      return 'hello b'
    }

    return null
  }

  function listPrefix(url, expand) {
    prefixes.push({ href: url.href, expand })

    if (url.href === 'file:///bar') {
      return [new URL('file:///bar/a.txt'), new URL('file:///bar/b.txt')]
    }

    return []
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { artifacts: false }, readModule, listPrefix)
  )

  const foo = result.values.find((value) => value.url.href === 'file:///foo.js')

  t.alike(foo.imports['./bar'], { asset: 'file:///bar' })

  t.alike(prefixes, [{ href: 'file:///bar', expand: false }])
})

test('require.asset, asset missing', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.asset('./missing')"
    }

    return null
  }

  t.exception(() => expandSync(traverse(new URL('file:///foo.js'), readModule)), {
    code: 'ASSET_NOT_FOUND'
  })
})

test('package.json#assets', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return ''
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo", "assets": ["bar/"] }'
    }

    if (url.href === 'file:///bar/baz.txt') {
      return 'hello world'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///bar/') {
      return [new URL('file:///bar/baz.txt')]
    }

    return []
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule, listPrefix))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: '',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo", "assets": ["bar/"] }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///bar/baz.txt'),
      source: 'hello world',
      type: constants.TEXT,
      naturalType: constants.TEXT,
      imports: { '#package': 'file:///package.json' },
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('package.json#assets, pattern match', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return ''
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo", "assets": ["bar/*.txt"] }'
    }

    if (url.href === 'file:///bar/baz.bin') {
      return '<binary blob>'
    }

    if (url.href === 'file:///bar/baz.txt') {
      return 'hello world'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///bar/') {
      return [new URL('file:///bar/baz.bin'), new URL('file:///bar/baz.txt')]
    }

    return []
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule, listPrefix))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: '',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo", "assets": ["bar/*.txt"] }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///bar/baz.txt'),
      source: 'hello world',
      type: constants.TEXT,
      naturalType: constants.TEXT,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('package.json#assets, negate', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return ''
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo", "assets": ["bar/", "!bar/qux.txt"] }'
    }

    if (url.href === 'file:///bar/baz.txt' || url.href === 'file:///bar/qux.txt') {
      return 'hello world'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///bar/') {
      return [new URL('file:///bar/baz.txt'), new URL('file:///bar/qux.txt')]
    }

    if (url.href === 'file:///bar/qux.txt') {
      return [new URL('file:///bar/qux.txt')]
    }

    return []
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule, listPrefix))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: '',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo", "assets": ["bar/", "!bar/qux.txt"] }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///bar/baz.txt'),
      source: 'hello world',
      type: constants.TEXT,
      naturalType: constants.TEXT,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('package.json#assets, negate with wildcard', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return ''
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo", "assets": ["bar/", "!bar/*.bin"] }'
    }

    if (url.href === 'file:///bar/baz.bin') {
      return '<binary>'
    }

    if (url.href === 'file:///bar/baz.txt') {
      return 'hello world'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///bar/') {
      return [new URL('file:///bar/baz.bin'), new URL('file:///bar/baz.txt')]
    }

    return []
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule, listPrefix))

  const urls = result.values.map((value) => value.url.href)

  t.absent(urls.includes('file:///bar/baz.bin'))
  t.ok(urls.includes('file:///bar/baz.txt'))
})

test('package.json#assets, conditional pattern', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return ''
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo", "assets": [{ "darwin": "darwin/", "linux": "linux/" }] }'
    }

    if (url.href === 'file:///darwin/baz.txt') {
      return 'hello darwin'
    }

    if (url.href === 'file:///linux/baz.txt') {
      return 'hello linux'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///darwin/') {
      return [new URL('file:///darwin/baz.txt')]
    }

    if (url.href === 'file:///linux/') {
      return [new URL('file:///linux/baz.txt')]
    }

    return []
  }

  {
    const result = expandSync(
      traverse(new URL('file:///foo.js'), { conditions: ['darwin'] }, readModule, listPrefix)
    )

    t.alike(result.values, [
      {
        url: new URL('file:///foo.js'),
        source: '',
        type: constants.SCRIPT,
        naturalType: constants.SCRIPT,
        imports: {
          '#package': 'file:///package.json'
        },
        lexer: {
          imports: [],
          exports: []
        }
      },
      {
        url: new URL('file:///package.json'),
        source: '{ "name": "foo", "assets": [{ "darwin": "darwin/", "linux": "linux/" }] }',
        type: constants.JSON,
        naturalType: constants.JSON,
        imports: {},
        lexer: {
          imports: [],
          exports: []
        }
      },
      {
        url: new URL('file:///darwin/baz.txt'),
        source: 'hello darwin',
        type: constants.TEXT,
        naturalType: constants.TEXT,
        imports: {
          '#package': 'file:///package.json'
        },
        lexer: {
          imports: [],
          exports: []
        }
      }
    ])
  }
  {
    const result = expandSync(
      traverse(new URL('file:///foo.js'), { conditions: ['linux'] }, readModule, listPrefix)
    )

    t.alike(result.values, [
      {
        url: new URL('file:///foo.js'),
        source: '',
        type: constants.SCRIPT,
        naturalType: constants.SCRIPT,
        imports: {
          '#package': 'file:///package.json'
        },
        lexer: {
          imports: [],
          exports: []
        }
      },
      {
        url: new URL('file:///package.json'),
        source: '{ "name": "foo", "assets": [{ "darwin": "darwin/", "linux": "linux/" }] }',
        type: constants.JSON,
        naturalType: constants.JSON,
        imports: {},
        lexer: {
          imports: [],
          exports: []
        }
      },
      {
        url: new URL('file:///linux/baz.txt'),
        source: 'hello linux',
        type: constants.TEXT,
        naturalType: constants.TEXT,
        imports: {
          '#package': 'file:///package.json'
        },
        lexer: {
          imports: [],
          exports: []
        }
      }
    ])
  }
})

test('package.json#assets, top-level conditional pattern', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return ''
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo", "assets": { "darwin": "darwin/", "linux": "linux/" } }'
    }

    if (url.href === 'file:///darwin/baz.txt') {
      return 'hello darwin'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///darwin/') {
      return [new URL('file:///darwin/baz.txt')]
    }

    if (url.href === 'file:///linux/') {
      return [new URL('file:///linux/baz.txt')]
    }

    return []
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { conditions: ['darwin'] }, readModule, listPrefix)
  )

  t.alike(
    result.values.map((value) => value.url.href),
    ['file:///foo.js', 'file:///package.json', 'file:///darwin/baz.txt']
  )

  t.alike(result.return.assets, [new URL('file:///darwin/baz.txt')])
})

function patternMatches(pattern, listed, opts) {
  const generator = traverse.patternMatches(pattern, new URL('file:///package.json'), [], opts)

  let next = generator.next()

  while (next.done !== true) {
    next = generator.next(listed[next.value.prefix.href] || [])
  }

  return next.value
}

test('patternMatches, conditional pattern', (t) => {
  const listed = {
    'file:///darwin/': [new URL('file:///darwin/a.txt'), new URL('file:///darwin/b.bin')],
    'file:///other/': [new URL('file:///other/c.txt')],
    'file:///shared/': [new URL('file:///shared/d.txt')]
  }

  const opts = { conditions: ['darwin'] }

  t.alike(patternMatches({ darwin: 'darwin/', default: 'other/' }, listed, opts), [
    new URL('file:///darwin/a.txt'),
    new URL('file:///darwin/b.bin')
  ])

  t.alike(patternMatches([{ darwin: ['darwin/', '!darwin/*.bin'] }, 'shared/'], listed, opts), [
    new URL('file:///darwin/a.txt'),
    new URL('file:///shared/d.txt')
  ])

  t.alike(
    patternMatches({ darwin: { arm64: 'darwin/' }, default: 'other/' }, listed, opts),
    [new URL('file:///other/c.txt')],
    'falls through to the next condition'
  )

  t.alike(
    patternMatches({ darwin: 'darwin/', linux: 'other/' }, listed, {
      conditions: [['darwin'], ['linux']]
    }),
    [
      new URL('file:///darwin/a.txt'),
      new URL('file:///darwin/b.bin'),
      new URL('file:///other/c.txt')
    ],
    'matches each condition subset'
  )
})

test('patternMatches, negate', (t) => {
  const listed = {
    'file:///bar/': [
      new URL('file:///bar/a.txt'),
      new URL('file:///bar/b.txt'),
      new URL('file:///bar/c.txt')
    ],
    'file:///bar/b.txt': [new URL('file:///bar/b.txt')],
    'file:///baz/': [new URL('file:///baz/d.txt')]
  }

  t.alike(
    patternMatches(['bar/', '!bar/b.txt'], listed),
    [new URL('file:///bar/a.txt'), new URL('file:///bar/c.txt')],
    'removes a match between others'
  )

  t.alike(
    patternMatches(['bar/', '!baz/'], listed),
    [new URL('file:///bar/a.txt'), new URL('file:///bar/b.txt'), new URL('file:///bar/c.txt')],
    'ignores a URL that was never matched'
  )

  t.alike(patternMatches(['!bar/'], listed), [], 'ignores a negation with no matches')
})

test('package.json#assets, listed as resolved', (t) => {
  const resolutions = []

  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return ''
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo", "assets": ["bar/"] }'
    }

    if (url.href === 'file:///bar/a.txt') {
      return 'hello a'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href !== 'file:///bar/') return []

    const urls = [new URL('file:///bar/a.txt')]

    urls.resolved = true

    return urls
  }

  function resolveModule(url) {
    resolutions.push(url.href)

    return url
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), readModule, listPrefix, null, resolveModule)
  )

  t.alike(result.return.assets, [new URL('file:///bar/a.txt')])

  t.alike(resolutions, [], 'the listed assets are not postresolved')
})

test('package.json#assets, also imported as module with type attribute', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar/baz.js', { with: { type: 'text' } })"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo", "assets": ["bar/"] }'
    }

    if (url.href === 'file:///bar/baz.js') {
      return 'module.exports = 42'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///bar/') {
      return [new URL('file:///bar/baz.js')]
    }

    return []
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule, listPrefix))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "require('./bar/baz.js', { with: { type: 'text' } })",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json',
        './bar/baz.js': 'file:///bar/baz.js'
      },
      lexer: {
        imports: [
          {
            specifier: './bar/baz.js',
            type: REQUIRE,
            names: [],
            attributes: { type: 'text' },
            position: [0, 9, 21]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo", "assets": ["bar/"] }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///bar/baz.js'),
      source: 'module.exports = 42',
      type: constants.TEXT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])

  t.alike(result.return.assets, [new URL('file:///bar/baz.js')])
})

test('package with null json', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return 'module.exports = 42'
    }

    if (url.href === 'file:///package.json') {
      return 'null'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  const urls = result.values.map((value) => value.url.href)

  t.ok(urls.includes('file:///foo.js'))
  t.absent(urls.includes('file:///package.json'))
})

test('resolutions map', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return "const baz = require('./baz.js')"
    }

    if (url.href === 'file:///baz.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      './bar.js': 'file:///bar.js'
    },
    'file:///bar.js': {
      './baz.js': 'file:///baz.js'
    },
    'file:///baz.js': {}
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require('./bar.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.js': 'file:///bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 29]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: "const baz = require('./baz.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './baz.js': 'file:///baz.js'
      },
      lexer: {
        imports: [
          {
            specifier: './baz.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 29]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///baz.js'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('resolutions map, partial', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return "const baz = require('./baz.js')"
    }

    if (url.href === 'file:///baz.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      './bar.js': 'file:///bar.js'
    },
    'file:///baz.js': {}
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require('./bar.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.js': 'file:///bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 29]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: "const baz = require('./baz.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './baz.js': 'file:///baz.js'
      },
      lexer: {
        imports: [
          {
            specifier: './baz.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 29]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///baz.js'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('resolutions map, module missing', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js')"
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      './bar.js': 'file:///bar.js'
    }
  }

  t.exception(() => expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule)), {
    code: 'MODULE_NOT_FOUND'
  })
})

test('resolutions map, builtin', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js')"
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      './bar.js': 'builtin:bar.js'
    }
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require('./bar.js')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.js': 'builtin:bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 29]
          }
        ],
        exports: []
      }
    }
  ])
})

test('resolutions map, webassembly addon', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///prebuilds/wasi-wasm32/foo.wasm') {
      return '<webassembly>'
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      '.': { addon: 'file:///prebuilds/wasi-wasm32/foo.wasm' }
    },
    'file:///prebuilds/wasi-wasm32/foo.wasm': {}
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule))

  t.alike(result.values[1], {
    url: new URL('file:///prebuilds/wasi-wasm32/foo.wasm'),
    source: '<webassembly>',
    type: constants.ADDON,
    naturalType: constants.SCRIPT,
    imports: {},
    lexer: {
      imports: [],
      exports: []
    }
  })

  t.alike(result.return.addons, [new URL('file:///prebuilds/wasi-wasm32/foo.wasm')])
})

test('resolutions map, addons of other hosts left out', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') return "const bar = require.addon('.')"
    if (url.href === 'file:///prebuilds/darwin-arm64/foo.bare') return '<native code>'

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      '.': {
        addon: {
          darwin: { arm64: 'file:///prebuilds/darwin-arm64/foo.bare' },
          linux: { x64: 'file:///prebuilds/linux-x64/foo.bare' }
        }
      }
    }
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { resolutions, hosts: ['darwin-arm64'] }, readModule)
  )

  t.alike(result.return.addons, [new URL('file:///prebuilds/darwin-arm64/foo.bare')])

  t.exception(
    () =>
      expandSync(
        traverse(new URL('file:///foo.js'), { resolutions, hosts: ['linux-x64'] }, readModule)
      ),
    /MODULE_NOT_FOUND/
  )
})

test('resolutions map, addon of a host that falls back to the default', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') return "const bar = require.addon('.')"
    if (url.href === 'file:///prebuilds/ios-arm64/foo.bare') return '<native code>'

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      '.': {
        addon: {
          ios: {
            arm64: {
              simulator: 'file:///prebuilds/ios-arm64-simulator/foo.bare',
              default: 'file:///prebuilds/ios-arm64/foo.bare'
            }
          }
        }
      }
    }
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { resolutions, hosts: ['ios-arm64'] }, readModule)
  )

  t.alike(result.return.addons, [new URL('file:///prebuilds/ios-arm64/foo.bare')])
})

test('resolutions map lexes the source it was given', (t) => {
  const source = "module.exports = require('./bar.js')"

  function readModule(url) {
    if (url.href === 'file:///foo.js') return source
    if (url.href === 'file:///bar.js') return 'module.exports = 42'

    return null
  }

  // A resolutions map says what a specifier resolves to, not what the source
  // declared. The two answer different questions, so a preresolved module
  // reports the same lexer as one that was resolved here.
  const preresolved = expandSync(
    traverse(
      new URL('file:///foo.js'),
      {
        resolutions: {
          'file:///foo.js': { './bar.js': 'file:///bar.js' },
          'file:///bar.js': {}
        }
      },
      readModule
    )
  )

  const resolved = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(preresolved.values[0].lexer, resolved.values[0].lexer, 'the same lexer either way')

  t.alike(preresolved.values[0].lexer, {
    imports: [
      {
        specifier: './bar.js',
        type: REQUIRE | REEXPORT,
        names: [],
        attributes: {},
        position: [17, 26, 34]
      }
    ],
    exports: []
  })
})

test('resolutions map, #package entry', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return 'module.exports = 42'
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      '#package': 'file:///package.json'
    },
    'file:///package.json': {}
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "name": "foo" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('resolutions map, #package entry declaring a module type', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "import bar from './bar.js'"
    }

    if (url.href === 'file:///bar.js') {
      return 'export default 42'
    }

    if (url.href === 'file:///package.json') {
      return '{ "type": "module" }'
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      '#package': 'file:///package.json',
      './bar.js': 'file:///bar.js'
    },
    'file:///bar.js': {
      '#package': 'file:///package.json'
    },
    'file:///package.json': {}
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule))

  const types = new Map(result.values.map((value) => [value.url.href, value.type]))

  t.is(types.get('file:///foo.js'), constants.MODULE)
  t.is(types.get('file:///bar.js'), constants.MODULE)
})

test('resolutions map, missing #package entry', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      '#package': 'file:///package.json'
    }
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule))

  const urls = result.values.map((value) => value.url.href)

  t.ok(urls.includes('file:///foo.js'))
  t.absent(urls.includes('file:///package.json'))
})

test('resolutions map, asset entry', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return "export default require.asset('./bar.txt')"
    }

    if (url.href === 'file:///bar.txt') {
      return 'hello world'
    }

    return null
  }

  const resolutions = {
    'file:///foo.mjs': {
      './bar.txt': { asset: 'file:///bar.txt' }
    },
    'file:///bar.txt': {}
  }

  const result = expandSync(traverse(new URL('file:///foo.mjs'), { resolutions }, readModule))

  t.alike(result.return.assets, [new URL('file:///bar.txt')])

  const foo = result.values.find((value) => value.url.href === 'file:///foo.mjs')

  t.is(foo.lexer.exports.length, 1)
  t.is(foo.lexer.exports[0].name, 'default')

  const bar = result.values.find((value) => value.url.href === 'file:///bar.txt')

  t.is(bar.type, constants.TEXT)
})

// A traversal handed the imports it recorded must arrive at the same graph, as
// that is what a bundle or a loader does with them.
test('resolutions map from a traversal, asset', (t) => {
  const result = roundTrip({
    'file:///foo.js': "require.asset('./bar.md')",
    'file:///bar.md': '# Changelog'
  })

  t.alike(result.imports, { './bar.md': { asset: 'file:///bar.md' } })
  t.alike(result.recorded.return.assets, [new URL('file:///bar.md')])
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, module and asset', (t) => {
  const result = roundTrip({
    'file:///foo.js': "require('./bar.js'), require.asset('./bar.js')",
    'file:///bar.js': 'module.exports = 42'
  })

  t.alike(result.imports, {
    './bar.js': { require: 'file:///bar.js', asset: 'file:///bar.js' }
  })
  t.alike(result.recorded.return.assets, [new URL('file:///bar.js')])
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, asset through conditional exports', (t) => {
  const result = roundTrip({
    'file:///foo.js': "require.asset('bar')",
    'file:///node_modules/bar/package.json': '{ "exports": { "default": "./bar.md" } }',
    'file:///node_modules/bar/bar.md': '# Changelog'
  })

  t.alike(result.imports, {
    bar: { asset: 'file:///node_modules/bar/bar.md' }
  })
  t.alike(result.recorded.return.assets, [new URL('file:///node_modules/bar/bar.md')])
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, asset missing, deferred', (t) => {
  const result = roundTrip(
    {
      'file:///foo.js': "require.asset('./bar.md')"
    },
    { deferUnresolved: true }
  )

  t.alike(result.imports, { './bar.md': { asset: 'deferred:./bar.md' } })
  t.alike(result.recorded.return.assets, [])
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, asset directory', (t) => {
  const result = roundTrip({
    'file:///foo.js': "require.asset('./bar')",
    'file:///bar/a.md': '# A',
    'file:///bar/b/c.md': '# C'
  })

  t.alike(result.imports, { './bar': { asset: 'file:///bar' } })
  t.alike(result.recorded.return.assets, [
    new URL('file:///bar/a.md'),
    new URL('file:///bar/b/c.md')
  ])
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, asset directory with trailing slash', (t) => {
  const result = roundTrip(
    {
      'file:///foo.js': "require.asset('./bar/')",
      'file:///bar/a.md': '# A'
    },
    { resolve: traverse.resolve.bare }
  )

  t.alike(result.imports, { './bar/': { asset: 'file:///bar/' } })
  t.alike(result.recorded.return.assets, [new URL('file:///bar/a.md')])
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, asset directory holding a module', (t) => {
  const result = roundTrip({
    'file:///foo.js': "require.asset('./bar')",
    'file:///bar/a.js': "require('./b.js')",
    'file:///bar/b.js': 'module.exports = 42'
  })

  t.alike(result.recorded.return.assets, [new URL('file:///bar/a.js'), new URL('file:///bar/b.js')])
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, asset directory without artifacts', (t) => {
  const result = roundTrip(
    {
      'file:///foo.js': "require.asset('./bar')",
      'file:///bar/a.md': '# A'
    },
    { artifacts: false }
  )

  t.alike(result.imports, { './bar': { asset: 'file:///bar' } })
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map, asset entry missing', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require.asset('./bar')"
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      './bar': { asset: 'file:///bar' }
    }
  }

  t.exception(() => expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule)), {
    code: 'MODULE_NOT_FOUND'
  })
})

test('resolutions map, asset entry not listed but probed', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require.asset('./bar')"
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      './bar': { asset: 'file:///bar' }
    }
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      { resolutions },
      readModule,
      () => [],
      () => true
    )
  )

  t.alike(result.return.assets, [new URL('file:///bar')])
})

test('require.addon, builtin matched by an addon condition', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo", "version": "1.2.3" }'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      { builtins: [{ addon: 'foo' }], resolve: traverse.resolve.bare },
      readModule
    )
  )

  t.alike(
    result.values[0].imports['.'],
    { addon: 'builtin:foo@1.2.3' },
    'the addon condition is not repeated'
  )
})

test('resolutions map, artifact entry with repeated conditions', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require.addon('.'), require.asset('./bar.txt')"
    }

    if (url.href === 'file:///bar.txt') {
      return 'hello world'
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      '.': { addon: { addon: 'builtin:foo' } },
      './bar.txt': { asset: { asset: 'file:///bar.txt' } }
    }
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule))

  const foo = result.values.find((value) => value.url.href === 'file:///foo.js')

  t.alike(foo.imports, {
    '.': { addon: 'builtin:foo' },
    './bar.txt': { asset: 'file:///bar.txt' }
  })
  t.alike(result.return.addons, [new URL('builtin:foo')])
  t.alike(result.return.assets, [new URL('file:///bar.txt')])
})

test('resolutions map from a traversal, addon', (t) => {
  const result = roundTrip(
    {
      'file:///foo.js': "require.addon('.')",
      'file:///package.json': '{ "name": "foo" }',
      'file:///prebuilds/host/foo.bare': '<native code>'
    },
    { host, extensions: ['.bare'] }
  )

  t.alike(result.imports['.'], { addon: 'file:///prebuilds/host/foo.bare' })
  t.alike(result.recorded.return.addons, [new URL('file:///prebuilds/host/foo.bare')])
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, linked addon', (t) => {
  const result = roundTrip(
    {
      'file:///foo.js': "require.addon('.')",
      'file:///package.json': '{ "name": "foo" }'
    },
    { host: 'darwin-arm64', extensions: ['.bare'] }
  )

  t.alike(result.imports['.'], { addon: 'linked:foo.framework/foo' })
  t.alike(result.recorded.return.addons, [new URL('linked:foo.framework/foo')])
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, addon for several hosts', (t) => {
  const result = roundTrip(
    {
      'file:///foo.js': "require.addon('.')",
      'file:///package.json': '{ "name": "foo" }',
      'file:///prebuilds/host-a/foo.bare': '<native code a>',
      'file:///prebuilds/host-b/foo.bare': '<native code b>'
    },
    { hosts: ['host-a', 'host-b'], extensions: ['.bare'] }
  )

  t.alike(result.imports['.'], {
    addon: {
      a: 'file:///prebuilds/host-a/foo.bare',
      b: 'file:///prebuilds/host-b/foo.bare'
    }
  })
  t.alike(result.recorded.return.addons, [
    new URL('file:///prebuilds/host-a/foo.bare'),
    new URL('file:///prebuilds/host-b/foo.bare')
  ])
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, webassembly addon', (t) => {
  const result = roundTrip(
    {
      'file:///foo.js': "require.addon('.')",
      'file:///package.json': '{ "name": "foo" }',
      'file:///prebuilds/wasi-wasm32/foo.wasm': '<webassembly>'
    },
    { hosts: [host, 'wasi-wasm32'], extensions: ['.bare'] }
  )

  const addon = result.preresolved.values.find(
    (value) => value.url.href === 'file:///prebuilds/wasi-wasm32/foo.wasm'
  )

  t.alike(result.imports['.'], { addon: 'file:///prebuilds/wasi-wasm32/foo.wasm' })
  t.is(addon.type, constants.ADDON)
  t.is(addon.source, '<webassembly>')
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, type attribute', (t) => {
  const result = roundTrip({
    'file:///foo.js': "require('./bar.txt', { with: { type: 'binary' } })",
    'file:///bar.txt': '<binary>'
  })

  const bar = result.preresolved.values.find((value) => value.url.href === 'file:///bar.txt')

  t.is(bar.type, constants.BINARY)
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, type attribute on static import', (t) => {
  const result = roundTrip({
    'file:///foo.js': "import bar from './bar.txt' with { type: 'binary' }",
    'file:///bar.txt': '<binary>'
  })

  const bar = result.preresolved.values.find((value) => value.url.href === 'file:///bar.txt')

  t.is(bar.type, constants.BINARY)
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map from a traversal, addon missing, deferred', (t) => {
  const result = roundTrip(
    {
      'file:///foo.js': "require.addon('./bar')"
    },
    { deferUnresolved: true }
  )

  t.alike(result.imports, { './bar': { addon: 'deferred:./bar' } })
  t.alike(result.recorded.return.addons, [])
  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map, asset entry beside other conditions', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar'), require.asset('./bar'), require.asset('./baz')"
    }

    if (url.href === 'file:///bar.js' || url.href === 'file:///baz.js') {
      return 'module.exports = 42'
    }

    if (url.href === 'file:///bar.md' || url.href === 'file:///baz.md') {
      return '# Changelog'
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      './bar': {
        default: 'file:///bar.js',
        asset: 'file:///bar.md'
      },
      './baz': {
        require: 'file:///baz.js',
        import: 'file:///baz.js',
        asset: { bare: 'file:///baz.md', default: 'file:///baz.md' }
      }
    }
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule))

  const foo = result.values.find((value) => value.url.href === 'file:///foo.js')

  t.alike(
    Object.entries(foo.imports['./bar']),
    [
      ['asset', 'file:///bar.md'],
      ['default', 'file:///bar.js']
    ],
    'the asset is kept ahead of the default'
  )

  t.alike(
    Object.entries(foo.imports['./baz']),
    [
      ['asset', 'file:///baz.md'],
      ['default', 'file:///baz.js']
    ],
    'the other conditions are compressed on their own'
  )

  t.alike(result.return.assets, [new URL('file:///bar.md'), new URL('file:///baz.md')])
})

test('resolutions map, nested conditional entry', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      './bar.js': { default: 'file:///bar.js' }
    },
    'file:///bar.js': {}
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule))

  const urls = result.values.map((value) => value.url.href)

  t.ok(urls.includes('file:///bar.js'))
})

test('imports map', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('bar')"
    }

    if (url.href === 'file:///bar.js') {
      return "const baz = require('baz')"
    }

    if (url.href === 'file:///baz.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const imports = {
    bar: 'file:///bar.js',
    baz: 'file:///baz.js'
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { imports }, readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require('bar')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        bar: 'file:///bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: 'bar',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 24]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: "const baz = require('baz')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        baz: 'file:///baz.js'
      },
      lexer: {
        imports: [
          {
            specifier: 'baz',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 24]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///baz.js'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('imports map, deferred', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('bar')"
    }

    if (url.href === 'file:///bar.js') {
      return "const baz = require('baz')"
    }

    return null
  }

  const imports = {
    bar: 'file:///bar.js',
    baz: 'qux'
  }

  const defer = ['qux']

  const result = expandSync(traverse(new URL('file:///foo.js'), { imports, defer }, readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require('bar')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        bar: 'file:///bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: 'bar',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 24]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: "const baz = require('baz')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        baz: 'deferred:qux'
      },
      lexer: {
        imports: [
          {
            specifier: 'baz',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 24]
          }
        ],
        exports: []
      }
    }
  ])
})

test('conditional imports, conditions matrix', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('#bar')"
    }

    if (url.href === 'file:///a.js') {
      return "module.exports = 'a'"
    }

    if (url.href === 'file:///b.js') {
      return "module.exports = 'b'"
    }

    if (url.href === 'file:///c.js') {
      return "module.exports = 'c'"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo", "imports": { "#bar": { "a": "./a.js", "b": "./b.js", "c": "./c.js" } } }'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { conditions: [['a'], ['b']] }, readModule)
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require('#bar')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json',
        '#bar': { a: 'file:///a.js', b: 'file:///b.js' }
      },
      lexer: {
        imports: [
          {
            specifier: '#bar',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 25]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source:
        '{ "name": "foo", "imports": { "#bar": { "a": "./a.js", "b": "./b.js", "c": "./c.js" } } }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///a.js'),
      source: "module.exports = 'a'",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///b.js'),
      source: "module.exports = 'b'",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        '#package': 'file:///package.json'
      },
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('imports attribute', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js', { with: { imports: './imports.json' } })"
    }

    if (url.href === 'file:///bar.js') {
      return "const baz = require('baz')"
    }

    if (url.href === 'file:///baz.js') {
      return 'module.exports = 42'
    }

    if (url.href === 'file:///imports.json') {
      return '{ "baz": "/baz.js" }'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require('./bar.js', { with: { imports: './imports.json' } })",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './imports.json': 'file:///imports.json',
        './bar.js': 'file:///bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.js',
            type: REQUIRE,
            names: [],
            attributes: { imports: './imports.json' },
            position: [12, 21, 29]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///imports.json'),
      source: '{ "baz": "/baz.js" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: "const baz = require('baz')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        baz: 'file:///baz.js'
      },
      lexer: {
        imports: [
          {
            specifier: 'baz',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 24]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///baz.js'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('imports attribute, nested imports form', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js', { with: { imports: './imports.json' } })"
    }

    if (url.href === 'file:///bar.js') {
      return "const baz = require('baz')"
    }

    if (url.href === 'file:///baz.js') {
      return 'module.exports = 42'
    }

    if (url.href === 'file:///imports.json') {
      return '{ "imports": { "baz": "/baz.js" } }'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  const bar = result.values.find((value) => value.url.href === 'file:///bar.js')

  t.alike(bar.imports, { baz: 'file:///baz.js' })
})

test('imports attribute, invalid imports map', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js', { with: { imports: './imports.json' } })"
    }

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    if (url.href === 'file:///imports.json') {
      return '42'
    }

    return null
  }

  t.exception(() => expandSync(traverse(new URL('file:///foo.js'), readModule)), {
    code: 'INVALID_IMPORTS_MAP'
  })
})

test('aliases, .ts to .js', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.ts') {
      return "const bar = require('./bar.ts')"
    }

    if (url.href === 'file:///bar.ts') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.ts'), { aliases: { '.ts': '.js' } }, readModule)
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require('./bar.ts')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.ts': 'file:///bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.ts',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 29]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('.jsx and .tsx are found without their extension, and typed as .js and .ts', (t) => {
  function readModule(url) {
    if (url.href === 'file:///package.json') return '{ "type": "module" }'
    if (url.href === 'file:///foo.js') return "import './bar'\nimport './baz'"
    if (url.href === 'file:///bar.jsx') return 'export default <Bar />'
    if (url.href === 'file:///baz.tsx') return 'export default <Baz /> as Element'

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { resolve: traverse.resolve.bare }, readModule)
  )

  t.alike(
    result.values
      .filter((value) => !value.url.href.endsWith('package.json'))
      .map((value) => [value.url.href, value.type]),
    [
      ['file:///foo.js', constants.MODULE],
      ['file:///bar.jsx', constants.MODULE],
      ['file:///baz.tsx', constants.MODULE]
    ]
  )
})

test('aliases, .mts to .mjs', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.mts') {
      return "import './bar.mts'"
    }

    if (url.href === 'file:///bar.mts') {
      return 'export default 42'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.mts'), { aliases: { '.mts': '.mjs' } }, readModule)
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.mjs'),
      source: "import './bar.mts'",
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {
        './bar.mts': 'file:///bar.mjs'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.mts',
            type: IMPORT,
            names: [],
            attributes: {},
            position: [0, 8, 17]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.mjs'),
      source: 'export default 42',
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {},
      lexer: {
        imports: [],
        exports: [{ name: 'default', position: [0, 7, 14] }]
      }
    }
  ])
})

test('typeFor takes precedence over the extension but not over a type attribute', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return "import './bar.mjs'\nimport './baz.mjs' with { type: 'module' }"
    }

    if (url.href === 'file:///bar.mjs' || url.href === 'file:///baz.mjs') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.mjs'), { typeFor: () => constants.SCRIPT }, readModule)
  )

  t.alike(
    Object.fromEntries(
      result.values.map(({ url, type, naturalType }) => [url.href, { type, naturalType }])
    ),
    {
      'file:///foo.mjs': { type: constants.SCRIPT, naturalType: constants.SCRIPT },
      'file:///bar.mjs': { type: constants.SCRIPT, naturalType: constants.SCRIPT },
      'file:///baz.mjs': { type: constants.MODULE, naturalType: constants.SCRIPT }
    }
  )
})

test('typeFor falls back to the extension when no type is recorded', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return 'export default 42'
    }

    return null
  }

  for (const type of [undefined, 0]) {
    const result = expandSync(
      traverse(new URL('file:///foo.mjs'), { typeFor: () => type }, readModule)
    )

    t.is(result.values[0].type, constants.MODULE, `typeFor returns ${type}`)
  }
})

test('aliases, .ts to .js with defaultType MODULE', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.ts') {
      return "import './bar.ts'"
    }

    if (url.href === 'file:///bar.ts') {
      return 'export default 42'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.ts'),
      {
        defaultType: traverse.constants.MODULE,
        aliases: { '.ts': '.js' }
      },
      readModule
    )
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "import './bar.ts'",
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: { './bar.ts': 'file:///bar.js' },
      lexer: {
        imports: [
          {
            specifier: './bar.ts',
            type: IMPORT,
            names: [],
            attributes: {},
            position: [0, 8, 16]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: 'export default 42',
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {},
      lexer: {
        imports: [],
        exports: [{ name: 'default', position: [0, 7, 14] }]
      }
    }
  ])
})

test('aliases, extensionless .ts to .js, bare resolver', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.ts') {
      return "const bar = require('./bar')"
    }

    if (url.href === 'file:///bar.ts') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.ts'),
      { resolve: traverse.resolve.bare, aliases: { '.ts': '.js' } },
      readModule
    )
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: "const bar = require('./bar')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: { './bar': 'file:///bar.js' },
      lexer: {
        imports: [
          {
            specifier: './bar',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 26]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('aliases, extensionless .cts to .cjs, bare resolver', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.cts') {
      return "const bar = require('./bar')"
    }

    if (url.href === 'file:///bar.cts') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.cts'),
      { resolve: traverse.resolve.bare, aliases: { '.cts': '.cjs' } },
      readModule
    )
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.cjs'),
      source: "const bar = require('./bar')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: { './bar': 'file:///bar.cjs' },
      lexer: {
        imports: [
          {
            specifier: './bar',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 26]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.cjs'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('aliases, extensionless .mts to .mjs, bare resolver', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.mts') {
      return "import './bar'"
    }

    if (url.href === 'file:///bar.mts') {
      return 'export default 42'
    }

    return null
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.mts'),
      { resolve: traverse.resolve.bare, aliases: { '.mts': '.mjs' } },
      readModule
    )
  )

  t.alike(result.values, [
    {
      url: new URL('file:///foo.mjs'),
      source: "import './bar'",
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {
        './bar': 'file:///bar.mjs'
      },
      lexer: {
        imports: [
          {
            specifier: './bar',
            type: IMPORT,
            names: [],
            attributes: {},
            position: [0, 8, 13]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.mjs'),
      source: 'export default 42',
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {},
      lexer: {
        imports: [],
        exports: [{ name: 'default', position: [0, 7, 14] }]
      }
    }
  ])
})

test('aliases, url without extension is unchanged', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo'), { aliases: { '.ts': '.js' } }, readModule)
  )

  const urls = result.values.map((value) => value.url.href)

  t.ok(urls.includes('file:///foo'))
})

test('require, TypeScript source', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.ts') {
      return "const bar: number = require('./bar.ts')"
    }

    if (url.href === 'file:///bar.ts') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.ts'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.ts'),
      source: "const bar: number = require('./bar.ts')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: { './bar.ts': 'file:///bar.ts' },
      lexer: {
        imports: [
          {
            specifier: './bar.ts',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [20, 29, 37]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.ts'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('require, TypeScript source, .cts', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.cts') {
      return "const bar = require('./bar.cts')"
    }

    if (url.href === 'file:///bar.cts') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.cts'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.cts'),
      source: "const bar = require('./bar.cts')",
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        './bar.cts': 'file:///bar.cts'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.cts',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [12, 21, 30]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.cts'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('import, TypeScript source, .mts', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.mts') {
      return "import { type Bar, baz } from './bar.mts'"
    }

    if (url.href === 'file:///bar.mts') {
      return 'export type Bar = number\nexport const baz = 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.mts'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.mts'),
      source: "import { type Bar, baz } from './bar.mts'",
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {
        './bar.mts': 'file:///bar.mts'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.mts',
            type: IMPORT,
            names: ['baz'],
            attributes: {},
            position: [0, 31, 40]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.mts'),
      source: 'export type Bar = number\nexport const baz = 42',
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {},
      lexer: {
        imports: [],
        exports: [{ name: 'baz', position: [25, 38, 41] }]
      }
    }
  ])
})

test('import, TypeScript source, package type module', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.ts') {
      return "import './bar.ts'"
    }

    if (url.href === 'file:///package.json') {
      return '{ "type": "module" }'
    }

    if (url.href === 'file:///bar.ts') {
      return 'export default 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.ts'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.ts'),
      source: "import './bar.ts'",
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: {
        '#package': 'file:///package.json',
        './bar.ts': 'file:///bar.ts'
      },
      lexer: {
        imports: [
          {
            specifier: './bar.ts',
            type: IMPORT,
            names: [],
            attributes: {},
            position: [0, 8, 16]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "type": "module" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.ts'),
      source: 'export default 42',
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: { '#package': 'file:///package.json' },
      lexer: {
        imports: [],
        exports: [{ name: 'default', position: [0, 7, 14] }]
      }
    }
  ])
})

test('import, extensionless, package type module', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo') {
      return 'export {}'
    }

    if (url.href === 'file:///package.json') {
      return '{ "type": "module" }'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo'), readModule))

  t.alike(result.values, [
    {
      url: new URL('file:///foo'),
      source: 'export {}',
      type: constants.MODULE,
      naturalType: constants.MODULE,
      imports: { '#package': 'file:///package.json' },
      lexer: {
        imports: [],
        exports: []
      }
    },
    {
      url: new URL('file:///package.json'),
      source: '{ "type": "module" }',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('package without type, module type follows syntax', (t) => {
  const modules = {
    'file:///foo.js': "import './bar.js'\nrequire('./baz.js')",
    'file:///bar.js': 'export default 42',
    'file:///baz.js': "require('./qux.js')\nimport('./bar.js')",
    'file:///qux.js': 'console.log(import.meta.url)',
    'file:///package.json': '{ "name": "foo" }'
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), (url) => modules[url.href] ?? null))

  t.alike(
    result.values.map((value) => [value.url.href, value.type, value.naturalType]),
    [
      ['file:///foo.js', constants.MODULE, constants.MODULE],
      ['file:///package.json', constants.JSON, constants.JSON],
      ['file:///bar.js', constants.MODULE, constants.MODULE],
      ['file:///baz.js', constants.SCRIPT, constants.SCRIPT],
      ['file:///qux.js', constants.MODULE, constants.MODULE]
    ]
  )
})

test('package type commonjs, module type ignores syntax', (t) => {
  const modules = {
    'file:///foo.js': 'export default 42',
    'file:///package.json': '{ "type": "commonjs" }'
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), (url) => modules[url.href] ?? null))

  t.is(result.values[0].type, constants.SCRIPT)
})

test('package without type, module of module syntax imported with and without type attribute', (t) => {
  const modules = {
    'file:///foo.js': "import './baz.js' with { type: 'module' }\nimport './bar.js'",
    'file:///bar.js': "import './baz.js'",
    'file:///baz.js': 'export default 42'
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), (url) => modules[url.href] ?? null))

  t.alike(
    result.values.map((value) => value.type),
    [constants.MODULE, constants.MODULE, constants.MODULE]
  )
})

test('package without type, module type follows syntax, resolutions map', (t) => {
  const result = roundTrip({
    'file:///foo.js': "import './bar.js'",
    'file:///bar.js': 'module.exports = 42'
  })

  t.alike(
    result.preresolved.values.map((value) => [value.url.href, value.type]),
    [
      ['file:///bar.js', constants.SCRIPT],
      ['file:///foo.js', constants.MODULE]
    ]
  )
  t.alike(result.preresolved.values, result.recorded.values)
})

test('require, bundle extension', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.bundle')"
    }

    if (url.href === 'file:///bar.bundle') {
      return new Bundle().toBuffer()
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  const bar = result.values.find((value) => value.url.href === 'file:///bar.bundle')

  t.is(bar.type, constants.BUNDLE)
})

test('require, bundle with addons and assets', (t) => {
  const bar = new Bundle()

  bar.addons = ['/../prebuilds/host/bar.bare']
  bar.assets = ['/asset.txt']

  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.bundle')"
    }

    if (url.href === 'file:///bar.bundle') {
      return bar.toBuffer()
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.return.addons, [new URL('file:///prebuilds/host/bar.bare')])
  t.alike(result.return.assets, [new URL('file:///bar.bundle/asset.txt')])
})

test('bundle entry, mount', (t) => {
  const foo = new Bundle()

  foo.addons = ['/../prebuilds/host/foo.bare']
  foo.assets = ['/asset.txt']

  function readModule(url) {
    if (url.href === 'file:///app/foo.bundle') {
      return foo.toBuffer()
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///app/foo.bundle'), { mount: 'file:///root/' }, readModule)
  )

  t.alike(result.return.addons, [new URL('file:///prebuilds/host/foo.bare')])
  t.alike(result.return.assets, [new URL('file:///root/asset.txt')])
})

test('mount does not apply to nested bundles', (t) => {
  const bar = new Bundle()

  bar.assets = ['/asset.txt']

  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.bundle')"
    }

    if (url.href === 'file:///bar.bundle') {
      return bar.toBuffer()
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { mount: 'file:///root' }, readModule)
  )

  t.alike(result.return.assets, [new URL('file:///bar.bundle/asset.txt')])
})

test('require, bundle with addons and assets, preresolved', (t) => {
  const bar = new Bundle()

  bar.addons = ['/../prebuilds/host/bar.bare']

  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.bundle')"
    }

    if (url.href === 'file:///bar.bundle') {
      return bar.toBuffer()
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': { './bar.bundle': 'file:///bar.bundle' },
    'file:///bar.bundle': {}
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule))

  t.alike(result.return.addons, [new URL('file:///prebuilds/host/bar.bare')])
})

test('require, bundle without artifacts', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.bundle')"
    }

    if (url.href === 'file:///bar.bundle') {
      return '<not a bundle>'
    }

    return null
  }

  t.execution(() =>
    expandSync(traverse(new URL('file:///foo.js'), { artifacts: false }, readModule))
  )
})

test('require with bundle type attribute', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.js', { with: { type: 'bundle' } })"
    }

    if (url.href === 'file:///bar.js') {
      return new Bundle().toBuffer()
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  const bar = result.values.find((value) => value.url.href === 'file:///bar.js')

  t.is(bar.type, constants.BUNDLE)
})

test('require, binary extension', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.bin')"
    }

    if (url.href === 'file:///bar.bin') {
      return '<binary>'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  const bar = result.values.find((value) => value.url.href === 'file:///bar.bin')

  t.is(bar.type, constants.BINARY)
})

test('require with binary type attribute', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.js', { with: { type: 'binary' } })"
    }

    if (url.href === 'file:///bar.js') {
      return '<binary>'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  const bar = result.values.find((value) => value.url.href === 'file:///bar.js')

  t.is(bar.type, constants.BINARY)
})

test('require with binary type attribute, resolutions map', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.js', { with: { type: 'binary' } })"
    }

    if (url.href === 'file:///bar.js') {
      return '<binary>'
    }

    return null
  }

  const resolutions = {
    'file:///foo.js': {
      './bar.js': 'file:///bar.js'
    },
    'file:///bar.js': {}
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), { resolutions }, readModule))

  const bar = result.values.find((value) => value.url.href === 'file:///bar.js')

  t.is(bar.type, constants.BINARY)
  t.is(bar.naturalType, constants.SCRIPT)
})

test('require with module type attribute', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.js', { with: { type: 'module' } })"
    }

    if (url.href === 'file:///bar.js') {
      return 'export default 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  const bar = result.values.find((value) => value.url.href === 'file:///bar.js')

  t.is(bar.type, constants.MODULE)
})

test('require with addon type attribute', (t) => {
  const probed = []

  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.js', { with: { type: 'addon' } })"
    }

    if (url.href === 'file:///bar.js') {
      return '<native code>'
    }

    return null
  }

  function probeModule(url) {
    probed.push(url.href)

    return undefined
  }

  expandSync(traverse(new URL('file:///foo.js'), readModule, null, probeModule))

  t.alike(probed, ['file:///bar.js'])
})

test('require with unknown type attribute', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.js', { with: { type: 'unknown' } })"
    }

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  const bar = result.values.find((value) => value.url.href === 'file:///bar.js')

  t.is(bar.type, 0)
})

test('require, unknown extension falls through to default type', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require('./bar.css')"
    }

    if (url.href === 'file:///bar.css') {
      return 'body {}'
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  const bar = result.values.find((value) => value.url.href === 'file:///bar.css')

  t.is(bar.type, constants.SCRIPT)
})

test('conditional exports resolve per condition', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return "import 'pkg'\nrequire('pkg')"
    }

    if (url.href === 'file:///node_modules/pkg/package.json') {
      return '{ "exports": { "import": "./esm.mjs", "require": "./cjs.cjs" } }'
    }

    if (url.href === 'file:///node_modules/pkg/esm.mjs') {
      return 'export default 1'
    }

    if (url.href === 'file:///node_modules/pkg/cjs.cjs') {
      return 'module.exports = 2'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.mjs'), { resolve: traverse.resolve.bare }, readModule)
  )

  const foo = result.values.find((value) => value.url.href === 'file:///foo.mjs')

  t.alike(foo.imports, {
    pkg: {
      import: 'file:///node_modules/pkg/esm.mjs',
      require: 'file:///node_modules/pkg/cjs.cjs'
    }
  })

  t.alike(result.values.map((value) => value.url.href).sort(), [
    'file:///foo.mjs',
    'file:///node_modules/pkg/cjs.cjs',
    'file:///node_modules/pkg/esm.mjs',
    'file:///node_modules/pkg/package.json'
  ])
})

test('conditional exports collapse when equal', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return "import 'pkg'\nrequire('pkg')"
    }

    if (url.href === 'file:///node_modules/pkg/package.json') {
      return '{ "exports": "./index.js" }'
    }

    if (url.href === 'file:///node_modules/pkg/index.js') {
      return 'module.exports = 1'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.mjs'), { resolve: traverse.resolve.bare }, readModule)
  )

  const foo = result.values.find((value) => value.url.href === 'file:///foo.mjs')

  t.alike(foo.imports, { pkg: 'file:///node_modules/pkg/index.js' })
})

test('resolution transform canonicalizes and dedupes', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const a = require('./a.js')\nconst b = require('./b.js')"
    }

    if (url.href === 'file:///a.js' || url.href === 'file:///b.js') {
      return 'module.exports = 42'
    }

    return null
  }

  function resolveModule(url) {
    if (url.href === 'file:///a.js' || url.href === 'file:///b.js') {
      return new URL('file:///real.js')
    }

    return url
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), readModule, null, null, resolveModule)
  )

  const foo = result.values.find((value) => value.url.href === 'file:///foo.js')

  t.alike(foo.imports, {
    './a.js': 'file:///real.js',
    './b.js': 'file:///real.js'
  })

  const urls = result.values.map((value) => value.url.href)

  t.absent(urls.includes('file:///a.js'))
  t.absent(urls.includes('file:///b.js'))
  t.is(urls.filter((href) => href === 'file:///real.js').length, 1)
})

test('resolution transform applied to asset', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.asset('./bar.txt')"
    }

    if (url.href === 'file:///real/bar.txt') {
      return 'hello'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///bar.txt') return [new URL('file:///bar.txt')]

    return []
  }

  function resolveModule(url) {
    if (url.href === 'file:///bar.txt') return new URL('file:///real/bar.txt')

    return url
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), readModule, listPrefix, null, resolveModule)
  )

  const foo = result.values.find((value) => value.url.href === 'file:///foo.js')

  t.alike(foo.imports['./bar.txt'], { asset: 'file:///real/bar.txt' })

  t.alike(result.return.assets, [new URL('file:///real/bar.txt')])
})

test('resolution transform applied to asset directory', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.asset('./bar')"
    }

    if (url.href === 'file:///real/a.txt') {
      return 'hello'
    }

    return null
  }

  function listPrefix(url) {
    if (url.href === 'file:///bar') return [new URL('file:///bar/a.txt')]

    return []
  }

  function resolveModule(url) {
    if (url.href === 'file:///bar') return new URL('file:///real')

    if (url.href === 'file:///bar/a.txt') return new URL('file:///real/a.txt')

    return url
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), readModule, listPrefix, null, resolveModule)
  )

  const foo = result.values.find((value) => value.url.href === 'file:///foo.js')

  t.alike(foo.imports['./bar'], { asset: 'file:///real' })

  t.alike(result.return.assets, [new URL('file:///real/a.txt')])
})

test('resolution transform applied to addon', (t) => {
  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host/foo.bare') {
      return '<native code>'
    }

    return null
  }

  function resolveModule(url) {
    if (url.href === 'file:///prebuilds/host/foo.bare') {
      return new URL('file:///real/foo.bare')
    }

    return url
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      { host, extensions: ['.bare'] },
      readModule,
      null,
      null,
      resolveModule
    )
  )

  const foo = result.values.find((value) => value.url.href === 'file:///foo.js')

  t.alike(foo.imports['.'], { addon: 'file:///real/foo.bare' })

  t.alike(result.return.addons, [new URL('file:///real/foo.bare')])

  const urls = result.values.map((value) => value.url.href)

  t.ok(urls.includes('file:///real/foo.bare'))
  t.absent(urls.includes('file:///prebuilds/host/foo.bare'))
})

test('resolution transform is called for every existing module', (t) => {
  const resolved = []

  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    return null
  }

  function resolveModule(url) {
    resolved.push(url.href)

    return url
  }

  expandSync(traverse(new URL('file:///foo.js'), readModule, null, null, resolveModule))

  t.alike(resolved, ['file:///bar.js'])
})

test('probe, custom probe reports addon exists', (t) => {
  const probed = []

  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host/foo.bare') {
      return '<native code>'
    }

    return null
  }

  function probeModule(url) {
    probed.push(url.href)

    if (url.href === 'file:///prebuilds/host/foo.bare') return true

    return undefined
  }

  const result = expandSync(
    traverse(
      new URL('file:///foo.js'),
      { host, extensions: ['.bare'] },
      readModule,
      null,
      probeModule
    )
  )

  t.alike(probed, ['file:///prebuilds/host/foo.bare'])

  t.alike(result.return.addons, [new URL('file:///prebuilds/host/foo.bare')])

  const addon = result.values.find((value) => value.url.href === 'file:///prebuilds/host/foo.bare')

  t.is(addon.source, '<native code>')
  t.is(addon.type, constants.ADDON)
})

test('probe, custom probe reports addon missing', (t) => {
  const read = []

  function readModule(url) {
    read.push(url.href)

    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host/foo.bare') {
      t.fail()
    }

    return null
  }

  function probeModule(url) {
    if (url.href === 'file:///prebuilds/host/foo.bare') return false

    return undefined
  }

  t.exception(
    () =>
      expandSync(
        traverse(
          new URL('file:///foo.js'),
          { host, extensions: ['.bare'] },
          readModule,
          null,
          probeModule
        )
      ),
    { code: 'ADDON_NOT_FOUND' }
  )

  t.absent(read.includes('file:///prebuilds/host/foo.bare'))
})

test('probe, default probe reads addon exactly once', (t) => {
  const read = []

  function readModule(url) {
    read.push(url.href)

    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host/foo.bare') {
      return '<native code>'
    }

    return null
  }

  const result = expandSync(
    traverse(new URL('file:///foo.js'), { host, extensions: ['.bare'] }, readModule)
  )

  t.is(read.filter((href) => href === 'file:///prebuilds/host/foo.bare').length, 1)

  t.alike(result.return.addons, [new URL('file:///prebuilds/host/foo.bare')])
})

test('probe, async custom probe', async (t) => {
  const probed = []

  function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require.addon('.')"
    }

    if (url.href === 'file:///package.json') {
      return '{ "name": "foo" }'
    }

    if (url.href === 'file:///prebuilds/host/foo.bare') {
      return '<native code>'
    }

    return null
  }

  async function probeModule(url) {
    probed.push(url.href)

    return url.href === 'file:///prebuilds/host/foo.bare'
  }

  const addons = []

  for await (const dependency of traverse(
    new URL('file:///foo.js'),
    { host, extensions: ['.bare'] },
    readModule,
    null,
    probeModule
  )) {
    if (dependency.type === constants.ADDON) addons.push(dependency.url.href)
  }

  t.alike(probed, ['file:///prebuilds/host/foo.bare'])
  t.alike(addons, ['file:///prebuilds/host/foo.bare'])
})

test('addon entry, probe reports missing', (t) => {
  function readModule() {
    return null
  }

  function probeModule() {
    return false
  }

  t.exception(
    () => expandSync(traverse(new URL('file:///foo.bare'), readModule, null, probeModule)),
    {
      code: 'MODULE_NOT_FOUND'
    }
  )
})

test('async iteration, async readModule and resolveModule', async (t) => {
  async function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "const bar = require('./bar.js')"
    }

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    return null
  }

  async function resolveModule(url) {
    return url
  }

  const result = await expand(
    traverse(new URL('file:///foo.js'), readModule, null, null, resolveModule)
  )

  const urls = result.values.map((value) => value.url.href).sort()

  t.alike(urls, ['file:///bar.js', 'file:///foo.js'])
  t.alike(result.return.assets, [])
})

test('async iteration, async listPrefix', async (t) => {
  async function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require.asset('./bar')"
    }

    if (url.href === 'file:///bar/a.txt') {
      return 'hello a'
    }

    return null
  }

  async function* listPrefix(url) {
    if (url.href === 'file:///bar') {
      yield new URL('file:///bar/a.txt')
    }
  }

  const result = await expand(traverse(new URL('file:///foo.js'), readModule, listPrefix))

  t.alike(result.return.assets, [new URL('file:///bar/a.txt')])
})

test('async iteration, async listPrefix listed as resolved', async (t) => {
  const resolutions = []

  async function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require.asset('./bar')"
    }

    if (url.href === 'file:///bar/a.txt') {
      return 'hello a'
    }

    return null
  }

  function listPrefix(url) {
    const listing = listAsync(url)

    listing.resolved = true

    return listing
  }

  async function* listAsync(url) {
    if (url.href === 'file:///bar') {
      yield new URL('file:///bar/a.txt')
    }
  }

  async function resolveModule(url) {
    resolutions.push(url.href)

    return url
  }

  const result = await expand(
    traverse(new URL('file:///foo.js'), readModule, listPrefix, null, resolveModule)
  )

  t.alike(result.return.assets, [new URL('file:///bar/a.txt')])

  t.alike(resolutions, ['file:///bar'], 'only the prefix is postresolved')
})

test('async iteration, async default prefix read', async (t) => {
  async function readModule(url) {
    if (url.href === 'file:///foo.js') {
      return "require.asset('./bar.txt')"
    }

    if (url.href === 'file:///bar.txt') {
      return 'hello world'
    }

    return null
  }

  const result = await expand(traverse(new URL('file:///foo.js'), readModule))

  t.alike(result.return.assets, [new URL('file:///bar.txt')])
})

test('data URL entry', (t) => {
  const read = []

  function readModule(url) {
    read.push(url.href)

    if (url.href === 'file:///bar.js') {
      return 'module.exports = 42'
    }

    return null
  }

  const entry = dataURL('require("file:///bar.js")')

  const result = expandSync(traverse(entry, readModule))

  t.absent(read.includes(entry.href))

  t.alike(result.values, [
    {
      url: entry,
      source: 'require("file:///bar.js")',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        'file:///bar.js': 'file:///bar.js'
      },
      lexer: {
        imports: [
          {
            specifier: 'file:///bar.js',
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [0, 9, 23]
          }
        ],
        exports: []
      }
    },
    {
      url: new URL('file:///bar.js'),
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('data URL import', (t) => {
  const entry = dataURL('{"foo":42}', 'application/json')

  const read = []

  function readModule(url) {
    read.push(url.href)

    if (url.href === 'file:///foo.js') {
      return `const x = require('${entry.href}')`
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.js'), readModule))

  t.absent(read.includes(entry.href))

  t.alike(result.values, [
    {
      url: new URL('file:///foo.js'),
      source: `const x = require('${entry.href}')`,
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {
        [entry.href]: entry.href
      },
      lexer: {
        imports: [
          {
            specifier: entry.href,
            type: REQUIRE,
            names: [],
            attributes: {},
            position: [10, 19, 61]
          }
        ],
        exports: []
      }
    },
    {
      url: entry,
      source: '{"foo":42}',
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('data URL base64', (t) => {
  const read = []

  function readModule(url) {
    read.push(url.href)

    return null
  }

  const entry = base64DataURL('{"bar":1}', 'application/json')

  const result = expandSync(traverse(entry, readModule))

  t.alike(read, [])

  t.alike(result.values, [
    {
      url: entry,
      source: Buffer.from('{"bar":1}'),
      type: constants.JSON,
      naturalType: constants.JSON,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('data URL entry with defaultType MODULE', (t) => {
  const entry = dataURL('export default 42')

  const result = expandSync(traverse(entry, { defaultType: constants.MODULE }, () => null))

  const dependency = result.values.find((value) => value.url.href === entry.href)

  t.is(dependency.type, constants.MODULE)
})

test('data URL without media type', (t) => {
  const entry = dataURL('module.exports = 42', '')

  t.exception(() => expandSync(traverse(entry, () => null)), {
    code: 'UNKNOWN_DATA_URL_MEDIA_TYPE'
  })
})

test('data URL with UTF-8 charset', (t) => {
  const entry = dataURL('module.exports = 42', 'text/javascript;charset=utf-8')

  const result = expandSync(traverse(entry, () => null))

  t.alike(result.values, [
    {
      url: entry,
      source: 'module.exports = 42',
      type: constants.SCRIPT,
      naturalType: constants.SCRIPT,
      imports: {},
      lexer: {
        imports: [],
        exports: []
      }
    }
  ])
})

test('data URL with unknown charset', (t) => {
  const entry = dataURL('module.exports = 42', 'text/javascript;charset=utf-16')

  t.exception(() => expandSync(traverse(entry, () => null)), {
    code: 'UNKNOWN_DATA_URL_CHARSET'
  })
})

test('data URL without media type imported from ES module', (t) => {
  const entry = dataURL('export default 42', '')

  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return `import ${JSON.stringify(entry.href)}`
    }

    return null
  }

  t.exception(() => expandSync(traverse(new URL('file:///foo.mjs'), readModule)), {
    code: 'UNKNOWN_DATA_URL_MEDIA_TYPE'
  })
})

test('data URL import is a module', (t) => {
  const entry = dataURL('export default 42')

  function readModule(url) {
    if (url.href === 'file:///foo.cjs') {
      return `import ${JSON.stringify(entry.href)}`
    }

    return null
  }

  // The import decides the type, so a script can still import a module.
  const result = expandSync(traverse(new URL('file:///foo.cjs'), readModule))

  const dependency = result.values.find((d) => d.url.href === entry.href)

  t.is(dependency.type, constants.MODULE)
})

test('data URL re-export is a module', (t) => {
  const entry = dataURL('export default 42')

  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return `export { default } from ${JSON.stringify(entry.href)}`
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.mjs'), readModule))

  const dependency = result.values.find((d) => d.url.href === entry.href)

  t.is(dependency.type, constants.MODULE)
})

test('data URL require is a script', (t) => {
  const entry = dataURL('module.exports = 42')

  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return `require(${JSON.stringify(entry.href)})`
    }

    return null
  }

  // The require decides the type, so a module can still require a script.
  const result = expandSync(traverse(new URL('file:///foo.mjs'), readModule))

  const dependency = result.values.find((d) => d.url.href === entry.href)

  t.is(dependency.type, constants.SCRIPT)
})

test('data URL dynamic import without a type attribute', (t) => {
  const entry = dataURL('export default 42')

  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return `await import(${JSON.stringify(entry.href)})`
    }

    return null
  }

  t.exception(() => expandSync(traverse(new URL('file:///foo.mjs'), readModule)), {
    code: 'AMBIGUOUS_MODULE_TYPE'
  })
})

test('data URL dynamic import with a module type attribute', (t) => {
  const entry = dataURL('export default 42')

  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return `await import(${JSON.stringify(entry.href)}, { with: { type: 'module' } })`
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.mjs'), readModule))

  const dependency = result.values.find((d) => d.url.href === entry.href)

  t.is(dependency.type, constants.MODULE)
})

test('data URL dynamic import with a script type attribute', (t) => {
  const entry = dataURL('module.exports = 42')

  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return `await import(${JSON.stringify(entry.href)}, { with: { type: 'script' } })`
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.mjs'), readModule))

  const dependency = result.values.find((d) => d.url.href === entry.href)

  t.is(dependency.type, constants.SCRIPT)
})

test('data URL in resolutions map follows the default type', (t) => {
  const entry = dataURL('module.exports = 42')

  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return `import ${JSON.stringify(entry.href)}`
    }

    return null
  }

  const resolutions = {
    'file:///foo.mjs': {
      [entry.href]: entry.href
    }
  }

  // A resolutions map drops the condition the specifier was resolved under, so
  // there is no import left to read the type from.
  const result = expandSync(traverse(new URL('file:///foo.mjs'), { resolutions }, readModule))

  const dependency = result.values.find((d) => d.url.href === entry.href)

  t.is(dependency.type, constants.SCRIPT)
})

test('data URL in resolutions map with defaultType MODULE', (t) => {
  const entry = dataURL('export default 42')

  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return `import ${JSON.stringify(entry.href)}`
    }

    return null
  }

  const resolutions = {
    'file:///foo.mjs': {
      [entry.href]: entry.href
    }
  }

  const result = expandSync(
    traverse(new URL('file:///foo.mjs'), { resolutions, defaultType: constants.MODULE }, readModule)
  )

  const dependency = result.values.find((d) => d.url.href === entry.href)

  t.is(dependency.type, constants.MODULE)
})

test('data URL with JSON media type', (t) => {
  const entry = dataURL('{ "foo": 42 }', 'application/json')

  const result = expandSync(traverse(entry, () => null))

  const dependency = result.values.find((d) => d.url.href === entry.href)

  t.is(dependency.type, constants.JSON)
})

test('data URL with text media type', (t) => {
  const entry = dataURL('hello', 'text/plain')

  const result = expandSync(traverse(entry, () => null))

  const dependency = result.values.find((d) => d.url.href === entry.href)

  t.is(dependency.type, constants.TEXT)
})

test('data URL with binary media type', (t) => {
  const entry = dataURL('hello', 'application/octet-stream')

  const result = expandSync(traverse(entry, () => null))

  const dependency = result.values.find((d) => d.url.href === entry.href)

  t.is(dependency.type, constants.BINARY)
})

test('data URL with unsupported media type', (t) => {
  const entry = dataURL('<a/>', 'application/xml')

  t.exception(() => expandSync(traverse(entry, () => null)), {
    code: 'TYPE_INCOMPATIBLE'
  })
})

test('data URL with incompatible type attribute', (t) => {
  const entry = dataURL('export default 42', 'text/javascript')

  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return `import d from ${JSON.stringify(entry.href)} with { type: 'json' }`
    }

    return null
  }

  t.exception(() => expandSync(traverse(new URL('file:///foo.mjs'), readModule)), {
    code: 'TYPE_INCOMPATIBLE'
  })
})

test('data URL with type attribute disambiguating JavaScript', (t) => {
  const entry = dataURL('module.exports = 42', 'text/javascript')

  function readModule(url) {
    if (url.href === 'file:///foo.mjs') {
      return `import d from ${JSON.stringify(entry.href)} with { type: 'script' }`
    }

    return null
  }

  const result = expandSync(traverse(new URL('file:///foo.mjs'), readModule))

  const dependency = result.values.find((d) => d.url.href === entry.href)

  t.is(dependency.type, constants.SCRIPT)
})

test('host attribute', (t) => {
  const result = traverseHosted({
    'file:///foo.js': "require('bar', { with: { host: 'wasi-wasm32' } })"
  })

  t.alike(result.imports('file:///node_modules/bar/binding.js')['.'], {
    addon: 'file:///node_modules/bar/prebuilds/wasi-wasm32/bar.wasm'
  })
})

test('host attribute, static import', (t) => {
  const result = traverseHosted(
    {
      'file:///foo.mjs': "import bar from 'bar' with { host: 'wasi-wasm32' }"
    },
    'file:///foo.mjs'
  )

  t.alike(result.imports('file:///node_modules/bar/binding.js')['.'], {
    addon: 'file:///node_modules/bar/prebuilds/wasi-wasm32/bar.wasm'
  })
})

test('host attribute, transitive dependency', (t) => {
  const result = traverseHosted({
    'file:///foo.js': "require('baz', { with: { host: 'wasi-wasm32' } })"
  })

  t.alike(result.imports('file:///node_modules/bar/binding.js')['.'], {
    addon: 'file:///node_modules/bar/prebuilds/wasi-wasm32/bar.wasm'
  })
})

test('host attribute, other addons keep the default hosts', (t) => {
  const result = traverseHosted({
    'file:///foo.js': "require('bar', { with: { host: 'wasi-wasm32' } }); require('qux')"
  })

  t.alike(result.imports('file:///node_modules/bar/binding.js')['.'], {
    addon: 'file:///node_modules/bar/prebuilds/wasi-wasm32/bar.wasm'
  })
  t.alike(result.imports('file:///node_modules/qux/binding.js')['.'], {
    addon: 'file:///node_modules/qux/prebuilds/host/qux.bare'
  })
})

test('host attribute, shared module without addons', (t) => {
  t.execution(() =>
    traverseHosted({
      'file:///foo.js': "require('pure'); require('bar', { with: { host: 'wasi-wasm32' } })"
    })
  )
})

test('host attribute after default import', (t) => {
  t.exception(
    () =>
      traverseHosted({
        'file:///foo.js': "require('bar'); require('bar', { with: { host: 'wasi-wasm32' } })"
      }),
    { code: 'ADDON_HOST_INCOMPATIBLE' }
  )
})

test('default import after host attribute', (t) => {
  t.exception(
    () =>
      traverseHosted({
        'file:///foo.js': "require('bar', { with: { host: 'wasi-wasm32' } }); require('bar')"
      }),
    { code: 'ADDON_HOST_INCOMPATIBLE' }
  )
})

test('host attribute after default import of a transitive dependency', (t) => {
  t.exception(
    () =>
      traverseHosted({
        'file:///foo.js': "require('bar'); require('baz', { with: { host: 'wasi-wasm32' } })"
      }),
    { code: 'ADDON_HOST_INCOMPATIBLE' }
  )
})

test('host attribute, no webassembly prebuild', (t) => {
  t.exception(
    () =>
      traverseHosted({
        'file:///foo.js': "require('qux', { with: { host: 'wasi-wasm32' } })"
      }),
    { code: 'ADDON_NOT_FOUND' }
  )
})

test('host attribute, native addon file', (t) => {
  t.exception(
    () =>
      traverseHosted({
        'file:///foo.js': "require('./native.js', { with: { host: 'wasi-wasm32' } })",
        'file:///native.js': "require('./native.bare')",
        'file:///native.bare': '<native code>'
      }),
    { code: 'ADDON_HOST_INCOMPATIBLE' }
  )
})

test('host attribute, native host', (t) => {
  t.exception(
    () =>
      traverseHosted({
        'file:///foo.js': "require('bar', { with: { host: 'win32-x64' } })"
      }),
    { code: 'UNKNOWN_ADDON_HOST' }
  )
})

test('resolutions map from a traversal, host attribute', (t) => {
  const result = roundTrip(
    {
      ...hostedModules,
      'file:///foo.js': "require('baz', { with: { host: 'wasi-wasm32' } }); require('qux')"
    },
    { resolve: traverse.resolve.bare, host }
  )

  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('wasi attribute', (t) => {
  const result = traverseHosted({
    'file:///foo.js': "require('bar', { with: { host: 'wasi-wasm32', wasi: './caps.js' } })",
    'file:///caps.js': 'module.exports = () => ({})'
  })

  const addon = result.values.find(
    (value) => value.url.href === 'file:///node_modules/bar/prebuilds/wasi-wasm32/bar.wasm'
  )

  t.is(addon.wasi, 'file:///caps.js')
  t.ok(result.values.some((value) => value.url.href === 'file:///caps.js'))
})

test('wasi attribute, webassembly fallback', (t) => {
  const result = traverseHosted({
    'file:///foo.js': "require('web', { with: { wasi: './caps.js' } })",
    'file:///caps.js': 'module.exports = () => ({})'
  })

  const addon = result.values.find(
    (value) => value.url.href === 'file:///node_modules/web/prebuilds/wasi-wasm32/web.wasm'
  )

  t.is(addon.wasi, 'file:///caps.js')
})

test('wasi attribute, native addon', (t) => {
  const result = traverseHosted({
    'file:///foo.js': "require('bar', { with: { wasi: './caps.js' } }); require('bar')",
    'file:///caps.js': 'module.exports = () => ({})'
  })

  const addon = result.values.find(
    (value) => value.url.href === 'file:///node_modules/bar/prebuilds/host/bar.bare'
  )

  t.is(addon.wasi, undefined)
})

test('wasi attribute, transitive dependency', (t) => {
  const result = traverseHosted({
    'file:///foo.js': "require('baz', { with: { host: 'wasi-wasm32', wasi: './caps.js' } })",
    'file:///caps.js': 'module.exports = () => ({})'
  })

  const addon = result.values.find(
    (value) => value.url.href === 'file:///node_modules/bar/prebuilds/wasi-wasm32/bar.wasm'
  )

  t.is(addon.wasi, 'file:///caps.js')
})

test('wasi attribute, conflicting provider', (t) => {
  t.exception(
    () =>
      traverseHosted({
        'file:///foo.js':
          "require('web', { with: { wasi: './a.js' } }); require('web', { with: { wasi: './b.js' } })",
        'file:///a.js': 'module.exports = () => ({})',
        'file:///b.js': 'module.exports = () => ({})'
      }),
    { code: 'ADDON_WASI_INCOMPATIBLE' }
  )
})

test('resolutions map from a traversal, wasi attribute', (t) => {
  const result = roundTrip(
    {
      ...hostedModules,
      'file:///foo.js': "require('baz', { with: { host: 'wasi-wasm32', wasi: './caps.js' } })",
      'file:///caps.js': 'module.exports = () => ({})'
    },
    { resolve: traverse.resolve.bare, host }
  )

  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('host attribute, conditional import', (t) => {
  const result = traverseHosted({
    'file:///foo.js': "require('split', { with: { host: 'wasi-wasm32' } })"
  })

  t.is(
    result.imports('file:///node_modules/split/binding.js')['#binding'],
    'file:///node_modules/split-wasi-wasm32/index.js'
  )
  t.alike(result.imports('file:///node_modules/split-wasi-wasm32/index.js')['.'], {
    addon: 'file:///node_modules/split-wasi-wasm32/prebuilds/wasi-wasm32/split-wasi-wasm32.wasm'
  })
})

test('host attribute, conditional import without a host attribute', (t) => {
  const result = traverseHosted({
    'file:///foo.js': "require('split')"
  })

  t.alike(result.imports('file:///node_modules/split/binding.js')['#binding'], {
    host: 'file:///node_modules/split-host/index.js',
    wasi: 'file:///node_modules/split-wasi-wasm32/index.js'
  })
})

test('host attribute, conditional import that lists the native host first', (t) => {
  t.exception(
    () =>
      traverseHosted({
        'file:///foo.js': "require('split', { with: { host: 'wasi-wasm32' } })",
        'file:///node_modules/split/package.json': JSON.stringify({
          name: 'split',
          imports: {
            '#binding': {
              host: 'split-host',
              wasi: { wasm32: 'split-wasi-wasm32' }
            }
          }
        })
      }),
    { code: 'ADDON_NOT_FOUND' }
  )
})

test('host attribute, conditional import after default import', (t) => {
  t.exception(
    () =>
      traverseHosted({
        'file:///foo.js': "require('split'); require('split', { with: { host: 'wasi-wasm32' } })"
      }),
    {
      code: 'ADDON_HOST_INCOMPATIBLE',
      message:
        /Addons of 'file:\/\/\/node_modules\/split-wasi-wasm32\/package\.json' are already resolved for the default hosts/
    }
  )
})

test('default import after host attribute, conditional import', (t) => {
  t.exception(
    () =>
      traverseHosted({
        'file:///foo.js': "require('split', { with: { host: 'wasi-wasm32' } }); require('split')"
      }),
    {
      code: 'ADDON_HOST_INCOMPATIBLE',
      message:
        /Addons of 'file:\/\/\/node_modules\/split-wasi-wasm32\/package\.json' are already resolved for 'wasi-wasm32'/
    }
  )
})

test('host attribute, conditional import after default import without the webassembly fallback', (t) => {
  t.exception(
    () =>
      traverseHosted(
        {
          'file:///foo.js': "require('split'); require('split', { with: { host: 'wasi-wasm32' } })"
        },
        'file:///foo.js',
        { hosts: [host] }
      ),
    {
      code: 'ADDON_HOST_INCOMPATIBLE',
      message:
        /Addon 'file:\/\/\/node_modules\/split-host\/prebuilds\/host\/split-host\.bare' is not a WebAssembly addon/
    }
  )
})

test('default import after host attribute, conditional import without the webassembly fallback', (t) => {
  t.exception(
    () =>
      traverseHosted(
        {
          'file:///foo.js': "require('split', { with: { host: 'wasi-wasm32' } }); require('split')"
        },
        'file:///foo.js',
        { hosts: [host] }
      ),
    { code: 'ADDON_HOST_INCOMPATIBLE' }
  )
})

test('host attribute, shared module with native conditional imports', (t) => {
  const result = traverseHosted({
    'file:///foo.js': "require('platform'); require('split', { with: { host: 'wasi-wasm32' } })",
    'file:///node_modules/split/index.js':
      "require('platform'); module.exports = require('./binding')"
  })

  t.alike(result.imports('file:///node_modules/platform/index.js')['#impl'], {
    host: 'file:///node_modules/platform/host.js',
    default: 'file:///node_modules/platform/other.js'
  })
})

test('host attribute, native conditional import', (t) => {
  const result = traverseHosted({
    'file:///foo.js': "require('platform', { with: { host: 'wasi-wasm32' } })"
  })

  t.is(
    result.imports('file:///node_modules/platform/index.js')['#impl'],
    'file:///node_modules/platform/host.js'
  )
  t.absent(result.values.some((value) => value.url.href.endsWith('/other.js')))
})

test('host attribute, conditional asset', (t) => {
  const result = traverseHosted({
    'file:///foo.js': "require('split', { with: { host: 'wasi-wasm32' } })",
    'file:///node_modules/split/index.js':
      "require.asset('#data'); module.exports = require('./binding')",
    'file:///node_modules/split/package.json': JSON.stringify({
      name: 'split',
      imports: {
        '#binding': { wasi: { wasm32: 'split-wasi-wasm32' }, host: 'split-host' },
        '#data': { wasi: './wasi.txt', default: './default.txt' }
      }
    }),
    'file:///node_modules/split/wasi.txt': 'wasi',
    'file:///node_modules/split/default.txt': 'default'
  })

  t.alike(result.imports('file:///node_modules/split/index.js')['#data'], {
    asset: 'file:///node_modules/split/wasi.txt'
  })
})

test('resolutions map from a traversal, host attribute, conditional import', (t) => {
  const result = roundTrip(
    {
      ...hostedModules,
      'file:///foo.js': "require('split', { with: { host: 'wasi-wasm32' } })"
    },
    { resolve: traverse.resolve.bare, host }
  )

  t.alike(result.preresolved.values, result.recorded.values)
  t.alike(result.preresolved.return, result.recorded.return)
})

test('resolutions map, host attribute, conditional import after default import', (t) => {
  const recorded = traverseHosted({ 'file:///foo.js': "require('split')" })

  const resolutions = {}

  for (const { url, imports } of recorded.values) {
    if (url.href.startsWith('file:///node_modules/')) resolutions[url.href] = imports
  }

  t.exception(
    () =>
      traverseHosted(
        {
          'file:///foo.js': "require('split'); require('split', { with: { host: 'wasi-wasm32' } })"
        },
        'file:///foo.js',
        { resolutions }
      ),
    {
      code: 'ADDON_HOST_INCOMPATIBLE',
      message:
        /Addons of 'file:\/\/\/node_modules\/split-wasi-wasm32\/package\.json' are already resolved for the default hosts/
    }
  )
})

test('resolve.bare, targeted conditions', (t) => {
  const result = traverseHosted(
    {
      'file:///foo.js': "require('#bar')",
      'file:///package.json': JSON.stringify({
        name: 'foo',
        imports: { '#bar': { custom: './custom.js', default: './default.js' } }
      }),
      'file:///custom.js': '',
      'file:///default.js': ''
    },
    'file:///foo.js',
    { conditions: ['custom'] }
  )

  t.alike(result.imports('file:///foo.js')['#bar'], 'file:///custom.js')
})

test('resolve.bare, nested targeted conditions', (t) => {
  const modules = {
    'file:///foo.js': "require('#bar')",
    'file:///package.json': JSON.stringify({
      name: 'foo',
      imports: { '#bar': { a: './a.js', b: './b.js', c: './c.js', default: './default.js' } }
    }),
    'file:///a.js': '',
    'file:///b.js': '',
    'file:///c.js': '',
    'file:///default.js': ''
  }

  const result = traverseHosted(modules, 'file:///foo.js', {
    conditions: [[['a'], ['b']], [['c']]]
  })

  t.alike(
    result.imports('file:///foo.js')['#bar'],
    traverseHosted(modules, 'file:///foo.js', { conditions: [['a'], ['b'], ['c']] }).imports(
      'file:///foo.js'
    )['#bar']
  )
})

test('host attribute, nested targeted conditions', (t) => {
  const modules = {
    'file:///foo.js': "require('platform', { with: { host: 'wasi-wasm32' } })"
  }

  const result = traverseHosted(modules, 'file:///foo.js', {
    conditions: [[['a'], ['b']], [['c']]]
  })

  t.alike(
    result.imports('file:///node_modules/platform/index.js'),
    traverseHosted(modules, 'file:///foo.js', { conditions: [['a'], ['b'], ['c']] }).imports(
      'file:///node_modules/platform/index.js'
    )
  )
})

// `bar`, `qux` and `web` have addons, `bar` for both the default host and
// `wasi-wasm32`, `qux` only for the default host and `web` only for
// `wasi-wasm32`. `baz` and `pure` have none, and `baz` depends on `bar`.
// `split` imports its addon from `split-host` or `split-wasi-wasm32` by
// condition, and `platform` imports a module by the condition of the default
// host.
const hostedModules = {
  'file:///node_modules/bar/package.json': '{ "name": "bar" }',
  'file:///node_modules/bar/index.js': "module.exports = require('./binding')",
  'file:///node_modules/bar/binding.js': "module.exports = require.addon('.')",
  'file:///node_modules/bar/prebuilds/host/bar.bare': '<native code>',
  'file:///node_modules/bar/prebuilds/wasi-wasm32/bar.wasm': '<webassembly>',
  'file:///node_modules/qux/package.json': '{ "name": "qux" }',
  'file:///node_modules/qux/index.js': "module.exports = require('./binding')",
  'file:///node_modules/qux/binding.js': "module.exports = require.addon('.')",
  'file:///node_modules/qux/prebuilds/host/qux.bare': '<native code>',
  'file:///node_modules/baz/package.json': '{ "name": "baz" }',
  'file:///node_modules/baz/index.js': "module.exports = require('bar')",
  'file:///node_modules/pure/package.json': '{ "name": "pure" }',
  'file:///node_modules/pure/index.js': 'module.exports = 42',
  'file:///node_modules/web/package.json': '{ "name": "web" }',
  'file:///node_modules/web/index.js': "module.exports = require.addon('.')",
  'file:///node_modules/web/prebuilds/wasi-wasm32/web.wasm': '<webassembly>',
  'file:///node_modules/split/package.json': JSON.stringify({
    name: 'split',
    imports: {
      '#binding': { wasi: { wasm32: 'split-wasi-wasm32' }, host: 'split-host' }
    }
  }),
  'file:///node_modules/split/index.js': "module.exports = require('./binding')",
  'file:///node_modules/split/binding.js': "module.exports = require('#binding')",
  'file:///node_modules/split-host/package.json': '{ "name": "split-host" }',
  'file:///node_modules/split-host/index.js': "module.exports = require.addon('.')",
  'file:///node_modules/split-host/prebuilds/host/split-host.bare': '<native code>',
  'file:///node_modules/split-wasi-wasm32/package.json': '{ "name": "split-wasi-wasm32" }',
  'file:///node_modules/split-wasi-wasm32/index.js': "module.exports = require.addon('.')",
  'file:///node_modules/split-wasi-wasm32/prebuilds/wasi-wasm32/split-wasi-wasm32.wasm':
    '<webassembly>',
  'file:///node_modules/platform/package.json': JSON.stringify({
    name: 'platform',
    imports: { '#impl': { host: './host.js', default: './other.js' } }
  }),
  'file:///node_modules/platform/index.js': "module.exports = require('#impl')",
  'file:///node_modules/platform/host.js': '',
  'file:///node_modules/platform/other.js': ''
}

function traverseHosted(modules, entry = 'file:///foo.js', opts = {}) {
  modules = { ...hostedModules, ...modules }

  const result = expandSync(
    traverse(
      new URL(entry),
      { resolve: traverse.resolve.bare, host, ...opts },
      (url) => modules[url.href] ?? null
    )
  )

  result.imports = (href) => result.values.find((value) => value.url.href === href).imports

  return result
}

function roundTrip(modules, opts = {}) {
  const readModule = (url) => modules[url.href] ?? null

  function listPrefix(url) {
    if (url.href in modules) return [url]

    const prefix = url.href.endsWith('/') ? url.href : url.href + '/'

    return Object.keys(modules)
      .filter((href) => href.startsWith(prefix))
      .map((href) => new URL(href))
  }

  const recorded = expandSync(traverse(new URL('file:///foo.js'), opts, readModule, listPrefix))

  const resolutions = {}

  for (const { url, imports } of recorded.values) resolutions[url.href] = imports

  const preresolved = expandSync(
    traverse(new URL('file:///foo.js'), { ...opts, resolutions }, readModule, listPrefix)
  )

  // The order modules are visited in is of no consequence.
  const byURL = (a, b) => (a.url.href < b.url.href ? -1 : a.url.href > b.url.href ? 1 : 0)

  recorded.values.sort(byURL)
  preresolved.values.sort(byURL)

  return { imports: resolutions['file:///foo.js'], recorded, preresolved }
}

function expandSync(iterable) {
  const iterator = iterable[Symbol.iterator]()
  const values = []

  let next = iterator.next()

  while (next.done !== true) {
    values.push(next.value)

    next = iterator.next()
  }

  return { values, return: next.value }
}

async function expand(iterable) {
  const iterator = iterable[Symbol.asyncIterator]()
  const values = []

  let next = await iterator.next()

  while (next.done !== true) {
    values.push(next.value)

    next = await iterator.next()
  }

  return { values, return: next.value }
}

function dataURL(data, mediaType = 'text/javascript') {
  return new URL(`data:${mediaType},${encodeURIComponent(data)}`)
}

function base64DataURL(data, mediaType = 'text/javascript') {
  return new URL(`data:${mediaType};base64,${Buffer.from(data).toString('base64')}`)
}
