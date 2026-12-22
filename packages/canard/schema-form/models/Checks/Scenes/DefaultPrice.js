const schema = {
  type: 'object',
  properties: {
    on: { type: 'number' },
    mode: { type: 'number', controls: { active: '../on === 1' } },
    price: {
      type: 'number',
      default: 7,
      controls: {
        active: '../mode === 1',
        inject: value => ({ '../saved': value })
      }
    },
    detail: { type: 'number', controls: { active: '../price === 7' } },
    copy: { type: 'number', controls: { derived: '../price' } },
    saved: { type: 'number' }
  }
}
