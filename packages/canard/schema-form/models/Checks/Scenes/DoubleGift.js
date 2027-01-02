const schema = {
  type: 'object',
  properties: {
    gift: {
      type: 'number',
      controls: { inject: () => ({ '../wrap': 1, '../count': 2 }) }
    },
    wrap: {
      type: 'number',
      controls: {
        inject: value => value === 1 ? { '../count': 4 } : undefined
      }
    },
    count: {
      type: 'number',
      controls: { active: '../wrap === 1' }
    }
  }
}
