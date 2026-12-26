const schema = {
  type: 'object',
  properties: {
    source: {
      type: 'number',
      controls: {
        inject: value => ({
          '../result': value ?? 10
        })
      }
    },
    result: { type: 'number' }
  }
}
