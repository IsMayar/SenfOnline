import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RecoveryTokenState } from '../../src/index.ts';
test('recovery token is available only after successful server validation and clears on completion', async () => {
  const state = new RecoveryTokenState();
  assert.equal(state.getToken(), null);
  await assert.rejects(state.verify('invalid', async () => { throw new Error('invalid'); }));
  assert.equal(state.getToken(), null);
  assert.equal(await state.verify('synthetic', async token => assert.equal(token, 'synthetic')), true);
  assert.equal(state.getToken(), 'synthetic');
  state.clear();
  assert.equal(state.getToken(), null);
});
test('late verification cannot restore a cleared token', async () => {
  const state = new RecoveryTokenState();
  let resolve!: () => void;
  const result = state.verify('synthetic', () => new Promise<void>(r => { resolve = r; }));
  state.clear();
  resolve();
  assert.equal(await result, false);
  assert.equal(state.getToken(), null);
});
