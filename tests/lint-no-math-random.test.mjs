import {RuleTester} from 'eslint';
import rule from '../eslint-rules/no-math-random.js';

new RuleTester().run('no-math-random', rule, {
  valid: ['const x = Math.floor(1.5);', 'const r = rng.random();'],
  invalid: [{code: 'const x = Math.random();', errors: [{messageId: 'unseeded'}]}],
});
