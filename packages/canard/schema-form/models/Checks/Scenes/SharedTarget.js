const schema = {
  type: 'object',
  properties: {
    q: {
      type: 'number',
      controls: { inject: value => ({ '../cost': value }) }
    },
    cost: {
      type: 'number',
      controls: { derived: '../q * 10' }
    }
  }
}
