import assert from 'node:assert/strict';
import test from 'node:test';
import nodemailer from 'nodemailer';

test('transactional email supplies a valid reply-to for Gmail and Resend without network access', async () => {
  const originalEnv = {
    VERCEL: process.env.VERCEL,
    GMAIL_USER: process.env.GMAIL_USER,
    GMAIL_APP_PASSWORD: process.env.GMAIL_APP_PASSWORD,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    REGISTRATION_EMAIL_FROM: process.env.REGISTRATION_EMAIL_FROM
  };
  const originalCreateTransport = nodemailer.createTransport;
  const originalFetch = globalThis.fetch;
  let capturedMessage: any;
  let closed = false;

  try {
    process.env.VERCEL = '1';
    process.env.GMAIL_USER = 'club@example.com';
    process.env.GMAIL_APP_PASSWORD = 'fake-test-password';
    (nodemailer as any).createTransport = () => ({
      sendMail: async (message: any) => {
        capturedMessage = message;
        return { accepted: ['club@example.com'] };
      },
      close: () => { closed = true; }
    });
    const { sendTransactionalEmail } = await import('../api/index');
    await sendTransactionalEmail('club@example.com', 'Đăng ký', '<p>Test</p>', 'student@example.com');
    assert.equal(capturedMessage.replyTo.address, 'student@example.com');
    assert.equal(capturedMessage.from.address, 'club@example.com');
    assert.equal(closed, true);

    await sendTransactionalEmail('club@example.com', 'Xác nhận', '<p>Test</p>');
    assert.equal(capturedMessage.replyTo.address, 'club@example.com');

    await sendTransactionalEmail('club@example.com', 'Test', '<p>Test</p>', 'invalid\r\nInjected: test');
    assert.equal(capturedMessage.replyTo.address, 'club@example.com');

    process.env.GMAIL_APP_PASSWORD = '';
    process.env.RESEND_API_KEY = 'fake-api-key';
    process.env.REGISTRATION_EMAIL_FROM = 'Club <notify@example.com>';
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      capturedMessage = JSON.parse(String(init?.body || '{}'));
      return new Response(JSON.stringify({ id: 'test-id' }), { status: 200 });
    }) as typeof fetch;
    await sendTransactionalEmail('club@example.com', 'Đăng ký', '<p>Test</p>', 'student@example.com');
    assert.equal(capturedMessage.reply_to, 'student@example.com');
  } finally {
    (nodemailer as any).createTransport = originalCreateTransport;
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
