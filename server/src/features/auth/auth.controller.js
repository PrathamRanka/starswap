import { randomBytes, timingSafeEqual } from 'node:crypto';
import authService from './auth.service.js';
import { SESSION_COOKIE_NAME } from '../../config/session.js';

export const redirectToGitHub = (req, res, next) => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const redirectUri = process.env.GITHUB_CALLBACK_URL;
  if (!clientId || !redirectUri) {
    return res.status(503).json({
      success: false,
      error: { code: 'OAUTH_NOT_CONFIGURED', message: 'GitHub sign-in is not configured.' }
    });
  }

  const state = randomBytes(32).toString('hex');
  req.session.oauthState = state;
  const githubUrl = new URL('https://github.com/login/oauth/authorize');
  githubUrl.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'read:user public_repo',
    state
  }).toString();

  req.session.save((error) => {
    if (error) return next(error);
    return res.redirect(githubUrl.toString());
  });
};

export const githubCallback = async (req, res, next) => {
  try {
    const { code, state, error } = req.query;
    if (error) {
      return res.status(400).json({
        success: false,
        error: { code: 'OAUTH_DENIED', message: 'GitHub authorization was not completed.' }
      });
    }
    if (typeof code !== 'string' || typeof state !== 'string' || typeof req.session?.oauthState !== 'string') {
      return res.status(400).json({
        success: false,
        error: { code: 'OAUTH_STATE_INVALID', message: 'Invalid OAuth callback. Please try signing in again.' }
      });
    }

    const expected = Buffer.from(req.session.oauthState);
    const received = Buffer.from(state);
    delete req.session.oauthState;
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
      return res.status(400).json({
        success: false,
        error: { code: 'OAUTH_STATE_INVALID', message: 'Invalid OAuth callback. Please try signing in again.' }
      });
    }

    const user = await authService.handleGitHubLogin(code);
    req.session.regenerate((regenerateError) => {
      if (regenerateError) return next(regenerateError);
      req.session.userId = user.id;
      req.session.username = user.username;
      req.session.save((saveError) => {
        if (saveError) return next(saveError);
        return res.redirect(new URL('/user', process.env.FRONTEND_URL).toString());
      });
    });
  } catch (callbackError) {
    return next(callbackError);
  }
};

export const logout = (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/'
    });
    return res.json({ success: true });
  });
};
