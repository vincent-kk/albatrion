const schema = {
  type: 'object',
  properties: {
    a: {
      type: 'number',
      controls: { inject: value => ({ '../on': value }) }
    },
    on: { type: 'number' },
    cost: {
      type: 'number',
      default: 10,
      controls: {
        active: '../on === 1',
        derived: '../a * 100'
      }
    }
  }
}
