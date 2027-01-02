---
"@canard/schema-form": major
---

Breaking change: a field exists only while the `active` of every declaration applied to it holds. In 0.16.1, when a property and an `allOf` fragment both stated `active` for the same field, only the fragment's condition counted, and of several fragments only the last one's. A condition in a fragment that is not applied still does not count.

```ts
// 0.16.1: coupon is shown while plan is 'pro', whatever country is
const before = {
  type: 'object',
  properties: {
    country: { type: 'string' },
    plan: { type: 'string' },
    coupon: { type: 'string', computed: { active: '../country === "KR"' } },
  },
  allOf: [
    { properties: { coupon: { computed: { active: '../plan === "pro"' } } } },
  ],
};
```

With both conditions kept, `coupon` now needs `country` to be `'KR'` and `plan` to be `'pro'`. To keep the 0.16.1 result, remove the condition that the fragment used to replace:

```ts
const after = {
  type: 'object',
  properties: {
    country: { type: 'string' },
    plan: { type: 'string' },
    coupon: { type: 'string' },
  },
  allOf: [
    { properties: { coupon: { controls: { active: '../plan === "pro"' } } } },
  ],
};
```
