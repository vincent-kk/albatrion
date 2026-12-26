---
"@canard/schema-form-antd5-plugin": patch
"@canard/schema-form-antd6-plugin": patch
"@canard/schema-form-antd-mobile-plugin": patch
"@canard/schema-form-mui-plugin": patch
---

Array inputs show the selections the form can read, and the form uses `undefined` for unread scalar item positions that survive output trimming. Checkbox groups keep the readable choices selected. In Ant Design 5 and 6 multiple Select, the empty position is shown as a `null` tag. Changing the selection emits the displayed array and replaces the unread item with `null`. A date, month or time range picker can show misfit when the whole input array is unread, even if the picker was already empty.
