const schema = {
  type: 'object',
  properties: {
    price: { type: 'number' },
    quantity: {
      type: 'number',
      controls: {
        inject: (value, ctx) => ({
          '../total': value * ctx.rootValue.price
        })
      }
    },
    total: { type: 'number' }
  }
}

const withDerivedPrice = {
  ...schema,
  properties: {
    ...schema.properties,
    price: { type: 'number', controls: { derived: '../quantity * 2' } }
  }
}
