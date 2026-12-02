// Project-local ESLint plugin. Add a rule: create eslint-rules/<name>.js
// exporting an ESLint rule object, register it below, enable it in
// eslint.config.js as `local/<name>`. Test rules in tests/lint-*.test.mjs.
import noMathRandom from './no-math-random.js';

export default {
  meta: {name: 'local'},
  rules: {'no-math-random': noMathRandom},
};
