const schema = {
  type: 'object',
  properties: {
    on: { type: 'number' },
    mode: { type: 'number', controls: { active: '../on === 1' } },
    price: {
      type: 'number',
      controls: {
        active: '../mode === 1',
        inject: value => ({ '../saved': value })
      }
    },
    copy: { type: 'number', controls: { derived: '../price' } },
    saved: { type: 'number' }
  }
}
