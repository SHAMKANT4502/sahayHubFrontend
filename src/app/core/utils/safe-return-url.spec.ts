import { safeReturnUrl } from './safe-return-url';

describe('safeReturnUrl', () => {
  it('allows in-app paths', () => {
    expect(safeReturnUrl('/account')).toBe('/account');
    expect(safeReturnUrl('/account?tab=1')).toBe('/account?tab=1');
  });

  it('falls back when nothing is given', () => {
    expect(safeReturnUrl(null)).toBe('/');
    expect(safeReturnUrl(undefined)).toBe('/');
  });

  ['//evil.com', '/\\evil.com', 'https://evil.com', 'javascript:alert(1)', '', 'account'].forEach(
    (url) => {
      it(`blocks "${url}"`, () => {
        expect(safeReturnUrl(url)).toBe('/');
      });
    },
  );
});