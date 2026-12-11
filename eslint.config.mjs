import { defineConfig, globalIgnores } from "eslint/config";
import { fixupConfigRules, fixupPluginRules } from "@eslint/compat";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import nextPlugin from "@next/eslint-plugin-next";
import eslintComments from "@eslint-community/eslint-plugin-eslint-comments";
import unusedImports from "eslint-plugin-unused-imports";
import _import from "eslint-plugin-import";
import typescriptEslint from "@typescript-eslint/eslint-plugin";
import jsxA11Y from "eslint-plugin-jsx-a11y";
import prettier from "eslint-plugin-prettier";
import globals from "globals";
import tsParser from "@typescript-eslint/parser";
import path from "node:path";
import { fileURLToPath } from "node:url";
import js from "@eslint/js";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const compat = new FlatCompat({
    baseDirectory: __dirname,
    recommendedConfig: js.configs.recommended,
    allConfig: js.configs.all
});

const MESSAGE_EMAIL = "Seul services/prevenir.service.ts envoie un email : appeler prevenir(evenement) (GUIDE-CODE-PROPRE.md §3.5 et §4, ADR-0006).";
const MESSAGE_PRISMA = "Une page ou une action ne parle pas à Prisma : passer par un service de src/services/ (GUIDE-CODE-PROPRE.md §3.4).";
const MESSAGE_REVALIDATION = "Seul lib/revalidation.ts appelle revalidatePath : appeler revaliderApres(ecriture) (GUIDE-CODE-PROPRE.md §4, ADR-0007).";

const MESSAGE_NOTIFICATION = "Seuls services/prevenir.service.ts et services/notification.service.ts écrivent dans prisma.notification : appeler prevenir(evenement) (GUIDE-CODE-PROPRE.md §3.5 et §4, ADR-0006).";
const MESSAGE_VALIDATION = "Seul services/chef-etape-statut.service.ts écrit la validation d'un ChefEtapeStatut (statut, origine, valideeAt, valideeParId, valideePar) : appeler enregistrerSiPasDejaValidee pour une validation de l'app, ecrirePlanDeclaration pour la déclaration de la plateforme (GUIDE-CODE-PROPRE.md §4).";
const MESSAGE_DONNEES_OPAQUES = "L'écriture d'un ChefEtapeStatut hors de services/chef-etape-statut.service.ts s'écrit avec des objets littéraux (l'argument, puis data, create ou update), sans variable ni « ... » : une validation cachée dans une variable ou dans un « ... » échapperait à la règle (GUIDE-CODE-PROPRE.md §4).";

const cle = (motif) => `:matches(Property[key.name=/${motif}/], Property[key.value=/${motif}/])`;
const APPEL_CHEF_ETAPE_STATUT = "CallExpression[callee.object.property.name='chefEtapeStatut'][callee.property.name=/^(create|createMany|update|updateMany|upsert)$/]";
const DONNEES_ECRITES = `${APPEL_CHEF_ETAPE_STATUT} > ObjectExpression > ${cle("^(data|create|update)$")}`;

const SANS_ECRITURE_DE_NOTIFICATION = {
    selector: "CallExpression[callee.object.property.name='notification'][callee.property.name=/^(create|createMany|update|updateMany|upsert|delete|deleteMany)$/]",
    message: MESSAGE_NOTIFICATION,
};
const SANS_VALIDATION_ECRITE_A_LA_MAIN = {
    selector: `${DONNEES_ECRITES} ${cle("^(statut|origine|valideeAt|valideeParId|valideePar)$")}`,
    message: MESSAGE_VALIDATION,
};
const SANS_DONNEES_OPAQUES = [
    `${APPEL_CHEF_ETAPE_STATUT}[arguments.0.type!='ObjectExpression']`,
    `${APPEL_CHEF_ETAPE_STATUT} > ObjectExpression > SpreadElement`,
    `${DONNEES_ECRITES}:not([value.type='ObjectExpression']):not([value.type='ArrayExpression'])`,
    `${DONNEES_ECRITES} > ArrayExpression > :not(ObjectExpression)`,
    `${DONNEES_ECRITES} SpreadElement`,
].map((selector) => ({ selector, message: MESSAGE_DONNEES_OPAQUES }));

