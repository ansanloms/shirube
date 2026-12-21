export const checkpoint = {
  "@type": "Event",
  uid: "7c1b2a40-5e0d-4f6a-9b3c-1d2e3f4a5b6c",
  updated: "2024-05-01T00:00:00Z",
  title: "山頂",
  start: "2024-05-03T09:00:00",
  timeZone: "Asia/Tokyo",
  keywords: { checkpoint: true },
};
export const stay = {
  ...checkpoint,
  uid: "0e9d8c7b-6a5f-4e3d-8c2b-1a0f9e8d7c6b",
  title: "駐車場",
  start: "2024-05-03T10:00:00",
  duration: "PT1H",
  keywords: { stay: true },
};
export const group = {
  "@type": "Group",
  version: "2.0",
  uid: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
  updated: "2024-05-01T00:00:00Z",
  title: "山登り",
  entries: [checkpoint, stay],
};
