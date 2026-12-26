const schema = {
  type: 'object',
  properties: {
    center: { type: 'number' },
    x: {
      type: 'number',
      controls: {
        derived: '../y',
        inject: (value, ctx) => {
          const c = ctx.rootValue.center
          if (value === undefined || c === undefined) return
          return { '../y': Math.max(0, c + Math.trunc((c - value) / 2)) }
        }
      }
    },
    y: { type: 'number' }
  }
}
