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
