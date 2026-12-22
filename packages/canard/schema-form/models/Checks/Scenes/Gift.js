const schema = {
  type: 'object',
  properties: {
    gift: {
      type: 'number',
      controls: { inject: () => ({ '../wrap': 1, '../count': 2 }) }
    },
    wrap: { type: 'number' },
    count: {
      type: 'number',
      default: 3,
      controls: { active: '../wrap === 1' }
    }
  }
}
