import { existsSync } from "node:fs"

import babel from "@rolldown/plugin-babel"
import tailwindcss from "@tailwindcss/vite"
import { devtools } from "@tanstack/devtools-vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react"
import { nitro } from "nitro/vite"
import { visualizer } from "rollup-plugin-visualizer"
import { defineConfig, lazyPlugins } from "vite-plus"

// Local secrets (DATABASE_URL, TEST_DATABASE_URL) for the dev server and the tests; never versioned.
if (existsSync(".env.local")) process.loadEnvFile(".env.local")

const config = defineConfig({
  fmt: {
    printWidth: 80,
    semi: false,
    trailingComma: "none",
    sortImports: true,
    sortTailwindcss: {
      stylesheet: "./src/styles.css",
      functions: ["cn", "cva"]
    },
    ignorePatterns: [
      "src/routeTree.gen.ts",
      "drizzle/**",
      // Design canvases are byte-for-byte copies (.claude/rules/design-canvases.md).
      "doc/visuals/**",
      // The .claude kit is synced byte for byte from drimov/claude-kit (sync-kit).
      ".claude/**"
    ]
  },
  lint: {
    plugins: [
      "typescript",
      "unicorn",
      "oxc",
      "import",
      "react",
      "jsx-a11y",
      "node"
    ],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: [
      "src/routeTree.gen.ts",
      // Design canvases are byte-for-byte copies (.claude/rules/design-canvases.md).
      "doc/visuals/**"
    ],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      eqeqeq: "error",
      "no-console": ["warn", { allow: ["error"] }],
      "unicorn/filename-case": ["error", { case: "kebabCase" }],
      "typescript/no-explicit-any": "error",
      "typescript/no-non-null-assertion": "error",
      "typescript/consistent-type-imports": "error",
      "typescript/no-floating-promises": "error",
      "typescript/no-misused-promises": "error",
      "typescript/switch-exhaustiveness-check": "error",
      "typescript/no-deprecated": "error",
      "import/no-cycle": "error",
      "import/no-relative-parent-imports": "error",
      "react/jsx-key": "error",
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      "jsx-a11y/alt-text": "error",
      "react/set-state-in-effect": "error",
      "react/no-deriving-state-in-effects": "error",
      "jsx-a11y/label-has-associated-control": [
        "error",
        {
          labelComponents: ["Label"],
          controlComponents: ["Input", "Textarea", "SelectTrigger"]
        }
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@tanstack/react-start",
              importNames: ["createServerFn", "createServerOnlyFn"],
              message:
                "Server functions only in *.functions.ts (.claude/rules/business.md)."
            },
            {
              name: "@tanstack/react-start",
              importNames: ["createMiddleware"],
              message:
                "Middleware only in *.middleware.ts (.claude/rules/conventions.md)."
            },
            {
              name: "effect",
              importNames: ["Schema"],
              message:
                "Schema only in *.validator.ts (.claude/rules/validation.md)."
            },
            {
              name: "@/data/database",
              message:
                "The database only in the data layer and src/services/runtime.ts (.claude/rules/data.md)."
            }
          ],
          patterns: [
            {
              group: ["drizzle-orm", "drizzle-orm/*"],
              message: "Drizzle only in the data layer (.claude/rules/data.md)."
            },
            {
              group: ["**/*.repository.fake"],
              message: "Fakes only in tests (.claude/rules/testing.md)."
            },
            {
              group: ["**/*.seed"],
              message:
                "Seeds only in the data layer (db:reset) (.claude/rules/data.md)."
            }
          ]
        }
      ]
    },
    overrides: [
      {
        files: ["src/routes/**", "src/components/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [
                {
                  name: "@tanstack/react-start",
                  importNames: ["createServerFn", "createServerOnlyFn"],
                  message:
                    "Server functions only in *.functions.ts (.claude/rules/business.md)."
                },
                {
                  name: "@tanstack/react-start",
                  importNames: ["createMiddleware"],
                  message:
                    "Middleware only in *.middleware.ts (.claude/rules/conventions.md)."
                },
                {
                  name: "effect",
                  importNames: ["Schema"],
                  message:
                    "Schema only in *.validator.ts (.claude/rules/validation.md)."
                }
              ],
              patterns: [
                {
                  group: ["drizzle-orm", "drizzle-orm/*"],
                  message:
                    "Drizzle only in the data layer (.claude/rules/data.md)."
                },
                {
                  group: ["**/*.repository.fake"],
                  message: "Fakes only in tests (.claude/rules/testing.md)."
                },
                {
                  group: ["**/*.seed"],
                  message:
                    "Seeds only in the data layer (db:reset) (.claude/rules/data.md)."
                },
                {
                  group: ["@/data/**"],
                  message:
                    "The UI never reaches the data layer: go through a server function (.claude/rules/ui.md)."
                },
                {
                  group: ["@/services/*.service"],
                  allowTypeImports: true,
                  message:
                    "The UI calls a server function, not a service; only its types (.claude/rules/ui.md)."
                }
              ]
            }
          ],
          "react/forbid-dom-props": ["error", { forbid: ["style"] }],
          // forbid-elements takes no message: use the shadcn component of src/components/ui (.claude/rules/ui.md).
          "react/forbid-elements": [
            "error",
            {
              forbid: [
                "button",
                "input",
                "select",
                "textarea",
                "label",
                "dialog",
                "progress",
                "table"
              ]
            }
          ],
          "node/no-process-env": "error",
          "no-restricted-properties": [
            "error",
            {
              object: "Effect",
              property: "runPromise",
              message:
                "Effects run only in src/services/runtime.ts (.claude/rules/business.md)."
            },
            {
              object: "Effect",
              property: "runSync",
              message:
                "Effects run only in src/services/runtime.ts (.claude/rules/business.md)."
            }
          ]
        }
      },
      {
        files: ["src/services/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [
                {
                  name: "@tanstack/react-start",
                  importNames: ["createServerFn", "createServerOnlyFn"],
                  message:
                    "Server functions only in *.functions.ts (.claude/rules/business.md)."
                },
                {
                  name: "@tanstack/react-start",
                  importNames: ["createMiddleware"],
                  message:
                    "Middleware only in *.middleware.ts (.claude/rules/conventions.md)."
                },
                {
                  name: "effect",
                  importNames: ["Schema"],
                  message:
                    "Schema only in *.validator.ts (.claude/rules/validation.md)."
                },
                {
                  name: "@/data/database",
                  message:
                    "The database only in the data layer and src/services/runtime.ts (.claude/rules/data.md)."
                }
              ],
              patterns: [
                {
                  group: ["drizzle-orm", "drizzle-orm/*"],
                  message:
                    "Drizzle only in the data layer (.claude/rules/data.md)."
                },
                {
                  group: ["**/*.repository.fake"],
                  message: "Fakes only in tests (.claude/rules/testing.md)."
                },
                {
                  group: ["**/*.seed"],
                  message:
                    "Seeds only in the data layer (db:reset) (.claude/rules/data.md)."
                },
                {
                  group: ["@/components/**", "@/routes/**"],
                  message:
                    "The business layer never imports the UI (.claude/rules/business.md)."
                }
              ]
            }
          ],
          // Repositories are imported function by function (.claude/rules/data.md).
          "import/no-namespace": "error",
          "no-restricted-globals": [
            "error",
            {
              name: "Date",
              message:
                "The date comes from Effect's Clock (.claude/rules/business.md)."
            }
          ],
          "node/no-process-env": "error",
          "no-restricted-properties": [
            "error",
            {
              object: "Effect",
              property: "runPromise",
              message:
                "Effects run only in src/services/runtime.ts (.claude/rules/business.md)."
            },
            {
              object: "Effect",
              property: "runSync",
              message:
                "Effects run only in src/services/runtime.ts (.claude/rules/business.md)."
            }
          ]
        }
      },
      {
        files: ["src/services/runtime.ts"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [
                {
                  name: "@tanstack/react-start",
                  importNames: ["createServerFn", "createServerOnlyFn"],
                  message:
                    "Server functions only in *.functions.ts (.claude/rules/business.md)."
                },
                {
                  name: "@tanstack/react-start",
                  importNames: ["createMiddleware"],
                  message:
                    "Middleware only in *.middleware.ts (.claude/rules/conventions.md)."
                },
                {
                  name: "effect",
                  importNames: ["Schema"],
                  message:
                    "Schema only in *.validator.ts (.claude/rules/validation.md)."
                }
              ],
              patterns: [
                {
                  group: ["drizzle-orm", "drizzle-orm/*"],
                  message:
                    "Drizzle only in the data layer (.claude/rules/data.md)."
                },
                {
                  group: ["**/*.repository.fake"],
                  message: "Fakes only in tests (.claude/rules/testing.md)."
                },
                {
                  group: ["**/*.seed"],
                  message:
                    "Seeds only in the data layer (db:reset) (.claude/rules/data.md)."
                },
                {
                  group: ["@/components/**", "@/routes/**"],
                  message:
                    "The business layer never imports the UI (.claude/rules/business.md)."
                }
              ]
            }
          ],
          // The one place that runs effects.
          "no-restricted-properties": "off"
        }
      },
      {
        files: ["src/services/*.functions.ts"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [
                {
                  name: "@tanstack/react-start",
                  importNames: ["createMiddleware"],
                  message:
                    "Middleware only in *.middleware.ts (.claude/rules/conventions.md)."
                },
                {
                  name: "effect",
                  importNames: ["Schema"],
                  message:
                    "Schema only in *.validator.ts (.claude/rules/validation.md)."
                },
                {
                  name: "@/data/database",
                  message:
                    "The database only in the data layer and src/services/runtime.ts (.claude/rules/data.md)."
                }
              ],
              patterns: [
                {
                  group: ["drizzle-orm", "drizzle-orm/*"],
                  message:
                    "Drizzle only in the data layer (.claude/rules/data.md)."
                },
                {
                  group: ["**/*.repository.fake"],
                  message: "Fakes only in tests (.claude/rules/testing.md)."
                },
                {
                  group: ["**/*.seed"],
                  message:
                    "Seeds only in the data layer (db:reset) (.claude/rules/data.md)."
                },
                {
                  group: ["@/components/**", "@/routes/**"],
                  message:
                    "The business layer never imports the UI (.claude/rules/business.md)."
                }
              ]
            }
          ]
        }
      },
      {
        files: ["src/services/*.middleware.ts"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [
                {
                  name: "@tanstack/react-start",
                  importNames: ["createServerFn", "createServerOnlyFn"],
                  message:
                    "Server functions only in *.functions.ts (.claude/rules/business.md)."
                },
                {
                  name: "effect",
                  importNames: ["Schema"],
                  message:
                    "Schema only in *.validator.ts (.claude/rules/validation.md)."
                },
                {
                  name: "@/data/database",
                  message:
                    "The database only in the data layer and src/services/runtime.ts (.claude/rules/data.md)."
                }
              ],
              patterns: [
                {
                  group: ["drizzle-orm", "drizzle-orm/*"],
                  message:
                    "Drizzle only in the data layer (.claude/rules/data.md)."
                },
                {
                  group: ["**/*.repository.fake"],
                  message: "Fakes only in tests (.claude/rules/testing.md)."
                },
                {
                  group: ["**/*.seed"],
                  message:
                    "Seeds only in the data layer (db:reset) (.claude/rules/data.md)."
                },
                {
                  group: ["@/components/**", "@/routes/**"],
                  message:
                    "The business layer never imports the UI (.claude/rules/business.md)."
                }
              ]
            }
          ]
        }
      },
      {
        files: ["src/services/*.validator.ts"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [
                {
                  name: "@tanstack/react-start",
                  importNames: ["createServerFn", "createServerOnlyFn"],
                  message:
                    "Server functions only in *.functions.ts (.claude/rules/business.md)."
                },
                {
                  name: "@tanstack/react-start",
                  importNames: ["createMiddleware"],
                  message:
                    "Middleware only in *.middleware.ts (.claude/rules/conventions.md)."
                },
                {
                  name: "@/data/database",
                  message:
                    "The database only in the data layer and src/services/runtime.ts (.claude/rules/data.md)."
                }
              ],
              patterns: [
                {
                  group: [
                    "drizzle-orm",
                    "drizzle-orm/*",
                    "!drizzle-orm/effect-schema"
                  ],
                  message:
                    "A validator takes only drizzle-orm/effect-schema from Drizzle (.claude/rules/validation.md)."
                },
                {
                  group: ["**/*.repository.fake"],
                  message: "Fakes only in tests (.claude/rules/testing.md)."
                },
                {
                  group: ["**/*.seed"],
                  message:
                    "Seeds only in the data layer (db:reset) (.claude/rules/data.md)."
                },
                {
                  group: ["@/components/**", "@/routes/**"],
                  message:
                    "The business layer never imports the UI (.claude/rules/business.md)."
                }
              ]
            }
          ]
        }
      },
      {
        files: ["src/data/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [
                {
                  name: "@tanstack/react-start",
                  importNames: ["createServerFn", "createServerOnlyFn"],
                  message:
                    "Server functions only in *.functions.ts (.claude/rules/business.md)."
                },
                {
                  name: "@tanstack/react-start",
                  importNames: ["createMiddleware"],
                  message:
                    "Middleware only in *.middleware.ts (.claude/rules/conventions.md)."
                },
                {
                  name: "effect",
                  importNames: ["Schema"],
                  message:
                    "Schema only in *.validator.ts (.claude/rules/validation.md)."
                }
              ],
              patterns: [
                {
                  group: ["**/*.repository.fake"],
                  message: "Fakes only in tests (.claude/rules/testing.md)."
                },
                {
                  group: ["@/services/**", "@/components/**", "@/routes/**"],
                  message:
                    "The data layer imports neither the business layer nor the UI (.claude/rules/data.md)."
                }
              ]
            }
          ]
        }
      },
      {
        // The development seed goes through the services, as the screens
        // would, so that its amounts come from the real calculation.
        files: ["src/data/seed.ts"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [
                {
                  name: "@tanstack/react-start",
                  importNames: ["createServerFn", "createServerOnlyFn"],
                  message:
                    "Server functions only in *.functions.ts (.claude/rules/business.md)."
                },
                {
                  name: "@tanstack/react-start",
                  importNames: ["createMiddleware"],
                  message:
                    "Middleware only in *.middleware.ts (.claude/rules/conventions.md)."
                },
                {
                  name: "effect",
                  importNames: ["Schema"],
                  message:
                    "Schema only in *.validator.ts (.claude/rules/validation.md)."
                }
              ],
              patterns: [
                {
                  group: ["**/*.repository.fake"],
                  message: "Fakes only in tests (.claude/rules/testing.md)."
                },
                {
                  group: ["@/components/**", "@/routes/**"],
                  message:
                    "The data layer never imports the UI (.claude/rules/data.md)."
                }
              ]
            }
          ]
        }
      },
      {
        // Contract tests open the database.
        files: ["src/data/__tests__/**"],
        rules: { "no-restricted-imports": "off" }
      },
      {
        files: ["src/services/__tests__/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [
                {
                  name: "@tanstack/react-start",
                  importNames: ["createServerFn", "createServerOnlyFn"],
                  message:
                    "Server functions only in *.functions.ts (.claude/rules/business.md)."
                },
                {
                  name: "@tanstack/react-start",
                  importNames: ["createMiddleware"],
                  message:
                    "Middleware only in *.middleware.ts (.claude/rules/conventions.md)."
                },
                {
                  name: "effect",
                  importNames: ["Schema"],
                  message:
                    "Schema only in *.validator.ts (.claude/rules/validation.md)."
                }
              ],
              patterns: [
                {
                  group: ["drizzle-orm", "drizzle-orm/*"],
                  message:
                    "No database in service tests: use the fakes (.claude/rules/testing.md)."
                },
                {
                  group: ["**/*.seed"],
                  message:
                    "Seeds only in the data layer (db:reset) (.claude/rules/data.md)."
                },
                {
                  group: ["@/components/**", "@/routes/**"],
                  message:
                    "The business layer never imports the UI (.claude/rules/business.md)."
                }
              ]
            }
          ]
        }
      },
      {
        files: ["src/routes/**/__tests__/**", "src/components/**/__tests__/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [
                {
                  name: "@tanstack/react-start",
                  importNames: ["createServerFn", "createServerOnlyFn"],
                  message:
                    "Server functions only in *.functions.ts (.claude/rules/business.md)."
                },
                {
                  name: "@tanstack/react-start",
                  importNames: ["createMiddleware"],
                  message:
                    "Middleware only in *.middleware.ts (.claude/rules/conventions.md)."
                },
                {
                  name: "effect",
                  importNames: ["Schema"],
                  message:
                    "Schema only in *.validator.ts (.claude/rules/validation.md)."
                },
                {
                  name: "@/data/database",
                  message:
                    "No database in screen tests: use the fakes (.claude/rules/testing.md)."
                }
              ],
              patterns: [
                {
                  group: ["drizzle-orm", "drizzle-orm/*"],
                  message:
                    "No database in screen tests: use the fakes (.claude/rules/testing.md)."
                },
                {
                  group: ["**/*.seed"],
                  message:
                    "Seeds only in the data layer (db:reset) (.claude/rules/data.md)."
                }
              ]
            }
          ]
        }
      },
      {
        // shadcn wraps the native elements.
        files: ["src/components/ui/**"],
        rules: { "react/forbid-elements": "off" }
      },
      {
        // The shadcn chart gives each series its colour through CSS variables
        // set on the tooltip and legend swatches.
        files: ["src/components/ui/chart.tsx"],
        rules: { "react/forbid-dom-props": "off" }
      },
      {
        // The shadcn Label is a bare <label>; call sites are checked through labelComponents.
        files: ["src/components/ui/label.tsx"],
        rules: { "jsx-a11y/label-has-associated-control": "off" }
      },
      {
        files: ["**/__tests__/**"],
        rules: {
          "typescript/no-non-null-assertion": "off",
          "no-restricted-globals": "off",
          "no-restricted-properties": "off"
        }
      }
    ]
  },
  resolve: { tsconfigPaths: true },
  plugins: lazyPlugins(() => [
    devtools({ removeDevtoolsOnBuild: true }),
    // pdfkit (under @react-pdf/renderer) loads its standard fonts from its own
    // package directory: kept out of the bundle, copied whole into the output.
    nitro({
      traceDeps: ["pdfkit*"],
      plugins: ["./src/server/required-config.ts"],
      // Every JS, CSS and font file served pre-compressed: the Node server
      // does not compress on the fly.
      compressPublicAssets: { brotli: true, gzip: true, zstd: true },
      rolldownConfig: { output: { minify: true } }
    }),
    tailwindcss(),
    tanstackStart({ router: { routeFileIgnorePattern: "__tests__" } }),
    viteReact(),
    // React Compiler through Babel: the native `compiler` option of
    // plugin-react is still experimental.
    babel({ presets: [reactCompilerPreset()] }),
    // What fills the client bundle: stats.html, never versioned. Client build
    // only: the server builds would overwrite it.
    {
      ...visualizer({
        template: "flamegraph",
        gzipSize: true,
        emitFile: false
      }),
      applyToEnvironment: (environment) => environment.name === "client"
    }
  ]),
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: ["src/**/*.test.ts"],
          exclude: ["src/data/**"]
        }
      },
      {
        extends: true,
        test: {
          // The repository contracts share the test database, whose tables
          // reference each other: one file at a time, so that a table emptied
          // by one contract never empties another's rows mid-test.
          name: "data",
          environment: "node",
          include: ["src/data/**/*.test.ts"],
          globalSetup: ["src/data/__tests__/global-setup.ts"],
          fileParallelism: false
        }
      },
      {
        extends: true,
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["src/__tests__/dom-setup.ts"]
        }
      }
    ],
    coverage: {
      provider: "v8",
      include: ["src/services/**/*.service.ts"],
      thresholds: { 100: true }
    }
  }
})

export default config
