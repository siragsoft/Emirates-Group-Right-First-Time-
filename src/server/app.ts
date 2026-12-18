import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { runPreValidation } from './preValidator.js';
import { predictRisk } from './riskEngine.js';
import { loadAndAnalyzeEventLog } from './processMining.js';
import { inMemoryAuditLog, inMemoryRequests, logAuditEntry, verifyAuditChain } from './auditLog.js';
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

  // API Route 2: In-Flight Deterministic Heuristic Risk Simulator
  app.post('/api/predict-risk', (req, res) => {
    try {
      const risk = predictRisk(req.body);

      logAuditEntry({
        caseId: req.body.caseId || 'INFERENCE-RUN',
        trackingNumber: req.body.trackingNumber || 'P2P-INFERENCE',
        actor: 'Deterministic Heuristic Risk Simulator',
        actorRole: 'AI Risk Engine',
        actionType: 'RISK_SCORING_COMPUTED',
        details: `Calculated Return Risk: ${risk.returnRisk}% | Delay Risk: ${risk.delayRisk}% | Tier: ${risk.riskTier}`,
        metadata: {
          returnRisk: risk.returnRisk,
          delayRisk: risk.delayRisk,
          illustrativeContributions: risk.shapValues.slice(0, 2).map(s => `${s.impact > 0 ? '+' : ''}${s.impact} score points: ${s.displayName}`).join(', ')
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

  // API Route 4: Prototype Audit Log Integrity Status
  app.get('/api/audit-log/integrity', (_req, res) => {
    try {
      res.json(verifyAuditChain());
    } catch (error: any) {
      console.error('Error verifying audit chain:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // API Route 5: Prototype Audit Trail Log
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
      const status = 'In HR Ops Review';
      const currentStepOwner = isExpress
        ? 'Express Lane candidate — pending authorized human review'
        : 'HR Operations (Initial Triage)';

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
          actionType: 'EXPRESS_LANE_ROUTED',
          details: 'Zero-discrepancy intra-department lateral transfer identified as an Express Lane candidate. Human review and any external integration remain pending.',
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

      if (!['Accept', 'Override', 'Approve', 'Return'].includes(action)) {
        return res.status(400).json({ error: 'Unsupported action. Allowed: Accept, Override, Approve, Return.' });
      }
      if (typeof reason !== 'string' || reason.trim().length < 8) {
        return res.status(400).json({ error: 'A decision rationale of at least 8 characters is required.' });
      }

      const request = inMemoryRequests.find(r => r.id === id);
      if (!request) {
        return res.status(404).json({ error: 'Request not found' });
      }

      request.hitlActionTaken = {
        action,
        actor: actor || 'HR Ops Specialist',
        reason: reason.trim(),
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
        request.currentStepOwner = 'Human approval recorded — external integration pending';
      } else if (action === 'Return') {
        auditActionType = 'RETURNED_TO_MANAGER';
        request.status = 'Returned to Manager';
        request.currentStepOwner = 'Line Manager (Awaiting Correction)';
      } else if (action === 'Accept') {
        auditActionType = 'HITL_ACCEPTED_RECOMMENDATION';
        if (request.riskPrediction?.autoExpressLaneEligible) {
          request.status = 'In HR Ops Review';
          request.currentStepOwner = 'Express Lane candidate — pending authorized human review';
        }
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
      if (!Array.isArray(ids) || ids.length === 0 || ids.length > 50) {
        return res.status(400).json({ error: 'ids must contain between 1 and 50 request identifiers.' });
      }
      if (!['Batch Approve', 'Flag for Review'].includes(action)) {
        return res.status(400).json({ error: 'Unsupported bulk action.' });
      }
      if (typeof reason !== 'string' || reason.trim().length < 8) {
        return res.status(400).json({ error: 'A bulk decision rationale of at least 8 characters is required.' });
      }

      if (new Set(ids).size !== ids.length) {
        return res.status(400).json({ error: 'Duplicate request identifiers are not allowed.' });
      }
      const selectedRequests = ids.map((id: string) => inMemoryRequests.find(r => r.id === id));
      if (selectedRequests.some((item: P2PRequest | undefined) => !item)) {
        return res.status(404).json({ error: 'One or more selected requests could not be found. No changes were applied.' });
      }
      const validRequests = selectedRequests as P2PRequest[];
      if (action === 'Batch Approve') {
        const notEligible = validRequests.filter(item =>
          item.riskPrediction?.riskTier !== 'Low' ||
          ['Approved', 'Rejected', 'Cancelled', 'Express Lane Synced'].includes(item.status)
        );
        if (notEligible.length > 0) {
          return res.status(409).json({
            error: 'Batch approval is restricted to eligible low-risk requests that have not reached a terminal status.',
            blockedCount: notEligible.length,
            blockedIds: notEligible.map(item => item.id)
          });
        }
      }

      const updatedRequests: P2PRequest[] = [];
      const timestamp = new Date().toISOString();

      for (const reqItem of validRequests) {

        if (action === 'Batch Approve') {
          reqItem.status = 'Approved';
          reqItem.currentStepOwner = 'Human approval recorded — external integration pending';
          reqItem.lastUpdatedAt = timestamp;
          reqItem.hitlActionTaken = {
            action: 'Approve',
            actor: actor || 'HR Ops Specialist (Bulk)',
            reason: reason.trim(),
            timestamp
          };
          reqItem.auditTrailCount = (reqItem.auditTrailCount || 1) + 1;

          logAuditEntry({
            caseId: reqItem.id,
            trackingNumber: reqItem.trackingNumber,
            actor: actor || 'HR Operations Bulk Gate',
            actorRole: 'HR Operations',
            actionType: 'HR_OPS_APPROVED',
            details: `Bulk Approved: Request ${reqItem.trackingNumber} approved within the demonstration workflow; external integration is not configured. Rationale: ${reason.trim()}`,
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
            reason: reason.trim(),
            timestamp
          };
          reqItem.auditTrailCount = (reqItem.auditTrailCount || 1) + 1;

          logAuditEntry({
            caseId: reqItem.id,
            trackingNumber: reqItem.trackingNumber,
            actor: actor || 'HR Operations Bulk Gate',
            actorRole: 'HR Operations',
            actionType: 'HITL_OVERRIDE_FLAGGED',
            details: `Bulk Flagged for Review: ${reqItem.trackingNumber} triaged into priority review docket. Rationale: ${reason.trim()}`,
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
