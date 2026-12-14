const TEST_DOMAIN = 'test-vz9dlemz1k74kj50.mlsender.net';

interface MailerSendRecipient {
  email: string;
  name?: string;
}

interface MailerSendTemplateEmail {
  to: MailerSendRecipient[];
  templateId: string;
  variables: Record<string, string>;
  subject?: string;
}

export async function sendMailersendTemplate(
  apiKey: string,
  email: MailerSendTemplateEmail,
  fromEmail?: string,
  fromName = 'Allport',
): Promise<void> {
  const response = await fetch('https://api.mailersend.com/v1/email', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: {
        email: fromEmail?.trim() || `noreply@${TEST_DOMAIN}`,
        name: fromName,
      },
      to: email.to,
      subject: email.subject,
      template_id: email.templateId,
      variables: email.to.map((recipient) => ({
        email: recipient.email,
        substitutions: Object.entries(email.variables).map(([varName, value]) => ({
          var: varName,
          value,
        })),
      })),
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`MailerSend request failed (${response.status}): ${detail}`);
  }
}
