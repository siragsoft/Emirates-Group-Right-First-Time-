import assert from 'node:assert/strict';
import test from 'node:test';
import { createExpressApp } from './app.js';

test('API workflow validates, creates, gates human decisions, and records an auditable event', async () => {
  const app = createExpressApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });

  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const payload = {
    requestType: 'Promotion',
    title: 'API integration test promotion request',
    department: 'HR',
    targetDepartment: 'HR',
    employeeId: 'EK-TEST-901',
    employeeName: 'Synthetic Test Employee',
    currentPositionId: 'POS-TEST-01',
    currentPositionTitle: 'HR Specialist',
    currentGrade: 5,
    targetPositionId: 'POS-TEST-02',
    targetPositionTitle: 'Senior HR Specialist',
    targetGrade: 6,
    hasBudgetApproval: true,
    budgetRefCode: 'TEST-BUDGET-001',
    businessJustification: 'Synthetic integration test with sufficient business justification.',
    attachments: [],
    submittedBy: 'Automated API Integration Test',
    originDepartment: 'HR'
  };

  try {
    const validationResponse = await fetch(`${baseUrl}/api/pre-validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    assert.equal(validationResponse.status, 200);
    const validation = await validationResponse.json() as { isValid: boolean };
    assert.equal(validation.isValid, true);

    const riskResponse = await fetch(`${baseUrl}/api/predict-risk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    assert.equal(riskResponse.status, 200);
    const risk = await riskResponse.json() as { riskTier?: string };
    assert.ok(risk.riskTier);

    const createResponse = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    assert.equal(createResponse.status, 201);
    const created = await createResponse.json() as { id: string; status: string; riskPrediction?: unknown };
    assert.ok(created.id);
    assert.equal(created.status, 'In HR Ops Review');
    assert.ok(created.riskPrediction);

    const shortReasonResponse = await fetch(`${baseUrl}/api/requests/${created.id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'Approve', actor: 'Integration Test Reviewer', reason: 'short' })
    });
    assert.equal(shortReasonResponse.status, 400);

    const duplicateBulkResponse = await fetch(`${baseUrl}/api/requests/bulk-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ids: [created.id, created.id],
        action: 'Flag for Review',
        actor: 'Integration Test Reviewer',
        reason: 'Duplicate ID negative test'
      })
    });
    assert.equal(duplicateBulkResponse.status, 400);

    const missingBulkResponse = await fetch(`${baseUrl}/api/requests/bulk-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ids: [created.id, 'REQ-DOES-NOT-EXIST'],
        action: 'Flag for Review',
        actor: 'Integration Test Reviewer',
        reason: 'No partial update negative test'
      })
    });
    assert.equal(missingBulkResponse.status, 404);

    const unchangedResponse = await fetch(`${baseUrl}/api/requests?search=EK-TEST-901`);
    const unchangedRequests = await unchangedResponse.json() as Array<{ id: string; status: string }>;
    assert.equal(unchangedRequests.find(item => item.id === created.id)?.status, 'In HR Ops Review');

    const bulkFlagResponse = await fetch(`${baseUrl}/api/requests/bulk-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ids: [created.id],
        action: 'Flag for Review',
        actor: 'Integration Test Reviewer',
        reason: 'Route this synthetic request for manual review.'
      })
    });
    assert.equal(bulkFlagResponse.status, 200);
    const bulkFlagResult = await bulkFlagResponse.json() as { success: boolean; count: number };
    assert.equal(bulkFlagResult.success, true);
    assert.equal(bulkFlagResult.count, 1);

    const actionResponse = await fetch(`${baseUrl}/api/requests/${created.id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'Approve',
        actor: 'Integration Test Reviewer',
        reason: 'Approved after synthetic API integration checks.'
      })
    });
    assert.equal(actionResponse.status, 200);
    const actionResult = await actionResponse.json() as { success: boolean; request: { status: string } };
    assert.equal(actionResult.success, true);
    assert.equal(actionResult.request.status, 'Approved');

    const auditResponse = await fetch(`${baseUrl}/api/audit-log?caseId=${encodeURIComponent(created.id)}`);
    assert.equal(auditResponse.status, 200);
    const auditEntries = await auditResponse.json() as Array<{ actionType: string; details: string }>;
    assert.ok(auditEntries.some(entry => entry.actionType === 'REQUEST_SUBMITTED'));
    assert.ok(auditEntries.some(entry => entry.actionType === 'HITL_OVERRIDE_FLAGGED'));
    assert.ok(auditEntries.some(entry => entry.actionType === 'HR_OPS_APPROVED'));

    const integrityResponse = await fetch(`${baseUrl}/api/audit-log/integrity`);
    assert.equal(integrityResponse.status, 200);
    const integrity = await integrityResponse.json() as { valid: boolean; algorithm: string };
    assert.equal(integrity.valid, true);
    assert.equal(integrity.algorithm, 'SHA-256');
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
});
