const schema = {
  type: 'object',
  properties: {
    on: {
      type: 'number',
      controls: {
        inject: (value, ctx) => ({ '../saved': ctx.rootValue.price })
      }
    },
    mode: { type: 'number', controls: { active: '../on === 1' } },
    price: { type: 'number', controls: { active: '../mode === 1' } },
    copy: { type: 'number', controls: { derived: '../price' } },
    saved: { type: 'number' }
  }
}
