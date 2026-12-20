// Only these fields cross the boundary. Each example stores one local resource.
export const services = {
  'share-with-people': [
    'Access requests',
    { person: 'Alex|Noa|Kai', role: 'View|Edit|None' },
    'Check ownership and resolve a member ID before applying a role.',
  ],
  'cookie-notice': [
    'Consent choices',
    { analytics: 'flag', preferences: 'flag' },
    'Apply saved choices before starting optional scripts.',
  ],
  'notification-settings': [
    'Alert preferences',
    { matrix: 'matrix', muted: 'flag' },
    'Map each pair to email and push for sales, proofs and replies.',
  ],
  'edit-with-ai': [
    'Draft decisions',
    { accepted: 'flag' },
    'Attach a server-side revision ID. Keep draft text out of the activity log.',
  ],
  'payment-card': [
    'Card visibility',
    { visible: 'flag' },
    'Use a hosted card field. Log visibility only and keep card numbers out of the app.',
  ],
  'referral-card': [
    'Referral activity',
    { referrals: 'count?', copied: 'flag?' },
    'Issue a unique invitation and count verified signups on the server.',
  ],
  'voice-room': [
    'Speaker requests',
    { selection: 'Nico|Aya|Ren', requested: 'Nico|Aya|Ren|null' },
    'Check room membership before passing the microphone.',
  ],
  'voice-presence': [
    'Turn history',
    { selection: 'Listen|Speak|Mute', turn: 'count', interrupted: 'flag' },
    'Join turn IDs to your audio session. Only the player can confirm playback.',
  ],
  'scheduled-agents': [
    'Run schedule',
    { zone: 'zone', next: 'dates' },
    'Check future run times again in the scheduler. Empty dates clear the schedule.',
  ],
  'workflow-card': [
    'Workflow steps',
    { action: 'Resize|Label|Archive', done: 'flag' },
    'Check the job ID and read the result from your worker.',
  ],
  'link-preview': [
    'Preview style',
    { mode: 'Full|Small|Text' },
    'Save the style separately. Supply metadata from your own trusted catalogue.',
  ],
  'permission-notice': [
    'Permission choices',
    { choice: 'Files|Photos|Audio|null', allowed: 'flag', status: 'used|revoked?' },
    'Check the resource grant on each read and invalidate revoked grants.',
  ],
  'ticket-sorter': [
    'Routing decisions',
    { item: 'Parcel|Billing|Color', result: 'Delivery|Accounts|Print quality|null' },
    'Join the decision to an existing ticket before routing. A null result clears the suggestion.',
  ],
  'send-and-resend-button': [
    'Delivery attempts',
    { sent: 'count' },
    'Enforce cooldown and attempt limits on your server.',
  ],
  'vpn-switch': [
    'Connection preference',
    { open: 'flag', style: 'West|East|North' },
    'Ask the network client for its connection state before reporting success.',
  ],
  'team-members': [
    'Member changes',
    { name: 'Mina|Jae|Noa', access: 'Can edit|Can view|Removed' },
    'Check administrator access and resolve a member ID before applying the change.',
  ],
  'connected-tools': [
    'Tool selection',
    { enabled: 'tools' },
    'Check each connection with its provider and handle revoked tokens.',
  ],
  'api-keys': [
    'Key requests',
    { scope: 'Read|Write|All', active: 'flag' },
    'Authorize issuance and revocation separately. Never save key material in this log.',
  ],
  'upgrade-screen': [
    'Plan selection',
    { subject: 'Plus|Pro|Team', yearly: 'flag', confirmed: 'flag' },
    'Read the current price from billing and wait for provider confirmation.',
  ],
  'webhook-tester': [
    'Delivery types',
    { item: 'Created|Paid|Refunded' },
    'Resolve a registered destination on the server. The payload stays in this demo.',
  ],
  'cancel-a-plan': [
    'Renewal requests',
    { subject: 'Solo|Team|Studio', confirmed: 'flag', renew: 'flag?' },
    'Fetch the effective end date from billing before showing a cancellation.',
  ],
  'confirm-a-payment': [
    'Checkout steps',
    { subject: 'Print|Frame|Set', stage: 'summary|review|receipt', confirmed: 'flag' },
    'Use a provider checkout session. Never derive payment status from browser events.',
  ],
  'dangerous-settings': [
    'Deletion requests',
    { mode: 'Flux|Limen|Proof' },
    'Require fresh authorization. A typed name alone cannot authorize deletion.',
  ],
  'connect-a-domain': [
    'DNS checks',
    { item: 'TXT|CNAME|A', result: 'Mismatch|Verified|Alias confirmed|Address matched|null' },
    'Verify ownership with a new challenge before connecting a domain.',
  ],
  'secret-values': [
    'Reveal history',
    { visible: 'flag' },
    'Authorize every reveal. Record the action without copying secret values.',
  ],
  'email-sign-in-link': [
    'Sign-in device',
    { mode: 'Desktop|Phone|Tablet' },
    'Issue and expire single-use links through your identity provider.',
  ],
  'forecast-order-ticket': [
    'Paper tickets',
    { selection: 'Rain|Sun|Snow|Fog', qty: 'count', priceCents: 'count', confirmed: 'flag' },
    'Use a server quote and position limits before accepting any order.',
  ],
  'two-step-sign-in-setup': [
    'Factor selection',
    { mode: 'App|Email|SMS' },
    'Check enrollment with the identity provider. Never log a verification code.',
  ],
  'settings-page': [
    'Account preferences',
    { orders: 'flag', proofs: 'flag', report: 'flag' },
    'Load these preferences for the signed-in member.',
  ],
  'calendar-page': [
    'Reservation requests',
    { day: 'day', reserved: 'flag' },
    'Check a dated slot for conflicts before confirming the booking.',
  ],
  'inbox-page': [
    'Archive selection',
    { archived: 'threads' },
    'Resolve thread IDs and check mailbox access before updating them.',
  ],
  'support-page': [
    'Reply activity',
    { ticket: 'Paper|Parcel|Size' },
    'Check access to the ticket and store replies separately from event logs.',
  ],
};
