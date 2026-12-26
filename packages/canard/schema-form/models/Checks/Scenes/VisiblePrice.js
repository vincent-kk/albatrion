const schema = {
  type: 'object',
  properties: {
    on: { type: 'number' },
    price: { type: 'number', controls: { active: '../on === 1' } },
    quantity: {
      type: 'number',
      controls: {
        inject: (value, ctx) => ({
          '../total': ctx.rootValue.price === undefined
            ? undefined
            : value * ctx.rootValue.price
        })
      }
    },
    copy: { type: 'number', controls: { derived: '../price' } },
    total: { type: 'number' }
  }
}
