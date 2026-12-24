export function resolveSwipeReplay(existingSwipe, requestedType) {
  if (!existingSwipe) return null;
  if (existingSwipe.type !== requestedType) {
    throw Object.assign(new Error('This repository already has a different swipe action.'), {
      statusCode: 409,
      code: 'SWIPE_CONFLICT'
    });
  }
  return { swipe: existingSwipe, replayed: true };
}

export function resolveIdempotencyReplay(existingSwipe, repoId, requestedType) {
  if (!existingSwipe) return null;
  if (existingSwipe.repoId !== repoId || existingSwipe.type !== requestedType) {
    throw Object.assign(new Error('This Idempotency-Key was already used for a different swipe request.'), {
      statusCode: 409,
      code: 'IDEMPOTENCY_KEY_REUSED'
    });
  }
  return { swipe: existingSwipe, replayed: true };
}
