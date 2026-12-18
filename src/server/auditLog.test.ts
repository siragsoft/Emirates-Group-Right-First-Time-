import assert from 'node:assert/strict';
import test from 'node:test';
import { inMemoryAuditLog, logAuditEntry, verifyAuditChain } from './auditLog.js';

test('seeded audit events form a valid SHA-256 chain', () => {
  const result = verifyAuditChain();
  assert.equal(result.valid, true);
  assert.equal(result.algorithm, 'SHA-256');
  assert.equal(result.durable, false);
  assert.equal(result.immutable, false);
  assert.ok(result.entriesChecked > 0);
});

test('new audit events extend the chain and are verifiable', () => {
  const before = verifyAuditChain();
  const entry = logAuditEntry({
    caseId: 'TEST-CHAIN-001',
    trackingNumber: 'TEST-CHAIN-001',
    actor: 'Automated Test',
    actorRole: 'Line Manager',
    actionType: 'REQUEST_SUBMITTED',
    details: 'Test event used to verify audit hash-chain extension.'
  });
  const after = verifyAuditChain();

  assert.equal(after.valid, true);
  assert.equal(after.entriesChecked, before.entriesChecked + 1);
  assert.equal(entry.sequence, before.latestSequence + 1);
  assert.equal(entry.previousHash, before.latestHash);
  assert.match(entry.entryHash ?? '', /^[a-f0-9]{64}$/);
});

test('editing a chained event is detected by verification', () => {
  const entry = inMemoryAuditLog[0];
  const originalDetails = entry.details;

  try {
    entry.details = `${originalDetails} [tampered]`;
    const result = verifyAuditChain();
    assert.equal(result.valid, false);
    assert.equal(result.firstInvalidEntry, entry.id);
  } finally {
    entry.details = originalDetails;
  }

  assert.equal(verifyAuditChain().valid, true);
});
