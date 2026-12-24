import { timingSafeEqual } from 'node:crypto';

export function matchesOAuthState(expectedState, receivedState) {
  if (typeof expectedState !== 'string' || typeof receivedState !== 'string') return false;
  const expected = Buffer.from(expectedState);
  const received = Buffer.from(receivedState);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
