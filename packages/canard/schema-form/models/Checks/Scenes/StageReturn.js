const schema = {
  type: 'object',
  properties: {
    stage: {
      type: 'number',
      controls: {
        inject: value => {
          const next = (value ?? 0) + 1
          if (next > 4) return
          return { '../stage': next, '../count': 2 * next, '../bonus': 8 }
        }
      }
    },
    count: { type: 'number', controls: { active: '../stage > 0 && ../stage !== 3' } },
    bonus: { type: 'number', default: 5, controls: { active: '../stage >= 2' } }
  }
}
