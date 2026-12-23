// Deliberately broken to prove CI blocks the merge. Never merge this file.
test('CI gate blocks a failing test', () => {
  expect(1 + 1).toBe(3);
});
