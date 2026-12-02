// The scene is built from data and validated deterministically by tests, so
// geometry code must not call Math.random(). Use a seeded generator instead.
export default {
  meta: {
    type: 'problem',
    docs: {description: 'Disallow Math.random() in scene code'},
    schema: [],
    messages: {
      unseeded: 'Math.random() makes the scene non-deterministic; use a seeded generator.',
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        const c = node.callee;
        if (
          c.type === 'MemberExpression' &&
          !c.computed &&
          c.object.type === 'Identifier' &&
          c.object.name === 'Math' &&
          c.property.name === 'random'
        ) {
          context.report({node, messageId: 'unseeded'});
        }
      },
    };
  },
};
