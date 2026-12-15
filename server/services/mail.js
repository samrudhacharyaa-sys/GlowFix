/**
 * Transactional email for administrator password resets.
 *
 * Delivery goes through Knock (the recommended notification service): create a
 * workflow with the key in KNOCK_RESET_WORKFLOW (default `password-reset`), add
 * an email step whose template uses `data.reset_link`, and connect an email
 * provider such as SendGrid or Postmark inside Knock. Set KNOCK_API_KEY to
 * enable sending.
 *
 * When no key is configured the application does not deliver anything: the reset
 * request still answers with the same generic message, and the Super Admin uses
 * the backend-only recovery command instead. The reset token is never logged and
 * is never returned over HTTP.
 */
const apiUrl = () => (process.env.KNOCK_API_URL || 'https://api.knock.app').replace(/\/$/, '')
const workflowKey = () => process.env.KNOCK_RESET_WORKFLOW || 'password-reset'

export function mailConfigured() {
  return Boolean(String(process.env.KNOCK_API_KEY || '').trim())
}

export async function sendPasswordResetEmail({ user, resetLink, expiresInMinutes }) {
  if (!mailConfigured()) {
    console.warn(
      '[mail] Email delivery is not configured (KNOCK_API_KEY is empty). ' +
        'Ask the Super Admin to run the backend recovery command instead.',
    )
    return { delivered: false }
  }

  const response = await fetch(`${apiUrl()}/v1/workflows/${encodeURIComponent(workflowKey())}/trigger`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${process.env.KNOCK_API_KEY.trim()}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      recipients: [{ id: user.id, email: user.email, name: user.name }],
      data: {
        app_name: 'GlowFix',
        reset_link: resetLink,
        expires_in_minutes: expiresInMinutes,
      },
    }),
  })

  if (!response.ok) {
    // Never include the link or the token in logs.
    console.error(`[mail] Knock rejected the password reset email (HTTP ${response.status}).`)
    return { delivered: false }
  }

  return { delivered: true }
}