const SANS_ENVOI_D_EMAIL = { name: "@/services/email.service", message: MESSAGE_EMAIL };
const SANS_PRISMA = { name: "@/lib/prisma", message: MESSAGE_PRISMA };
const SANS_REVALIDATE_PATH = { name: "next/cache", importNames: ["revalidatePath"], message: MESSAGE_REVALIDATION };
const SANS_PRISMA_PAR_CHEMIN = { group: ["**/lib/prisma"], message: MESSAGE_PRISMA };

export default defineConfig([globalIgnores([
    ".now/*",
    "**/*.css",
    "**/.changeset",
    "**/dist",
    "esm/*",
    "public/*",
    "tests/*",
    "scripts/*",
    "**/*.config.js",
    "**/.DS_Store",
    "**/node_modules",
    "**/coverage",
    "**/.next",
    "**/build",
    "!**/.commitlintrc.cjs",
    "!**/.lintstagedrc.cjs",
    "!**/jest.config.js",
    "!**/plopfile.js",
    "!**/react-shim.js",
    "!**/tsup.config.ts",
]), {
    extends: [
        ...fixupConfigRules(compat.extends(
            "plugin:react/recommended",
            "plugin:prettier/recommended",
            "plugin:jsx-a11y/recommended",
        )),
        reactHooks.configs.flat.recommended,
        nextPlugin.configs.recommended,
    ],

    plugins: {
        react: fixupPluginRules(react),
        "unused-imports": unusedImports,
        import: fixupPluginRules(_import),
        "@typescript-eslint": typescriptEslint,
        "jsx-a11y": fixupPluginRules(jsxA11Y),
        prettier: fixupPluginRules(prettier),
        "@eslint-community/eslint-comments": eslintComments,
    },

    languageOptions: {
        globals: {
            ...Object.fromEntries(Object.entries(globals.browser).map(([key]) => [key, "off"])),
            ...globals.node,
        },

        parser: tsParser,
        ecmaVersion: 12,
        sourceType: "module",

        parserOptions: {
            ecmaFeatures: {
                jsx: true,
            },
        },
    },

    settings: {
        react: {
            version: "detect",
        },
    },

    files: ["**/*.ts", "**/*.tsx"],

    rules: {
        "no-console": ["error", { allow: ["warn", "error"] }],
        "no-alert": "error",
        "@typescript-eslint/no-explicit-any": "error",

        "no-warning-comments": ["error", {
            terms: ["todo", "fixme", "xxx"],
            location: "anywhere",
        }],

        "@eslint-community/eslint-comments/require-description": ["error", {
            ignore: [],
        }],

        "@typescript-eslint/ban-ts-comment": ["error", {
            "ts-expect-error": "allow-with-description",
            "ts-ignore": true,
            "ts-nocheck": true,
            "ts-check": false,
            minimumDescriptionLength: 10,
        }],

        "max-lines": ["warn", { max: 250, skipBlankLines: false, skipComments: false }],
        "max-params": ["warn", 3],

        "react/prop-types": "off",
        "react/no-unescaped-entities": "off",
        "react/jsx-uses-react": "off",
        "react/react-in-jsx-scope": "off",
        "react-hooks/exhaustive-deps": "warn",
        "jsx-a11y/click-events-have-key-events": "warn",
        "jsx-a11y/interactive-supports-focus": "warn",
        "prettier/prettier": "warn",
        "no-unused-vars": "off",
        "unused-imports/no-unused-vars": "off",
        "unused-imports/no-unused-imports": "warn",

        "@typescript-eslint/no-unused-vars": ["warn", {
            args: "after-used",
            ignoreRestSiblings: false,
            argsIgnorePattern: "^_.*?$",
        }],

        "import/order": ["warn", {
            groups: [
                "type",
                "builtin",
                "object",
                "external",
                "internal",
                "parent",
                "sibling",
                "index",
            ],

            pathGroups: [{
                pattern: "~/**",
                group: "external",
                position: "after",
            }],

            "newlines-between": "always",
        }],

        "react/self-closing-comp": "warn",

        "react/jsx-sort-props": ["warn", {
            callbacksLast: true,
            shorthandFirst: true,
            noSortAlphabetically: false,
            reservedFirst: true,
        }],

        "padding-line-between-statements": ["warn", {
            blankLine: "always",
            prev: "*",
            next: "return",
        }, {
            blankLine: "always",
            prev: ["const", "let", "var"],
            next: "*",
        }, {
            blankLine: "any",
            prev: ["const", "let", "var"],
            next: ["const", "let", "var"],
        }],
    },
}, {
    files: ["prisma/**/*.ts", "scripts/**/*.ts"],

    rules: {
        "no-console": "off",
    },
}, {
    files: ["prisma/seed.ts"],

    rules: {
        "max-lines": "off",
    },
}, {
    files: ["**/*.tsx"],

    rules: {
        "max-lines-per-function": ["warn", { max: 150, skipBlankLines: false, skipComments: false }],
    },
}, {
    files: [
        "src/lib/**/*.ts",
        "src/services/**/*.ts",
        "src/actions/**/*.ts",
        "src/app/**/_actions/**/*.ts",
    ],

    rules: {
        "max-lines-per-function": ["warn", { max: 30, skipBlankLines: false, skipComments: false }],
    },
}, {
    files: ["src/**/*.ts", "src/**/*.tsx"],
    ignores: [
        "src/services/prevenir.service.ts",
        "src/lib/revalidation.ts",
        "src/**/*.test.ts",
        "src/**/*.test.tsx",
    ],

    rules: {
        "no-restricted-imports": ["error", {
            paths: [SANS_ENVOI_D_EMAIL, SANS_REVALIDATE_PATH],
        }],
    },
}, {
    files: ["src/services/prevenir.service.ts"],

    rules: {
        "no-restricted-imports": ["error", {
            paths: [SANS_REVALIDATE_PATH],
        }],
    },
}, {
    files: ["src/lib/revalidation.ts"],

    rules: {
        "no-restricted-imports": ["error", {
            paths: [SANS_ENVOI_D_EMAIL],
        }],
    },
}, {
    files: ["src/**/*.ts", "src/**/*.tsx"],
    ignores: [
        "src/services/prevenir.service.ts",
        "src/services/notification.service.ts",
        "src/services/chef-etape-statut.service.ts",
        "src/**/*.test.ts",
        "src/**/*.test.tsx",
    ],

    rules: {
        "no-restricted-syntax": [
            "error",
            SANS_ECRITURE_DE_NOTIFICATION,
            SANS_VALIDATION_ECRITE_A_LA_MAIN,
            ...SANS_DONNEES_OPAQUES,
        ],
    },
}, {
    files: [
        "src/services/prevenir.service.ts",
        "src/services/notification.service.ts",
    ],

    rules: {
        "no-restricted-syntax": [
            "error",
            SANS_VALIDATION_ECRITE_A_LA_MAIN,
            ...SANS_DONNEES_OPAQUES,
        ],
    },
}, {
    files: ["src/services/chef-etape-statut.service.ts"],

    rules: {
        "no-restricted-syntax": ["error", SANS_ECRITURE_DE_NOTIFICATION],
    },
}, {
    files: ["src/app/**", "src/actions/**"],
    ignores: ["src/**/*.test.ts", "src/**/*.test.tsx"],

    rules: {
        "no-restricted-imports": ["error", {
            paths: [SANS_PRISMA, SANS_ENVOI_D_EMAIL, SANS_REVALIDATE_PATH],
            patterns: [SANS_PRISMA_PAR_CHEMIN],
        }],
    },
}, {
    files: [
        "src/app/**/*.test.ts",
        "src/app/**/*.test.tsx",
        "src/actions/**/*.test.ts",
        "src/actions/**/*.test.tsx",
    ],

    rules: {
        "no-restricted-imports": ["error", {
            paths: [SANS_PRISMA, SANS_ENVOI_D_EMAIL],
            patterns: [SANS_PRISMA_PAR_CHEMIN],
        }],
    },
}, {
    files: ["src/**/*.test.ts", "src/**/*.test.tsx"],

    rules: {
        "max-lines": "off",
        "max-lines-per-function": "off",
    },
}]);