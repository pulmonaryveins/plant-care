// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // Overlapping transactions crash ("cannot start a transaction within a transaction"); inTransaction queues them.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/db/transaction.ts', '**/*.test.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name=/^with(Exclusive)?TransactionAsync$/]",
          message: 'Use inTransaction(db, fn) from @/db/transaction so transactions run one at a time.',
        },
      ],
    },
  },
]);
