import { describe, expect, test } from '@jest/globals';
import request from 'supertest';

import { app } from '../../../main/app';
import { PublicRoutes } from '../../../main/constants';

describe('Public Endpoints (No Authentication Required)', () => {
  test('GET /info returns build and runtime metadata', async () => {
    const res = await request(app).get(PublicRoutes.basePath + 'info');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/i);

    // Validate response structure contains expected nested build info and extra build info
    expect(res.body).toEqual(
      expect.objectContaining({
        build: expect.objectContaining({
          version: expect.any(String),
        }),
        extraBuildInfo: expect.objectContaining({
          host: expect.any(String),
          name: expect.stringMatching(/expressjs-template|finrem-citizen-ui/),
          uptime: expect.any(Number),
        }),
      })
    );

    // Verify build version is a valid non-empty string
    expect(res.body.build.version).toEqual(expect.any(String));
    expect(res.body.build.version.length).toBeGreaterThan(0);

    // Verify extraBuildInfo values are valid
    expect(res.body.extraBuildInfo.host).toEqual(expect.any(String));
    expect(res.body.extraBuildInfo.host.length).toBeGreaterThan(0);
    expect(res.body.extraBuildInfo.uptime).toBeGreaterThan(0);
  });

  test('GET /health endpoints are reachable and return valid health status', async () => {
    const healthEndpoints = ['/health', '/health/liveness', '/health/readiness'];

    for (const endpoint of healthEndpoints) {
      const res = await request(app).get(endpoint);

      // Health endpoints should return either 200 (healthy) or 503 (unhealthy), never 404 or 500
      expect([200, 503]).toContain(res.status);
      expect(res.headers['content-type']).toMatch(/application\/json/i);

      // Response should contain a non-empty JSON contract with status information
      expect(res.body).toEqual(
        expect.objectContaining({
          status: expect.any(String),
        })
      );
    }
  });

  test('GET /login renders login page or redirects to OIDC', async () => {
    const res = await request(app).get(PublicRoutes.login);

    // Either renders login form (200) or redirects to OIDC provider (302/303)
    expect([200, 302, 303]).toContain(res.status);
    if (res.status === 200) {
      expect(res.headers['content-type']).toMatch(/text\/html/i);
      expect(res.text).toMatch(/<html|<!doctype html|form/i);
    } else {
      expect(res.header.location).toEqual(expect.any(String));
      expect(res.header.location.length).toBeGreaterThan(0);
    }
  });

  test('GET /logout redirects to IDAM sign-out', async () => {
    const res = await request(app).get(PublicRoutes.logout);

    // Redirect to IDAM sign-out (302/303 are typical redirect codes)
    expect([302, 303]).toContain(res.status);
    expect(res.header.location).toEqual(expect.any(String));
    expect(res.header.location.length).toBeGreaterThan(0);
    expect(res.header.location).toMatch(/^https?:\/\/|^\//);  // Must be absolute URL or relative path
  });

  test('GET /oauth2/callback without code redirects to login', async () => {
    const res = await request(app).get(PublicRoutes.callbackUrl);

    // Missing code should redirect back to login or return error
    expect([302, 303, 400, 401, 500]).toContain(res.status);
    expect(res.status).not.toBe(200);  // Should never succeed
    
    if ([302, 303].includes(res.status)) {
      expect(res.header.location).toEqual(expect.any(String));
      expect(res.header.location.length).toBeGreaterThan(0);
    } else {
      expect(res.headers['content-type']).toMatch(/text\/html|application\/json/i);
      if (/application\/json/i.test(res.headers['content-type'])) {
        expect(res.body).toEqual(expect.any(Object));
      } else {
        expect(res.text).toMatch(/error|invalid|callback|html/i);
      }
    }
  });

  test('GET /cookies returns cookie settings page', async () => {
    const res = await request(app).get(PublicRoutes.cookies);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/i);
    expect(res.text).toContain('Cookies on Dividing your money and property');
  });

  test('GET /accessibility-statement returns accessibility statement page', async () => {
    const res = await request(app).get(PublicRoutes.accessibilityStatement);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/i);
    expect(res.text).toContain('Accessibility statement');
  });

  test('GET /terms-and-conditions returns terms and conditions page', async () => {
    const res = await request(app).get(PublicRoutes.termsAndConditions);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/i);
    expect(res.text).toContain('Terms and conditions');
  });

  test('GET /privacy-policy returns privacy policy page', async () => {
    const res = await request(app).get(PublicRoutes.privacyPolicy);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/i);
    expect(res.text).toContain('Privacy notice');
  });

  test('GET /contact-us returns contact us page', async () => {
    const res = await request(app).get(PublicRoutes.contactUs);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/i);
    expect(res.text).toContain('Contact us');
  });
});
