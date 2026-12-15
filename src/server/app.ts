import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { runPreValidation } from './preValidator.js';
import { predictRisk } from './riskEngine.js';
import { loadAndAnalyzeEventLog } from './processMining.js';
import { inMemoryAuditLog, inMemoryRequests, logAuditEntry } from './auditLog.js';
import { handleAssistantChat } from './assistant.js';
import { P2PRequest, OrgPosition, ValidationRule } from '../types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createExpressApp() {
  const app = express();
  app.use(express.json());

  // Load static reference datasets with multiple path resolutions for local and serverless Vercel
  const possiblePositionPaths = [
    path.resolve(process.cwd(), 'data', 'org_positions.json'),
    path.resolve(__dirname, '..', '..', 'data', 'org_positions.json'),
    path.resolve(__dirname, '..', 'data', 'org_positions.json'),
    path.resolve(__dirname, 'data', 'org_positions.json')
  ];

  let positions: OrgPosition[] = [];
  for (const p of possiblePositionPaths) {
    if (fs.existsSync(p)) {
      try {
        positions = JSON.parse(fs.readFileSync(p, 'utf-8'));
        break;
      } catch (err) {
        console.error('Failed reading positions at', p, err);
      }
    }
  }

  if (positions.length === 0) {
    positions = [
      { id: 'POS-EK-101', title: 'First Officer A380', grade: 8, department: 'Flight Operations', division: 'Flight Deck Crew', reportsTo: 'POS-EK-100', reportsToTitle: 'Fleet Captain A380', currentOccupantId: 'EK-88210', currentOccupantName: 'Capt. Tariq Al-Maktoum', location: 'Dubai Headquarters (EGC)', status: 'Occupied', budgetedFTE: 1 },
      { id: 'POS-EK-102', title: 'Senior First Officer B777', grade: 9, department: 'Flight Operations', division: 'Flight Deck Crew', reportsTo: 'POS-EK-100', reportsToTitle: 'Fleet Captain B777', currentOccupantId: 'EK-77341', currentOccupantName: 'Sarah Jenkins', location: 'Dubai Headquarters (EGC)', status: 'Occupied', budgetedFTE: 1 },
      { id: 'POS-EK-103', title: 'Captain B777 (Command)', grade: 11, department: 'Flight Operations', division: 'Flight Deck Crew', reportsTo: 'POS-EK-100', reportsToTitle: 'Chief Pilot Operations', currentOccupantId: null, currentOccupantName: null, location: 'Dubai Headquarters (EGC)', status: 'Vacant', budgetedFTE: 1 },
      { id: 'POS-EK-201', title: 'Airport Services Duty Manager', grade: 7, department: 'Airport Operations', division: 'Terminal 3 Operations', reportsTo: 'POS-EK-200', reportsToTitle: 'Terminal Operations Lead', currentOccupantId: 'EK-62914', currentOccupantName: 'Farhan Saeed', location: 'Dubai International (DXB T3)', status: 'Occupied', budgetedFTE: 1 },
      { id: 'POS-EK-301', title: 'Revenue Management Specialist', grade: 7, department: 'Commercial', division: 'Network Revenue Optimization', reportsTo: 'POS-EK-300', reportsToTitle: 'VP Commercial Strategy', currentOccupantId: 'EK-50192', currentOccupantName: 'David Chen', location: 'Emirates Group Headquarters', status: 'Occupied', budgetedFTE: 1 },
      { id: 'POS-EK-303', title: 'Global Key Account Manager', grade: 9, department: 'Commercial', division: 'Corporate Sales', reportsTo: 'POS-EK-300', reportsToTitle: 'VP Commercial Strategy', currentOccupantId: null, currentOccupantName: null, location: 'Emirates Group Headquarters', status: 'Vacant', budgetedFTE: 1 },
      { id: 'POS-EK-402', title: 'Base Maintenance Project Manager', grade: 10, department: 'Engineering', division: 'Heavy Maintenance', reportsTo: 'POS-EK-400', reportsToTitle: 'VP Engineering', currentOccupantId: null, currentOccupantName: null, location: 'Emirates Engineering Centre', status: 'Vacant', budgetedFTE: 1 },
      { id: 'POS-EK-501', title: 'HR Business Partner - Cabin Crew', grade: 8, department: 'HR', division: 'HR Operations', reportsTo: 'POS-EK-500', reportsToTitle: 'SVP HR Operations', currentOccupantId: null, currentOccupantName: null, location: 'Emirates Group Headquarters', status: 'Vacant', budgetedFTE: 1 }
    ];
  }

  const possibleRulePaths = [
    path.resolve(process.cwd(), 'data', 'validation_rules.json'),
    path.resolve(__dirname, '..', '..', 'data', 'validation_rules.json'),
    path.resolve(__dirname, '..', 'data', 'validation_rules.json'),
    path.resolve(__dirname, 'data', 'validation_rules.json')
  ];

  let rules: ValidationRule[] = [];
  for (const p of possibleRulePaths) {
    if (fs.existsSync(p)) {
      try {
        rules = JSON.parse(fs.readFileSync(p, 'utf-8'));
        break;
      } catch (err) {
        console.error('Failed reading rules at', p, err);
      }
    }
  }

  if (rules.length === 0) {
    rules = [
      { id: 'RULE-01', code: 'JUSTIFICATION_LENGTH', name: 'Minimum Justification Rigor', description: 'Business justification must contain at least 15 characters.', severity: 'CRITICAL_BLOCKER', applicableRequestTypes: ['Lateral Transfer', 'Promotion', 'New Position', 'End of Service', 'Position Deletion'], field: 'businessJustification', minChars: 15 },
      { id: 'RULE-02A', code: 'LATERAL_GRADE_EQUALITY', name: 'Lateral Transfer Grade Consistency', description: 'Target position grade must strictly match current grade.', severity: 'CRITICAL_BLOCKER', applicableRequestTypes: ['Lateral Transfer'], field: 'targetGrade', condition: 'targetGrade == currentGrade' },
      { id: 'RULE-02B', code: 'PROMOTION_GRADE_INCREASE', name: 'Promotion Grade Ascension', description: 'Target grade must be strictly higher than current employee grade.', severity: 'CRITICAL_BLOCKER', applicableRequestTypes: ['Promotion'], field: 'targetGrade', condition: 'targetGrade > currentGrade' },
      { id: 'RULE-03', code: 'BUDGET_APPROVAL_REQUIRED', name: 'Budgetary Authorization Enforcement', description: 'New Position and Promotions strictly require verified budget approval.', severity: 'CRITICAL_BLOCKER', applicableRequestTypes: ['New Position', 'Promotion'], field: 'hasBudgetApproval', condition: 'hasBudgetApproval == true' },
      { id: 'RULE-04', code: 'EMPLOYEE_IDENTIFIER_REQUIRED', name: 'Valid Emirates Group Employee Identification', description: 'Transfers and promotions strictly require a valid employee ID.', severity: 'CRITICAL_BLOCKER', applicableRequestTypes: ['Lateral Transfer', 'Promotion', 'End of Service'], field: 'employeeId' }
    ];
  }

  // API Route 1: Smart Pre-Submission Rule Engine
  app.post('/api/pre-validate', (req, res) => {
    try {
      const result = runPreValidation(req.body);

      logAuditEntry({
        caseId: req.body.caseId || 'DRAFT-IN-PROGRESS',
        trackingNumber: req.body.trackingNumber || 'DRAFT-REQUEST',
        actor: req.body.actor || 'Line Manager',
        actorRole: 'System Rule Engine',
        actionType: result.isValid ? 'PRE_VALIDATION_PASSED' : 'PRE_VALIDATION_BLOCKED',
        details: result.isValid
          ? `Pre-submission validation passed for ${req.body.requestType}. All required checks verified.`
          : `Pre-submission validation blocked: ${Object.values(result.errors).join('; ')}`,
        metadata: {
          rulesTriggered: result.ruleResults.filter(r => !r.passed).map(r => r.code)
        }
      });

      res.json(result);
    } catch (error: any) {
      console.error('Error in /api/pre-validate:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // API Route 2: In-Flight Deterministic Risk Heuristic (Demo)
  app.post('/api/predict-risk', (req, res) => {
    try {
      const risk = predictRisk(req.body);

      logAuditEntry({
        caseId: req.body.caseId || 'INFERENCE-RUN',
        trackingNumber: req.body.trackingNumber || 'P2P-INFERENCE',
        actor: 'Deterministic Risk Heuristic (Demo)',
        actorRole: 'AI Risk Engine',
        actionType: 'RISK_SCORING_COMPUTED',
        details: `Calculated Return Risk: ${risk.returnRisk}% | Delay Risk: ${risk.delayRisk}% | Tier: ${risk.riskTier}`,
        metadata: {
          returnRisk: risk.returnRisk,
          delayRisk: risk.delayRisk,
          shapSummary: risk.shapValues.slice(0, 2).map(s => `${s.impact > 0 ? '+' : ''}${s.impact}% ${s.displayName}`).join(', ')
        }
      });

      res.json(risk);
    } catch (error: any) {
      console.error('Error in /api/predict-risk:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // API Route 3: Process Mining & Optimization Engine
  app.get('/api/process-analytics', (req, res) => {
    try {
      const analytics = loadAndAnalyzeEventLog();
      res.json(analytics);
    } catch (error: any) {
      console.error('Error in /api/process-analytics:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // API Route 4: In-memory demonstration audit log (not immutable or persistent)
  app.get('/api/audit-log', (req, res) => {
    try {
      const { caseId, limit } = req.query;
      let logs = [...inMemoryAuditLog];
      if (caseId) {
        logs = logs.filter(l => l.caseId === caseId || l.trackingNumber === caseId);
      }
      if (limit) {
        logs = logs.slice(0, Number(limit));
      }
      res.json(logs);
    } catch (error: any) {
      console.error('Error in /api/audit-log:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // P2P Requests list
  app.get('/api/requests', (req, res) => {
    try {
      const { status, department, search } = req.query;
      let results = [...inMemoryRequests];

      if (status && status !== 'all') {
        results = results.filter(r => r.status === status);
      }
      if (department && department !== 'all') {
        results = results.filter(r => r.department === department || r.targetDepartment === department);
      }
      if (search) {
        const query = String(search).toLowerCase();
        results = results.filter(r =>
          r.trackingNumber.toLowerCase().includes(query) ||
          r.title.toLowerCase().includes(query) ||
          (r.employeeName && r.employeeName.toLowerCase().includes(query)) ||
          (r.employeeId && r.employeeId.toLowerCase().includes(query))
        );
      }

      res.json(results);
    } catch (error: any) {
      console.error('Error in /api/requests:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Submit new P2P Request
  app.post('/api/requests', (req, res) => {
    try {
      const validation = runPreValidation(req.body);
      if (!validation.isValid) {
        return res.status(400).json({
          error: 'Pre-submission validation failed',
          validation
        });
      }

      const seq = inMemoryRequests.length + 112;
      const id = `REQ-2026-${seq}`;
      const trackingNumber = `P2P-EK-2026-${String(seq).padStart(4, '0')}`;

      // Calculate risk scores
      const riskPrediction = predictRisk({
        requestType: req.body.requestType,
        currentGrade: req.body.currentGrade,
        targetGrade: req.body.targetGrade,
        originDepartment: req.body.department,
        targetDepartment: req.body.targetDepartment || req.body.department,
        hasBudgetApproval: req.body.hasBudgetApproval,
        businessJustification: req.body.businessJustification,
        hasAttachments: req.body.attachments && req.body.attachments.length > 0
      });

      const isExpress = riskPrediction.autoExpressLaneEligible;
      // Express-lane eligibility is a recommendation only; every case remains subject to human review.
      const status = 'In HR Ops Review';
      const currentStepOwner = 'HR Operations (Human Review Required)';

      const newRequest: P2PRequest = {
        id,
        trackingNumber,
        requestType: req.body.requestType,
        title: req.body.title || `${req.body.requestType} for ${req.body.employeeName || req.body.targetPositionTitle || 'Position'}`,
        status,
        currentStepOwner,
        department: req.body.department,
        targetDepartment: req.body.targetDepartment || req.body.department,
        employeeId: req.body.employeeId,
        employeeName: req.body.employeeName,
        currentPositionId: req.body.currentPositionId,
        currentPositionTitle: req.body.currentPositionTitle,
        currentGrade: req.body.currentGrade ? Number(req.body.currentGrade) : undefined,
        targetPositionId: req.body.targetPositionId,
        targetPositionTitle: req.body.targetPositionTitle,
        targetGrade: req.body.targetGrade ? Number(req.body.targetGrade) : undefined,
        hasBudgetApproval: Boolean(req.body.hasBudgetApproval),
        budgetRefCode: req.body.budgetRefCode || (req.body.hasBudgetApproval ? `BUD-EK-AUTO-${Date.now().toString().slice(-4)}` : undefined),
        businessJustification: req.body.businessJustification,
        attachments: req.body.attachments || [],
        submittedBy: req.body.submittedBy || 'Capt. Tariq Al-Maktoum (Line Manager)',
        submittedAt: new Date().toISOString(),
        lastUpdatedAt: new Date().toISOString(),
        riskPrediction,
        auditTrailCount: 3
      };

      inMemoryRequests.unshift(newRequest);

      // Audit logs
      logAuditEntry({
        caseId: id,
        trackingNumber,
        actor: newRequest.submittedBy,
        actorRole: 'Line Manager',
        actionType: 'REQUEST_SUBMITTED',
        details: `Line manager submitted ${newRequest.requestType} request. Target: ${newRequest.targetPositionTitle || 'Role'}.`,
        metadata: {
          returnRisk: riskPrediction.returnRisk,
          delayRisk: riskPrediction.delayRisk
        }
      });

      if (isExpress) {
        logAuditEntry({
          caseId: id,
          trackingNumber,
          actor: 'P2P Express Lane Orchestrator',
          actorRole: 'System Rule Engine',
          actionType: 'EXPRESS_LANE_RECOMMENDED',
          details: 'Case meets the demo heuristic for an Express Lane recommendation. Human review is still required; no ERP handoff is performed.',
          metadata: {
            returnRisk: riskPrediction.returnRisk,
            delayRisk: riskPrediction.delayRisk
          }
        });
      }

      res.status(201).json(newRequest);
    } catch (error: any) {
      console.error('Error submitting request:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Human-in-the-Loop (HITL) Action Handler
  app.post('/api/requests/:id/action', (req, res) => {
    try {
      const { id } = req.params;
      const { action, actor, reason } = req.body;

      const request = inMemoryRequests.find(r => r.id === id);
      if (!request) {
        return res.status(404).json({ error: 'Request not found' });
      }

      request.hitlActionTaken = {
        action,
        actor: actor || 'HR Ops Specialist',
        reason: reason || 'Review completed per standard operating procedure',
        timestamp: new Date().toISOString()
      };
      request.lastUpdatedAt = new Date().toISOString();
      request.auditTrailCount = (request.auditTrailCount || 1) + 1;

      let auditActionType: any = 'HITL_ACCEPTED_RECOMMENDATION';
      if (action === 'Override') {
        auditActionType = 'HITL_OVERRIDE_FLAGGED';
        request.currentStepOwner = 'HR Operations Lead (Manual Review)';
      } else if (action === 'Approve') {
        auditActionType = 'HR_OPS_APPROVED';
        request.status = 'Approved';
        request.currentStepOwner = 'Approved by Human Reviewer (Demo; no ERP sync)';
      } else if (action === 'Return') {
        auditActionType = 'RETURNED_TO_MANAGER';
        request.status = 'Returned to Manager';
        request.currentStepOwner = 'Line Manager (Awaiting Correction)';
      } else if (action === 'Accept') {
        auditActionType = 'HITL_ACCEPTED_RECOMMENDATION';
        request.status = 'In HR Ops Review';
        request.currentStepOwner = 'HR Operations (Human Review Required)';
      }

      logAuditEntry({
        caseId: request.id,
        trackingNumber: request.trackingNumber,
        actor: actor || 'HR Ops Reviewer',
        actorRole: 'HR Operations',
        actionType: auditActionType,
        details: `Human-in-the-Loop Decision: [${action}] by ${actor || 'HR Ops Specialist'}. Reason: "${reason || 'No comments specified.'}"`,
        metadata: {
          overrideReason: reason,
          returnRisk: request.riskPrediction?.returnRisk,
          delayRisk: request.riskPrediction?.delayRisk
        }
      });

      res.json({ success: true, request });
    } catch (error: any) {
      console.error('Error handling request action:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Bulk Action Handler for HR Operations
  app.post('/api/requests/bulk-action', (req, res) => {
    try {
      const { ids, action, actor, reason } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: 'ids array is required and must not be empty' });
      }

      const updatedRequests: P2PRequest[] = [];
      const timestamp = new Date().toISOString();

      for (const id of ids) {
        const reqItem = inMemoryRequests.find(r => r.id === id);
        if (!reqItem) continue;

        if (action === 'Batch Approve') {
          reqItem.status = 'Approved';
          reqItem.currentStepOwner = 'Approved by Human Reviewer (Demo; no ERP sync)';
          reqItem.lastUpdatedAt = timestamp;
          reqItem.hitlActionTaken = {
            action: 'Approve',
            actor: actor || 'HR Ops Specialist (Bulk)',
            reason: reason || 'Bulk approved via low-risk high-throughput fast track',
            timestamp
          };
          reqItem.auditTrailCount = (reqItem.auditTrailCount || 1) + 1;

          logAuditEntry({
            caseId: reqItem.id,
            trackingNumber: reqItem.trackingNumber,
            actor: actor || 'HR Operations Bulk Gate',
            actorRole: 'HR Operations',
            actionType: 'HR_OPS_APPROVED',
            details: `Human reviewer approved request ${reqItem.trackingNumber} in the demonstration workflow. No ERP synchronization is performed. Rationale: ${reason || 'Reviewer recorded approval.'}`,
            metadata: {
              returnRisk: reqItem.riskPrediction?.returnRisk,
              delayRisk: reqItem.riskPrediction?.delayRisk
            }
          });
        } else if (action === 'Flag for Review') {
          reqItem.currentStepOwner = 'HR Operations Lead (Priority Manual Review)';
          reqItem.lastUpdatedAt = timestamp;
          reqItem.hitlActionTaken = {
            action: 'Override',
            actor: actor || 'HR Ops Specialist (Bulk)',
            reason: reason || 'Bulk flagged for specialized HR and Compensation review',
            timestamp
          };
          reqItem.auditTrailCount = (reqItem.auditTrailCount || 1) + 1;

          logAuditEntry({
            caseId: reqItem.id,
            trackingNumber: reqItem.trackingNumber,
            actor: actor || 'HR Operations Bulk Gate',
            actorRole: 'HR Operations',
            actionType: 'HITL_OVERRIDE_FLAGGED',
            details: `Bulk Flagged for Review: ${reqItem.trackingNumber} triaged into priority review docket. Rationale: ${reason || 'Elevated risk parameters flagged.'}`,
            metadata: {
              returnRisk: reqItem.riskPrediction?.returnRisk,
              delayRisk: reqItem.riskPrediction?.delayRisk
            }
          });
        }

        updatedRequests.push(reqItem);
      }

      res.json({
        success: true,
        count: updatedRequests.length,
        action,
        updatedRequests
      });
    } catch (error: any) {
      console.error('Error in /api/requests/bulk-action:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Predictive Risk Heatmap Data by Department
  app.get('/api/risk-heatmap', (req, res) => {
    try {
      const depts = [
        'Flight Operations',
        'Airport Operations',
        'Commercial',
        'Engineering',
        'HR'
      ];

      const heatmap = depts.map(dept => {
        const deptReqs = inMemoryRequests.filter(
          r => r.department === dept || r.targetDepartment === dept
        );

        const totalPending = deptReqs.length;
        let low = 0;
        let med = 0;
        let high = 0;
        let sumReturn = 0;
        let sumDelay = 0;

        for (const r of deptReqs) {
          const tier = r.riskPrediction?.riskTier || 'Low';
          if (tier === 'Low') low++;
          else if (tier === 'Medium') med++;
          else if (tier === 'High') high++;

          sumReturn += r.riskPrediction?.returnRisk || 20;
          sumDelay += r.riskPrediction?.delayRisk || 25;
        }

        const avgReturnRisk = totalPending > 0 ? Math.round(sumReturn / totalPending) : 18;
        const avgDelayRisk = totalPending > 0 ? Math.round(sumDelay / totalPending) : 22;
        const highRiskPercentage = totalPending > 0 ? Math.round((high / totalPending) * 100) : 0;

        let riskPocketAlert = 'Nominal Risk Profile';
        if (highRiskPercentage >= 50) {
          riskPocketAlert = 'Critical Risk Pocket: High lateral grade mismatch & budget deficiency concentration';
        } else if (highRiskPercentage > 25 || med >= 2) {
          riskPocketAlert = 'Moderate Watch: Multi-grade leaps require Compensation Committee alignment';
        } else {
          riskPocketAlert = 'Optimal Throughput: Express Lane candidate pool';
        }

        return {
          department: dept,
          totalPending,
          lowRiskCount: low,
          medRiskCount: med,
          highRiskCount: high,
          avgReturnRisk,
          avgDelayRisk,
          highRiskPercentage,
          riskPocketAlert
        };
      });

      res.json(heatmap);
    } catch (error: any) {
      console.error('Error in /api/risk-heatmap:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Bilingual Conversational Assistant endpoint
  app.post('/api/assistant/chat', async (req, res) => {
    try {
      const response = await handleAssistantChat(req.body);
      res.json(response);
    } catch (error: any) {
      console.error('Error in assistant chat:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Reference data endpoints
  app.get('/api/positions', (req, res) => {
    res.json(positions);
  });

  app.get('/api/rules', (req, res) => {
    res.json(rules);
  });

  // Explainable case decision brief: deterministic checks + human reviewer checklist.
  app.get('/api/decision-brief/:id', (req, res) => {
    try {
      const request = inMemoryRequests.find(item => item.id === req.params.id);
      if (!request) return res.status(404).json({ error: 'Request not found' });

      const validation = runPreValidation({
        requestType: request.requestType,
        businessJustification: request.businessJustification,
        currentGrade: request.currentGrade,
        targetGrade: request.targetGrade,
        hasBudgetApproval: request.hasBudgetApproval,
        employeeId: request.employeeId,
        originDepartment: request.department,
        targetDepartment: request.targetDepartment
      });

      const evidenceGaps: string[] = [];
      if (!request.employeeId && ['Lateral Transfer', 'Promotion', 'End of Service'].includes(request.requestType)) evidenceGaps.push('Employee identifier is missing; verify against the authorized HR source.');
      if ((request.requestType === 'New Position' || request.requestType === 'Promotion') && !request.hasBudgetApproval) evidenceGaps.push('Budget approval evidence is missing.');
      if (!request.attachments || request.attachments.length === 0) evidenceGaps.push('No supporting documents are attached; confirm the required evidence for this request type.');
      if (request.businessJustification.trim().length < 60) evidenceGaps.push('Business justification may need more operational context; reviewers should assess substance, not length alone.');
      if (request.department !== request.targetDepartment) evidenceGaps.push('Cross-department movement: verify releasing and receiving department approvals.');
      if (request.currentGrade == null && request.requestType !== 'New Position') evidenceGaps.push('Current grade is not recorded; verify from an authoritative HR source.');
      if (request.targetGrade == null) evidenceGaps.push('Target grade is not recorded; verify the approved position structure.');

      const humanChecklist = [
        { label: 'Verify employee identity and source-of-truth record', required: ['Lateral Transfer', 'Promotion', 'End of Service'].includes(request.requestType) },
        { label: 'Confirm the position, grade, and organizational ownership', required: true },
        { label: 'Verify budget authorization and reference evidence where applicable', required: request.requestType === 'New Position' || request.requestType === 'Promotion' },
        { label: 'Review supporting documents for authenticity and completeness', required: true },
        { label: 'Confirm policy exceptions and required delegated approvals', required: true },
        { label: 'Record the human decision and rationale', required: true }
      ];

      const auditEvents = inMemoryAuditLog
        .filter(entry => entry.caseId === request.id || entry.trackingNumber === request.trackingNumber)
        .map(entry => ({ timestamp: entry.timestamp, actor: entry.actor, actionType: entry.actionType, details: entry.details }));

      res.json({
        request: {
          id: request.id, trackingNumber: request.trackingNumber, title: request.title,
          requestType: request.requestType, status: request.status, department: request.department,
          targetDepartment: request.targetDepartment, employeeName: request.employeeName,
          currentGrade: request.currentGrade, targetGrade: request.targetGrade,
          hasBudgetApproval: request.hasBudgetApproval, attachments: request.attachments,
          businessJustification: request.businessJustification
        },
        validation,
        risk: request.riskPrediction ? {
          returnRisk: request.riskPrediction.returnRisk,
          delayRisk: request.riskPrediction.delayRisk,
          compositeRiskScore: request.riskPrediction.compositeRiskScore,
          riskTier: request.riskPrediction.riskTier,
          recommendedAction: request.riskPrediction.recommendedAction,
          factors: request.riskPrediction.shapValues.map(item => ({
            displayName: item.displayName, impact: item.impact,
            impactType: item.impactType, explanation: item.explanation
          }))
        } : null,
        evidenceGaps,
        humanChecklist,
        decisionGate: validation.isValid
          ? 'Validation checks passed; authorized human review and approval are still mandatory.'
          : 'Blocking validation issues must be resolved before the case proceeds to human approval.',
        provenance: {
          dataClass: 'Synthetic demonstration records; not Emirates operational data.',
          scoringMethod: 'Deterministic heuristic rules; not a trained or calibrated predictive model.',
          integrations: 'No live HR, ERP, finance, or identity integration. Handoffs are simulated.',
          persistence: 'In-memory demo state; not durable or tamper-evident audit storage.',
          accessControl: 'Persona switcher is a UI demonstration only; no server-side authentication or role-based authorization is implemented.'
        },
        auditEvents
      });
    } catch (error: any) {
      console.error('Error building decision brief:', error);
      res.status(500).json({ error: 'Unable to build decision brief' });
    }
  });

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'healthy',
      app: 'Emirates Group Right First Time - P2P Operations',
      version: '1.0.0',
      timestamp: new Date().toISOString()
    });
  });

  return app;
}

export const app = createExpressApp();
export default app;
