const schema = {
  type: 'object',
  properties: {
    on: { type: 'number' },
    source: {
      type: 'number',
      controls: {
        active: '../on === 1',
        inject: value => ({ '../result': value })
      }
    },
    result: { type: 'number' }
  }
}
