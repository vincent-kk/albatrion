import type { CompositeCase } from './types';

/** A nullable contact object whose channel picks phone or email, with a default in each branch. */
const contactSchema = {
  type: 'object',
  properties: {
    contact: {
      type: ['object', 'null'], controls: { discriminator: 'channel' },
      properties: { label: { type: 'string', default: 'home' } },
      oneOf: [
        { properties: { channel: { const: 'phone' }, phone: { type: 'string' } } },
        { properties: { channel: { const: 'email' }, email: { type: 'string' } } },
      ],
    },
  },
};

/** CX-23: a promoted contact fills its label default and switches channels. */
export const cx23NullableBranchObject: CompositeCase = {
  scenario: {
    name: 'composite.cx23-nullable-branch-object',
    description: 'A null contact suppresses its children; an object write promotes it and fills the sibling label default; a channel switch inside the promoted object swaps phone for email and keeps the phone source value (LANDING-018); writing null drops every child again.',
    schema: contactSchema,
    initialValue: { contact: null },
    steps: [
      { action: 'batch', steps: [], expect: { shape: { '/contact/phone': 'absent' }, outputValue: { contact: null } } },
      { action: 'batch', steps: [{ action: 'setValue', path: '/contact', value: { channel: 'phone', phone: '010' } }], expect: {
        shape: { '/contact/phone': 'present' }, outputValue: { contact: { channel: 'phone', label: 'home', phone: '010' } },
      } },
      { action: 'batch', steps: [{ action: 'setValue', path: '/contact/channel', value: 'email' }], expect: {
        shape: { '/contact/phone': 'absent', '/contact/email': 'present' }, outputValue: { contact: { channel: 'email', label: 'home' } },
      } },
      { action: 'batch', steps: [{ action: 'setValue', path: '/contact/channel', value: 'phone' }], expect: { values: { '/contact/phone': '010' } } },
      { action: 'batch', steps: [{ action: 'setValue', path: '/contact', value: null }], expect: { shape: { '/contact/phone': 'absent' }, outputValue: { contact: null } } },
    ],
  },
};
