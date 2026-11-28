import { afterEach, describe, expect, test } from 'vitest';

import {
  clearAuthCookies,
  getAccessTokenCookie,
  readAuthCookies,
  saveAuthCookies,
  updateAuthCookies
} from '@/auth/authCookies';

describe('auth cookies', () => {
  afterEach(() => {
    clearAuthCookies();
  });

  test('stores identity and token in cookies, exposing only identity in auth state', () => {
    saveAuthCookies({
      userId: 'user-123',
      login: 'user+test@example.com',
      accountId: 'account-123',
      accessToken: 'secret-token'
    });

    expect(readAuthCookies()).toEqual({
      userId: 'user-123',
      login: 'user+test@example.com',
      accountId: 'account-123'
    });
    // Токен авторизации больше не хранится в JS-доступной cookie (перенесён в HttpOnly)
    expect(getAccessTokenCookie()).toBeNull();
  });

  test('stores and reads firstName and lastName when provided', () => {
    saveAuthCookies({
      userId: 'user-123',
      login: 'user@example.com',
      accountId: 'account-123',
      accessToken: 'secret-token',
      firstName: 'Иван',
      lastName: 'Иванов'
    });

    expect(readAuthCookies()).toEqual({
      userId: 'user-123',
      login: 'user@example.com',
      accountId: 'account-123',
      firstName: 'Иван',
      lastName: 'Иванов'
    });
  });

  test('updates auth cookies with updateAuthCookies', () => {
    saveAuthCookies({
      userId: 'user-123',
      login: 'user@example.com',
      accountId: 'account-123',
      accessToken: 'secret-token'
    });

    updateAuthCookies({
      firstName: 'Петр',
      lastName: 'Петров'
    });

    expect(readAuthCookies()).toEqual({
      userId: 'user-123',
      login: 'user@example.com',
      accountId: 'account-123',
      firstName: 'Петр',
      lastName: 'Петров'
    });
  });

  test('clears the auth cookies', () => {
    saveAuthCookies({
      userId: 'user-123',
      login: 'user@example.com',
      accountId: 'account-123',
      accessToken: 'secret-token',
      firstName: 'Иван',
      lastName: 'Иванов'
    });

    clearAuthCookies();

    expect(readAuthCookies()).toBeNull();
    expect(getAccessTokenCookie()).toBeNull();
  });

  test('reads auth state successfully when accountId is missing/null', () => {
    saveAuthCookies({
      userId: 'user-123',
      login: 'user+test@example.com',
      accountId: null,
      accessToken: 'secret-token'
    });

    expect(readAuthCookies()).toEqual({
      userId: 'user-123',
      login: 'user+test@example.com',
      accountId: null
    });
    // Токен авторизации не читается из JS-accessible cookie
    expect(getAccessTokenCookie()).toBeNull();
  });
});
