const schema = {
  type: 'object',
  properties: {
    source: { type: 'number' },
    twice: { type: 'number', controls: { derived: '../source * 2' } },
    total: {
      type: 'number',
      controls: {
        derived: '../source + ../twice',
        inject: value => value === 7 ? { '../result': value } : undefined
      }
    },
    result: { type: 'number' }
  }
}
