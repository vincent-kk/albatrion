const schema = {
  type: 'object',
  properties: {
    a: {
      type: 'number',
      controls: { inject: value => ({ '../result': value }) }
    },
    b: {
      type: 'number',
      controls: { inject: value => ({ '../result': value }) }
    },
    result: { type: 'number' }
  }
}
